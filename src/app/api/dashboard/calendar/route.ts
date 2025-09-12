import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';
import { google } from 'googleapis';

const prisma = new PrismaClient();

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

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
        events: [],
        needsAuth: true 
      }, { status: 200 });
    }

    // Google Calendar APIクライアントを設定
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.NEXTAUTH_URL + '/api/auth/callback/google'
    );

    oauth2Client.setCredentials({
      access_token: account.access_token,
      refresh_token: account.refresh_token,
    });

    const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

    // 今月の今日以降のイベントを取得
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const response = await calendar.events.list({
      calendarId: 'primary',
      timeMin: today.toISOString(), // 今日の00:00から
      timeMax: endOfMonth.toISOString(),
      singleEvents: true,
      orderBy: 'startTime',
      maxResults: 50
    });

    if (!response.data.items) {
      return NextResponse.json({ 
        events: [],
        count: 0
      });
    }

    // イベントデータを整形し、過去のイベントを除外
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    const events = response.data.items
      .map(event => ({
        id: event.id,
        title: event.summary || 'No Title',
        startTime: event.start?.dateTime || event.start?.date || new Date().toISOString(),
        endTime: event.end?.dateTime || event.end?.date || new Date().toISOString(),
        location: event.location || null,
        description: event.description || null,
        isAllDay: !event.start?.dateTime
      }))
      .filter(event => {
        // イベントの終了時間が今日以降のもののみを表示
        const eventEndTime = new Date(event.endTime);
        return eventEndTime >= todayStart;
      });

    // 今日のイベントのみを抽出
    const todayForFiltering = new Date();
    todayForFiltering.setHours(0, 0, 0, 0);
    const tomorrow = new Date(todayForFiltering);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const todayEvents = events.filter(event => {
      const eventDate = new Date(event.startTime);
      return eventDate >= todayForFiltering && eventDate < tomorrow;
    });

    return NextResponse.json({
      events: events.slice(0, 15), // 今月のイベント（最大15件）
      todayEvents, // 今日のイベント
      monthEvents: events, // 今月の全イベント
      count: events.length,
      todayCount: todayEvents.length,
      monthCount: events.length
    });

  } catch (error) {
    console.error('Dashboard calendar fetch error:', error);
    
    // アクセストークンの期限切れの場合
    if (error instanceof Error && error.message.includes('invalid_grant')) {
      return NextResponse.json({ 
        error: 'Token expired',
        events: [],
        needsAuth: true 
      }, { status: 200 });
    }

    return NextResponse.json({ 
      error: 'Internal server error',
      events: [],
      count: 0
    }, { status: 500 });
  }
}