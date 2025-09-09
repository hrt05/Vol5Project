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

    // 今月のイベントを取得
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    const response = await calendar.events.list({
      calendarId: 'primary',
      timeMin: startOfMonth.toISOString(),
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

    // イベントデータを整形
    const events = response.data.items.map(event => ({
      id: event.id,
      title: event.summary || 'No Title',
      startTime: event.start?.dateTime || event.start?.date || new Date().toISOString(),
      endTime: event.end?.dateTime || event.end?.date || new Date().toISOString(),
      location: event.location || null,
      description: event.description || null,
      isAllDay: !event.start?.dateTime
    }));

    // 今日のイベントのみを抽出
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const todayEvents = events.filter(event => {
      const eventDate = new Date(event.startTime);
      return eventDate >= today && eventDate < tomorrow;
    });

    // 今後の予定（今日以降）を抽出
    const upcomingEvents = events.filter(event => {
      const eventDate = new Date(event.startTime);
      return eventDate >= today;
    });

    // 今週の予定（今日から7日間）を抽出
    const oneWeekLater = new Date(today);
    oneWeekLater.setDate(oneWeekLater.getDate() + 7);
    
    const thisWeekEvents = events.filter(event => {
      const eventDate = new Date(event.startTime);
      return eventDate >= today && eventDate < oneWeekLater;
    });

    return NextResponse.json({
      events: events, // 今月の全イベント
      todayEvents, // 今日のイベント
      thisWeekEvents, // 今週のイベント
      upcomingEvents: upcomingEvents.slice(0, 15), // 今後の予定（最大15件）
      count: events.length,
      todayCount: todayEvents.length,
      thisWeekCount: thisWeekEvents.length,
      upcomingCount: upcomingEvents.length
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