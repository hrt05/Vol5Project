// src/app/api/calendar/events/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { google } from 'googleapis';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'ログインが必要です' },
        { status: 401 }
      );
    }

    // OAuth2クライアントを設定
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.NEXTAUTH_URL + '/api/auth/callback/google'
    );

    // データベースからアクセストークンを取得
    const account = await getAccessTokenFromDatabase(session.user.id);
    
    if (!account?.access_token) {
      return NextResponse.json(
        { error: 'Googleカレンダーへのアクセス権限が必要です。再度ログインしてください。' },
        { status: 401 }
      );
    }

    // トークンが期限切れの場合はリフレッシュ
    const now = Math.floor(Date.now() / 1000);
    if (account.expires_at && account.expires_at < now && account.refresh_token) {
      try {
        oauth2Client.setCredentials({
          refresh_token: account.refresh_token,
        });
        
        const { credentials } = await oauth2Client.refreshAccessToken();
        
        // 新しいトークンをデータベースに保存
        await prisma.account.updateMany({
          where: {
            userId: session.user.id,
            provider: 'google'
          },
          data: {
            access_token: credentials.access_token,
            expires_at: credentials.expiry_date ? Math.floor(credentials.expiry_date / 1000) : null,
          }
        });
        
        oauth2Client.setCredentials(credentials);
      } catch (refreshError) {
        console.error('Token refresh failed:', refreshError);
        return NextResponse.json(
          { error: 'アクセストークンの更新に失敗しました。再度ログインしてください。' },
          { status: 401 }
        );
      }
    } else {
      oauth2Client.setCredentials({
        access_token: account.access_token,
        refresh_token: account.refresh_token,
      });
    }

    const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

    // 今日の開始と終了時刻を設定
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

    // カレンダーイベントを取得
    const response = await calendar.events.list({
      calendarId: 'primary',
      timeMin: startOfDay.toISOString(),
      timeMax: endOfDay.toISOString(),
      maxResults: 20,
      singleEvents: true,
      orderBy: 'startTime',
    });

    const events = response.data.items || [];

    return NextResponse.json({
      events: events.map(event => ({
        id: event.id,
        summary: event.summary || '無題のイベント',
        start: event.start,
        end: event.end,
        description: event.description,
        location: event.location,
      }))
    });

  } catch (error) {
    console.error('Calendar API error:', error);
    
    // Google APIエラーの詳細を確認
    if (error instanceof Error) {
      if (error.message.includes('insufficient authentication scopes')) {
        return NextResponse.json(
          { error: 'カレンダーへのアクセス権限が不足しています。再度ログインしてカレンダーアクセスを許可してください。' },
          { status: 403 }
        );
      }
      if (error.message.includes('invalid_grant')) {
        return NextResponse.json(
          { error: 'アクセス権限が無効です。再度ログインしてください。' },
          { status: 401 }
        );
      }
    }
    
    return NextResponse.json(
      { error: 'カレンダーの取得に失敗しました' },
      { status: 500 }
    );
  }
}

// データベースからアクセストークンを取得する関数
async function getAccessTokenFromDatabase(userId: string) {
  try {
    const account = await prisma.account.findFirst({
      where: {
        userId: userId,
        provider: 'google'
      },
      select: {
        access_token: true,
        refresh_token: true,
        expires_at: true,
        scope: true,
      }
    });
    
    return account;
  } catch (error) {
    console.error('Database access error:', error);
    return null;
  }
}