import { google } from 'googleapis';

interface GmailSendOptions {
  accessToken: string;
  to: string;
  subject: string;
  htmlContent: string;
  textContent: string;
  fromEmail: string;
  fromName?: string;
}

/**
 * Gmail APIを使用してメールを送信
 */
export async function sendGmailMessage(options: GmailSendOptions) {
  const { accessToken, to, subject, htmlContent, textContent, fromEmail, fromName } = options;

  try {
    // OAuth2クライアントを設定
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.NEXTAUTH_URL
    );

    oauth2Client.setCredentials({
      access_token: accessToken,
    });

    // Gmail APIクライアントを作成
    const gmail = google.gmail({ version: 'v1', auth: oauth2Client });

    // メールの内容を作成（MIMEフォーマット）
    const fromAddress = fromName ? `${fromName} <${fromEmail}>` : fromEmail;
    const emailContent = createMimeMessage({
      to,
      from: fromAddress,
      subject,
      htmlContent,
      textContent
    });

    // Base64エンコード（URLセーフ）
    const encodedMessage = Buffer.from(emailContent)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    // Gmail APIでメール送信
    const response = await gmail.users.messages.send({
      userId: 'me',
      requestBody: {
        raw: encodedMessage,
      },
    });

    return {
      success: true,
      messageId: response.data.id,
      threadId: response.data.threadId,
    };

  } catch (error) {
    console.error('Gmail send error:', error);
    
    // エラーの詳細情報を含める
    let errorMessage = 'メール送信に失敗しました';
    if (error instanceof Error) {
      if (error.message.includes('insufficient authentication scopes')) {
        errorMessage = 'Gmail送信権限が不足しています。再ログインしてください。';
      } else if (error.message.includes('invalid_token')) {
        errorMessage = 'アクセストークンが無効です。再ログインしてください。';
      } else {
        errorMessage = error.message;
      }
    }

    return {
      success: false,
      error: errorMessage,
      details: error,
    };
  }
}

/**
 * MIMEメッセージを作成
 */
function createMimeMessage(options: {
  to: string;
  from: string;
  subject: string;
  htmlContent: string;
  textContent: string;
}): string {
  const { to, from, subject, htmlContent, textContent } = options;
  
  const boundary = 'boundary_' + Math.random().toString(36).substring(7);
  
  const mimeMessage = [
    `To: ${to}`,
    `From: ${from}`,
    `Subject: =?UTF-8?B?${Buffer.from(subject).toString('base64')}?=`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(textContent).toString('base64'),
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(htmlContent).toString('base64'),
    '',
    `--${boundary}--`
  ].join('\r\n');

  return mimeMessage;
}

/**
 * 招待メールのHTMLコンテンツを生成
 */
export function createInviteEmailHtml(options: {
  groupName: string;
  groupDescription?: string;
  inviterName: string;
  inviteUrl: string;
}): string {
  const { groupName, groupDescription, inviterName, inviteUrl } = options;

  return `
<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>グループ招待</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
      line-height: 1.6;
      margin: 0;
      padding: 0;
      background-color: #f5f5f5;
    }
    .container {
      max-width: 600px;
      margin: 0 auto;
      padding: 20px;
    }
    .card {
      background: #ffffff;
      border-radius: 12px;
      padding: 40px;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
      border: 1px solid #e0e0e0;
    }
    .header {
      text-align: center;
      margin-bottom: 30px;
    }
    .icon {
      width: 64px;
      height: 64px;
      background: #333333;
      border-radius: 50%;
      margin: 0 auto 20px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-size: 24px;
    }
    .title {
      color: #333333;
      font-size: 24px;
      font-weight: 600;
      margin: 0 0 10px 0;
    }
    .subtitle {
      color: #666666;
      font-size: 16px;
      margin: 0;
    }
    .content {
      margin: 30px 0;
    }
    .group-info {
      background: #f9f9f9;
      padding: 20px;
      border-radius: 8px;
      margin: 20px 0;
      border-left: 3px solid #333333;
    }
    .group-name {
      color: #333333;
      font-size: 18px;
      font-weight: 600;
      margin: 0 0 8px 0;
    }
    .group-description {
      color: #666666;
      font-size: 14px;
      margin: 0;
    }
    .button {
      display: inline-block;
      background: #333333;
      color: #ffffff;
      padding: 12px 24px;
      border-radius: 8px;
      text-decoration: none;
      font-weight: 500;
      text-align: center;
      margin: 20px 0;
    }
    .button:hover {
      background: #222222;
    }
    .footer {
      text-align: center;
      margin-top: 40px;
      padding-top: 20px;
      border-top: 1px solid #e0e0e0;
      color: #999999;
      font-size: 12px;
    }
    .url-backup {
      background: #f5f5f5;
      padding: 15px;
      border-radius: 6px;
      margin: 20px 0;
      word-break: break-all;
      font-size: 12px;
      color: #666666;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="card">
      <div class="header">
        <div class="icon">👥</div>
        <h1 class="title">グループ招待</h1>
        <p class="subtitle">${inviterName}さんからグループへの招待が届きました</p>
      </div>
      
      <div class="content">
        <p>こんにちは！</p>
        <p>${inviterName}さんがあなたを以下のグループに招待しました：</p>
        
        <div class="group-info">
          <div class="group-name">📋 ${groupName}</div>
          ${groupDescription ? `<div class="group-description">${groupDescription}</div>` : ''}
        </div>
        
        <p>グループに参加すると以下の機能をご利用いただけます：</p>
        <ul>
          <li>📅 共有カレンダーでスケジュール管理</li>
          <li>📧 グループメールの共有</li>
          <li>💬 リアルタイムチャット</li>
          <li>🤖 AI アシスタント「Sage」との連携</li>
        </ul>
        
        <div style="text-align: center;">
          <a href="${inviteUrl}" class="button">グループに参加する</a>
        </div>
        
        <p style="margin-top: 30px; font-size: 14px; color: #666666;">
          ボタンをクリックできない場合は、以下のURLをコピーしてブラウザに貼り付けてください：
        </p>
        <div class="url-backup">${inviteUrl}</div>
        
        <p style="font-size: 12px; color: #999999;">
          ⚠️ この招待は7日間有効です。期限を過ぎると無効になりますのでご注意ください。
        </p>
      </div>
      
      <div class="footer">
        このメールは知恵の帳システムから自動送信されています。<br>
        ご不明な点がございましたら、グループオーナーの${inviterName}さんまでお問い合わせください。
      </div>
    </div>
  </div>
</body>
</html>
  `.trim();
}

/**
 * 招待メールのテキストコンテンツを生成
 */
export function createInviteEmailText(options: {
  groupName: string;
  groupDescription?: string;
  inviterName: string;
  inviteUrl: string;
}): string {
  const { groupName, groupDescription, inviterName, inviteUrl } = options;

  return `
グループ招待

${inviterName}さんがあなたを「${groupName}」グループに招待しました。

${groupDescription ? `グループの説明: ${groupDescription}` : ''}

グループに参加すると以下の機能をご利用いただけます：
- 📅 共有カレンダーでスケジュール管理
- 📧 グループメールの共有
- 💬 リアルタイムチャット
- 🤖 AI アシスタント「Sage」との連携

グループに参加するには以下のURLにアクセスしてください：
${inviteUrl}

この招待は7日間有効です。

---
知恵の帳システム
このメールは自動送信されています。
ご不明な点がございましたら、グループオーナーの${inviterName}さんまでお問い合わせください。
  `.trim();
}

/**
 * Gmailアクセス権限をチェック
 */
export async function checkGmailSendPermission(accessToken: string): Promise<boolean> {
  try {
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.NEXTAUTH_URL
    );

    oauth2Client.setCredentials({
      access_token: accessToken,
    });

    const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
    
    // プロファイル情報の取得を試行してアクセス権限をチェック
    await gmail.users.getProfile({ userId: 'me' });
    
    return true;
  } catch (error) {
    console.error('Gmail permission check failed:', error);
    return false;
  }
}