import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';
import { google } from 'googleapis';
import { ICloudMailService } from '@/services/icloud-mail';

const prisma = new PrismaClient();

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    console.log('Dashboard emails API: セッション確認完了', {
      provider: (session as any).provider,
      userEmail: session.user.email,
      hasAppleEmail: !!(session as any).appleCalDavEmail,
      hasApplePassword: !!(session as any).appleCalDavPassword
    });

    const provider = (session as any).provider;

    // プロバイダーに応じて処理を分岐
    if (provider === 'apple-caldav') {
      return await handleICloudEmails(session);
    } else {
      return await handleGmailEmails(session);
    }
  } catch (error) {
    console.error('Dashboard emails fetch error:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      emails: [],
      count: 0
    }, { status: 500 });
  }
}

// Gmail処理の関数化
async function handleGmailEmails(session: any) {
  // アカウント情報を取得
  const account = await prisma.account.findFirst({
    where: {
      user: { email: session.user.email },
      provider: 'google'
    }
  });

  if (!account?.access_token) {
    return NextResponse.json({ 
      error: 'No Google account linked',
      emails: [],
      needsAuth: true 
    }, { status: 200 });
  }

  try {
    // Gmail APIクライアントを設定
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.NEXTAUTH_URL + '/api/auth/callback/google'
    );

    oauth2Client.setCredentials({
      access_token: account.access_token,
      refresh_token: account.refresh_token,
    });

    const gmail = google.gmail({ version: 'v1', auth: oauth2Client });

    // 最新のメール20件を取得
    const response = await gmail.users.messages.list({
      userId: 'me',
      maxResults: 20,
      q: 'in:inbox'
    });

    if (!response.data.messages) {
      return NextResponse.json({ 
        emails: [],
        count: 0
      });
    }

    // 各メールの詳細を取得
    const emails = [];
    for (const message of response.data.messages.slice(0, 10)) {
      try {
        const messageDetail = await gmail.users.messages.get({
          userId: 'me',
          id: message.id!,
          format: 'metadata',
          metadataHeaders: ['From', 'Subject', 'Date']
        });

        const headers = messageDetail.data.payload?.headers || [];
        const fromHeader = headers.find(h => h.name === 'From')?.value || '';
        const subjectHeader = headers.find(h => h.name === 'Subject')?.value || 'No Subject';
        const dateHeader = headers.find(h => h.name === 'Date')?.value || '';

        // 差出人の名前とメールアドレスを分離
        const fromMatch = fromHeader.match(/^(.*?)\s*<(.+)>$/) || fromHeader.match(/^(.+)$/);
        const fromName = fromMatch?.[1]?.replace(/"/g, '').trim() || 'Unknown';
        const fromEmail = fromMatch?.[2] || fromMatch?.[1] || '';

        // スニペットを取得
        const snippet = messageDetail.data.snippet || '';

        // 優先度を判定（簡易版）
        let priority: 'high' | 'medium' | 'low' = 'low';
        const urgentKeywords = ['urgent', '緊急', '急ぎ', '至急', 'asap', '重要'];
        const mediumKeywords = ['important', '重要', '確認', 'review', 'meeting'];
        
        const content = (subjectHeader + ' ' + snippet).toLowerCase();
        if (urgentKeywords.some(keyword => content.includes(keyword))) {
          priority = 'high';
        } else if (mediumKeywords.some(keyword => content.includes(keyword))) {
          priority = 'medium';
        }

        emails.push({
          id: message.id,
          subject: subjectHeader,
          fromName,
          fromEmail,
          snippet,
          receivedAt: dateHeader ? new Date(dateHeader).toISOString() : new Date().toISOString(),
          priority
        });
      } catch (messageError) {
        console.error(`Error fetching message ${message.id}:`, messageError);
      }
    }

    return NextResponse.json({
      emails,
      count: emails.length
    });

  } catch (error) {
    console.error('Gmail fetch error:', error);
    
    // アクセストークンの期限切れの場合
    if (error instanceof Error && error.message.includes('invalid_grant')) {
      return NextResponse.json({ 
        error: 'Token expired',
        emails: [],
        needsAuth: true 
      }, { status: 200 });
    }

    return NextResponse.json({ 
      error: 'Internal server error',
      emails: [],
      count: 0
    }, { status: 500 });
  }
}

// iCloudメール処理の新しい関数
async function handleICloudEmails(session: any) {
  try {
    console.log('Dashboard emails API: iCloudメール処理開始');

    // Apple認証情報を取得
    let appleEmail = (session as any).appleCalDavEmail;
    let applePassword = (session as any).appleCalDavPassword;
    
    // セッションに直接存在しない場合、データベースから取得を試行
    if (!appleEmail || !applePassword) {
      const userData = await prisma.user.findUnique({
        where: { email: session.user?.email! },
        include: { accounts: true }
      });
      
      const appleAccount = userData?.accounts?.find(acc => acc.provider === 'apple-caldav');
      if (appleAccount && userData) {
        appleEmail = userData.appleCalDavEmail || session.user?.email;
        applePassword = userData.appleCalDavPassword || appleAccount.access_token;
      }
    }

    if (!appleEmail || !applePassword) {
      console.log('Dashboard emails API: Apple認証情報が不足');
      return NextResponse.json({ 
        error: 'Apple email credentials not found',
        emails: [],
        needsAuth: true 
      }, { status: 200 });
    }

    console.log('Dashboard emails API: iCloudメールサービス初期化', {
      email: appleEmail,
      hasPassword: !!applePassword
    });

    // iCloudメールサービスを初期化
    const icloudMailService = new ICloudMailService(appleEmail, applePassword);

    // 最新のメールを取得
    const icloudEmails = await icloudMailService.getRecentEmails(10);
    
    console.log('Dashboard emails API: iCloudメール取得完了', {
      count: icloudEmails.length
    });

    // Gmail APIと同じフォーマットに変換
    const emails = icloudEmails.map(email => {
      // 差出人の名前とメールアドレスを分離
      const fromMatch = email.from.match(/^(.*?)\s*<(.+)>$/) || email.from.match(/^(.+)$/);
      const fromName = fromMatch?.[1]?.replace(/"/g, '').trim() || 'Unknown';
      const fromEmail = fromMatch?.[2] || fromMatch?.[1] || '';

      // 優先度を判定（簡易版）
      let priority: 'high' | 'medium' | 'low' = 'low';
      const urgentKeywords = ['urgent', '緊急', '急ぎ', '至急', 'asap', '重要'];
      const mediumKeywords = ['important', '重要', '確認', 'review', 'meeting'];
      
      const content = (email.subject + ' ' + email.snippet).toLowerCase();
      if (urgentKeywords.some(keyword => content.includes(keyword))) {
        priority = 'high';
      } else if (mediumKeywords.some(keyword => content.includes(keyword))) {
        priority = 'medium';
      }

      return {
        id: email.id,
        subject: email.subject,
        fromName,
        fromEmail,
        snippet: email.snippet,
        receivedAt: email.date.toISOString(),
        priority
      };
    });

    return NextResponse.json({
      emails,
      count: emails.length
    });

  } catch (error) {
    console.error('iCloud emails fetch error:', error);
    
    return NextResponse.json({ 
      error: 'Failed to fetch iCloud emails',
      details: error instanceof Error ? error.message : String(error),
      emails: [],
      count: 0
    }, { status: 500 });
  }
}