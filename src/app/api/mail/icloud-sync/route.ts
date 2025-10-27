// src/app/api/mail/icloud-sync/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { IMAPService } from '@/services/imapService';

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
      count: gmailFormatEmails.length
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
