// src/app/api/mail/icloud-sync/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { IMAPService } from '@/services/imapService';
import prisma from '@/lib/prisma';

export async function POST(request: NextRequest) {
  try {
    console.log('=== iCloud Mail Sync API - 開始 ===');

    // セッション確認
    const session = await getServerSession(authOptions);
    if (!session) {
      console.log('iCloud Mail Sync API: 認証されていません');
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    console.log('iCloud Mail Sync API: セッション確認完了', {
      provider: (session as any).provider,
      hasAppleEmail: !!(session as any).appleCalDavEmail,
      hasApplePassword: !!(session as any).appleCalDavPassword
    });

    // Apple認証情報確認
    let appleEmail = (session as any).appleCalDavEmail;
    let applePassword = (session as any).appleCalDavPassword;

    // セッションに直接存在しない場合、データベースから取得
    if (!appleEmail || !applePassword) {
      const provider = (session as any).provider;

      if (provider === 'apple-caldav') {
        const { PrismaClient } = await import('@prisma/client');
        const prisma = new PrismaClient();

        try {
          if (!session.user?.email) {
            throw new Error('ユーザーのメールアドレスが見つかりません');
          }

          const userData = await prisma.user.findUnique({
            where: { email: session.user.email },
            include: { accounts: true }
          });

          const appleAccount = userData?.accounts?.find(acc => acc.provider === 'apple-caldav');
          if (appleAccount) {
            appleEmail = userData?.appleCalDavEmail || session.user?.email;
            applePassword = userData?.appleCalDavPassword || appleAccount.access_token;
          }

          console.log('iCloud Mail Sync API: データベースから認証情報を取得', {
            hasUserData: !!userData,
            hasAppleAccount: !!appleAccount
          });
        } catch (dbError) {
          console.error('iCloud Mail Sync API: データベース取得エラー', dbError);
        } finally {
          await prisma.$disconnect();
        }
      }
    }

    if (!appleEmail || !applePassword) {
      console.log('iCloud Mail Sync API: Apple認証情報が不足');
      return NextResponse.json({
        error: 'Apple CalDAV credentials not found in session',
        details: 'Please re-authenticate with Apple CalDAV'
      }, { status: 400 });
    }

    // リクエストボディから件数を取得
    const body = await request.json();
    const maxResults = body.maxResults || 10;

    console.log('iCloud Mail Sync API: リクエスト受信', { maxResults });

    // IMAPサービス初期化
    console.log('iCloud Mail Sync API: IMAPサービス初期化');
    const imapService = new IMAPService(appleEmail, applePassword);

    // IMAP接続
    console.log('iCloud Mail Sync API: IMAP接続試行');
    const connectionResult = await imapService.connect();

    if (!connectionResult) {
      console.error('iCloud Mail Sync API: IMAP接続失敗');
      return NextResponse.json({
        error: 'Failed to connect to iCloud IMAP',
        details: 'Please check your Apple ID and App-specific password'
      }, { status: 500 });
    }

    console.log('iCloud Mail Sync API: IMAP接続成功');

    // メール取得
    console.log('iCloud Mail Sync API: メール取得開始');
    const emails = await imapService.fetchEmails(maxResults);
    console.log('iCloud Mail Sync API: メール取得成功', {
      count: emails.length,
      sampleEmail: emails[0] ? {
        subject: emails[0].subject,
        from: emails[0].from,
        date: emails[0].date
      } : null
    });

    // 接続を切断
    await imapService.disconnect();

    // ★ DB保存処理（新規追加）
    console.log('iCloud Mail Sync API: DB保存開始');
    const userId = (session as any).user?.id || session.user?.email;

    if (!userId) {
      console.error('iCloud Mail Sync API: ユーザーIDが見つかりません');
      return NextResponse.json({
        error: 'User ID not found',
        details: 'Cannot save emails without user ID'
      }, { status: 400 });
    }

    // ユーザーIDを取得（emailからidへの変換）
    const user = await prisma.user.findUnique({
      where: { email: session.user?.email || '' }
    });

    if (!user) {
      console.error('iCloud Mail Sync API: ユーザーが見つかりません');
      return NextResponse.json({
        error: 'User not found',
        details: 'Cannot save emails without valid user'
      }, { status: 400 });
    }

    let savedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    for (const email of emails) {
      try {
        // 既存メールをチェック
        const existingEmail = await prisma.userEmail.findUnique({
          where: {
            userId_icloudMessageId: {
              userId: user.id,
              icloudMessageId: email.id
            }
          }
        });

        const emailData = {
          provider: 'apple-caldav',
          icloudMessageId: email.id,
          subject: email.subject || '(No Subject)',
          fromEmail: email.fromEmail || email.from || 'unknown@unknown.com',
          fromName: email.from || null,
          snippet: email.snippet || email.body?.substring(0, 200) || '',
          body: email.body || null,
          receivedAt: new Date(email.date || email.internalDate),
          priority: 'low', // デフォルト優先度
          isSynced: true,
          lastSyncedAt: new Date()
        };

        if (existingEmail) {
          // 既存メールを更新
          await prisma.userEmail.update({
            where: { id: existingEmail.id },
            data: {
              ...emailData,
              syncVersion: existingEmail.syncVersion + 1,
              updatedAt: new Date()
            }
          });
          updatedCount++;
        } else {
          // 新規メールを作成
          await prisma.userEmail.create({
            data: {
              ...emailData,
              userId: user.id
            }
          });
          savedCount++;
        }
      } catch (saveError) {
        console.error('iCloud Mail Sync API: メール保存エラー', {
          emailId: email.id,
          subject: email.subject,
          error: saveError instanceof Error ? saveError.message : String(saveError)
        });
        skippedCount++;
      }
    }

    console.log('iCloud Mail Sync API: DB保存完了', {
      savedCount,
      updatedCount,
      skippedCount,
      totalProcessed: emails.length
    });

    // Gmail API形式に変換
    const gmailFormatEmails = emails.map(email => ({
      id: email.id,
      threadId: email.threadId,
      labelIds: email.labelIds,
      snippet: email.snippet,
      payload: {
        headers: [
          { name: 'From', value: `${email.from} <${email.fromEmail}>` },
          { name: 'To', value: email.to.join(', ') },
          { name: 'Subject', value: email.subject },
          { name: 'Date', value: email.date }
        ],
        body: {
          data: Buffer.from(email.body).toString('base64')
        }
      },
      internalDate: email.internalDate
    }));

    return NextResponse.json({
      success: true,
      emails: gmailFormatEmails,
      count: gmailFormatEmails.length,
      saved: {
        new: savedCount,
        updated: updatedCount,
        skipped: skippedCount
      }
    });

  } catch (error) {
    console.error('=== iCloud Mail Sync API エラー ===', {
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      type: error instanceof Error ? error.constructor.name : typeof error
    });

    return NextResponse.json({
      error: 'Failed to fetch iCloud emails',
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}
