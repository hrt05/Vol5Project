import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { sendGmailMessage, createInviteEmailHtml, createInviteEmailText } from '@/lib/gmail';

// セッション型を拡張
interface ExtendedSession {
  accessToken?: string;
  user?: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
  expires: string;
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions) as ExtendedSession;
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!session.accessToken) {
      return NextResponse.json({ 
        error: 'アクセストークンが取得できません。再ログインしてください。' 
      }, { status: 401 });
    }

    const { 
      email, 
      groupName, 
      groupDescription, 
      inviterName, 
      inviteToken 
    } = await request.json();

    if (!email || !groupName || !inviterName || !inviteToken) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const inviteUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/invite/${inviteToken}`;

    // HTMLとテキストコンテンツを生成
    const htmlContent = createInviteEmailHtml({
      groupName,
      groupDescription,
      inviterName,
      inviteUrl
    });

    const textContent = createInviteEmailText({
      groupName,
      groupDescription,
      inviterName,
      inviteUrl
    });

    // Gmail APIを使用してメール送信
    const result = await sendGmailMessage({
      accessToken: session.accessToken,
      to: email,
      subject: `${inviterName}さんから「${groupName}」グループへの招待`,
      htmlContent,
      textContent,
      fromEmail: session.user.email,
      fromName: session.user.name || undefined
    });

    if (result.success) {
      return NextResponse.json({ 
        success: true, 
        message: '招待メールを送信しました',
        messageId: result.messageId,
        threadId: result.threadId
      });
    } else {
      console.error('Gmail send failed:', result.error);
      return NextResponse.json({ 
        error: result.error || 'Gmail送信に失敗しました',
        details: result.details
      }, { status: 500 });
    }

  } catch (error) {
    console.error('Gmail API send error:', error);
    
    let errorMessage = 'Gmail送信中にエラーが発生しました';
    let statusCode = 500;

    if (error instanceof Error) {
      if (error.message.includes('insufficient authentication scopes')) {
        errorMessage = 'Gmail送信権限が不足しています。ログアウト後、再度ログインしてください。';
        statusCode = 403;
      } else if (error.message.includes('invalid_token') || error.message.includes('invalid_grant')) {
        errorMessage = 'アクセストークンが無効です。再ログインしてください。';
        statusCode = 401;
      } else {
        errorMessage = error.message;
      }
    }

    return NextResponse.json({ 
      error: errorMessage,
      details: error instanceof Error ? error.message : 'Unknown error',
      needsReauth: statusCode === 401 || statusCode === 403
    }, { status: statusCode });
  }
}