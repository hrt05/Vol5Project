import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';
import { google } from 'googleapis';
import { ICloudMailService } from '@/services/icloud-mail';

const prisma = new PrismaClient();

// 統合メール取得API（Gmail + iCloud）
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }

    console.log('=== 統合メール取得API開始 ===');
    console.log('User ID:', session.user.id);

    // ユーザー情報とプロバイダー情報を取得
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { accounts: true }
    });

    if (!user) {
      return NextResponse.json({ error: 'ユーザーが見つかりません' }, { status: 404 });
    }

    console.log('User accounts:', user.accounts?.map(acc => ({ provider: acc.provider, id: acc.id })));
    console.log('User Apple data:', { hasEmail: !!user.appleCalDavEmail, hasPassword: !!user.appleCalDavPassword });

    const { searchParams } = new URL(request.url);
    const maxCount = parseInt(searchParams.get('maxCount') || '20');

    const allEmails: any[] = [];

    // Googleメール取得
    const googleAccount = user.accounts?.find(acc => acc.provider === 'google');
    if (googleAccount && (session as any).accessToken) {
      try {
        console.log('✅ Gmail取得開始...');
        const gmailEmails = await fetchGmailEmails((session as any).accessToken, maxCount);
        console.log(`📧 Gmail: ${gmailEmails.length} 件取得`);
        allEmails.push(...gmailEmails);
      } catch (error) {
        console.error('❌ Gmail取得エラー:', error);
      }
    } else {
      console.log('⚠️ Gmail取得スキップ:', {
        reason: !googleAccount ? 'Googleアカウントなし' : 'アクセストークンなし',
        hasGoogleAccount: !!googleAccount,
        hasAccessToken: !!(session as any).accessToken
      });
    }

    // iCloudメール取得
    const appleAccount = user.accounts?.find(acc => acc.provider === 'apple-caldav');
    
    // セッションからApple認証情報も取得を試行
    const sessionAppleEmail = (session as any).appleCalDavEmail;
    const sessionApplePassword = (session as any).appleCalDavPassword;
    
    // 最終的な認証情報を決定
    const finalAppleEmail = user.appleCalDavEmail || sessionAppleEmail;
    const finalApplePassword = user.appleCalDavPassword || sessionApplePassword;
    
    console.log('🍎 Apple アカウント状況:', {
      hasAppleAccount: !!appleAccount,
      appleAccountId: appleAccount?.id,
      hasUserAppleEmail: !!user.appleCalDavEmail,
      hasUserApplePassword: !!user.appleCalDavPassword,
      hasSessionAppleEmail: !!sessionAppleEmail,
      hasSessionApplePassword: !!sessionApplePassword,
      hasFinalAppleEmail: !!finalAppleEmail,
      hasFinalApplePassword: !!finalApplePassword,
      appleEmail: finalAppleEmail
    });
    
    if (appleAccount && finalAppleEmail && finalApplePassword) {
      try {
        console.log('✅ iCloudメール取得開始...', {
          email: finalAppleEmail,
          maxCount,
          hasPassword: !!finalApplePassword
        });
        const icloudService = new ICloudMailService(finalAppleEmail, finalApplePassword);
        console.log('📧 ICloudMailService初期化完了');
        const icloudEmails = await icloudService.getRecentEmails(maxCount);
        console.log(`📧 iCloud: ${icloudEmails.length} 件取得`);
        console.log('📧 iCloudメール内容:', icloudEmails.map(e => ({ subject: e.subject, from: e.from, id: e.id })));
        
        // Gmail形式に変換
        const convertedEmails = icloudEmails.map(email => ({
          id: email.id,
          subject: email.subject,
          from: email.from,
          fromName: email.from.split('<')[0].trim(),
          snippet: email.snippet,
          date: email.date.toISOString(),
          bodyText: email.bodyText,
          bodyHtml: email.bodyHtml,
          source: 'icloud'
        }));
        
        console.log('📧 変換後のiCloudメール:', convertedEmails.length, '件');
        allEmails.push(...convertedEmails);
        console.log('📧 allEmails配列に追加後:', allEmails.length, '件');
      } catch (error) {
        console.error('❌ iCloudメール取得エラー詳細:', {
          message: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
          type: typeof error
        });
      }
    } else {
      console.log('⚠️ iCloudメール取得スキップ:', {
        reason: !appleAccount ? 'Appleアカウントなし' : 
                !finalAppleEmail ? 'Appleメールアドレスなし' : 
                !finalApplePassword ? 'Appleパスワードなし' : '不明',
        hasAppleAccount: !!appleAccount,
        hasUserAppleEmail: !!user.appleCalDavEmail,
        hasUserApplePassword: !!user.appleCalDavPassword,
        hasSessionAppleEmail: !!sessionAppleEmail,
        hasSessionApplePassword: !!sessionApplePassword,
        hasFinalAppleEmail: !!finalAppleEmail,
        hasFinalApplePassword: !!finalApplePassword
      });
    }

    // 日付順でソート（新しい順）
    allEmails.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    // 最大件数でカット
    const limitedEmails = allEmails.slice(0, maxCount);

    console.log(`✅ 統合メール取得完了: 合計 ${limitedEmails.length} 件`);
    console.log('Provider summary:', {
      gmail: limitedEmails.filter(e => e.source !== 'icloud').length,
      icloud: limitedEmails.filter(e => e.source === 'icloud').length
    });

    return NextResponse.json({ 
      emails: limitedEmails,
      totalCount: limitedEmails.length,
      sources: {
        gmail: limitedEmails.filter(e => e.source !== 'icloud').length,
        icloud: limitedEmails.filter(e => e.source === 'icloud').length
      }
    });

  } catch (error) {
    console.error('統合メール取得エラー:', error);
    return NextResponse.json({ 
      error: '統合メールの取得に失敗しました',
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}

async function fetchGmailEmails(accessToken: string, maxCount: number) {
  const auth = new google.auth.OAuth2();
  auth.setCredentials({ access_token: accessToken });

  const gmail = google.gmail({ version: 'v1', auth });

  // メッセージ一覧を取得
  const messagesResponse = await gmail.users.messages.list({
    userId: 'me',
    maxResults: maxCount,
    q: 'in:inbox', // 受信トレイのみ
  });

  if (!messagesResponse.data.messages) {
    return [];
  }

  const emails = [];
  
  // 各メッセージの詳細を取得
  for (const message of messagesResponse.data.messages.slice(0, maxCount)) {
    try {
      const messageDetail = await gmail.users.messages.get({
        userId: 'me',
        id: message.id!,
        format: 'full',
      });

      const headers = messageDetail.data.payload?.headers || [];
      const subject = headers.find(h => h.name === 'Subject')?.value || '(件名なし)';
      const from = headers.find(h => h.name === 'From')?.value || '不明な送信者';
      const date = headers.find(h => h.name === 'Date')?.value || new Date().toISOString();

      // 送信者名を抽出
      const fromMatch = from.match(/^(.+?)\s*<(.+)>$/);
      const fromName = fromMatch ? fromMatch[1].replace(/"/g, '').trim() : from;

      emails.push({
        id: message.id,
        subject,
        from,
        fromName,
        snippet: messageDetail.data.snippet || '',
        date: new Date(date).toISOString(),
        source: 'gmail'
      });

    } catch (error) {
      console.error(`Gmail メッセージ取得エラー (ID: ${message.id}):`, error);
    }
  }

  return emails;
}