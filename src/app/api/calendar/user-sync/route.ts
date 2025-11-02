import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { google } from 'googleapis';

/**
 * 個人カレンダー同期API
 * Google Calendar のデータをUserEventテーブルにDB保存
 */
export async function POST(request: NextRequest) {
  const startTime = Date.now();

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // ユーザー取得
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: {
        accounts: true
      }
    });

    if (!user) {
      return NextResponse.json({
        error: 'User not found',
        needsAuth: true
      }, { status: 404 });
    }

    // リクエストボディをパース
    const body = await request.json();
    const {
      startDate,
      endDate,
      maxResults = 50
    } = body;

    let eventsSynced = 0;
    const syncErrors: string[] = [];

    // プロバイダー判定
    const provider = (session as any).provider || 'google';
    const isAppleCalDAV = provider === 'apple-caldav';

    console.log('=== User Calendar Sync API ===', {
      provider,
      isAppleCalDAV,
      startDate,
      endDate,
      maxResults
    });

    if (isAppleCalDAV) {
      // Apple CalDAVの場合は既存APIを使用
      return NextResponse.json({
        message: 'Please use /api/calendar/caldav-events for Apple CalDAV',
        redirectTo: '/api/calendar/caldav-events'
      }, { status: 400 });
    }

    // Google Calendar API処理
    const account = await prisma.account.findFirst({
      where: {
        userId: user.id,
        provider: 'google'
      }
    });

    if (!account?.access_token) {
      return NextResponse.json({
        error: 'No Google account linked',
        needsAuth: true
      }, { status: 400 });
    }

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

    // 日付範囲設定
    let timeMin: string;
    let timeMax: string;

    if (startDate && endDate) {
      timeMin = new Date(startDate).toISOString();
      timeMax = new Date(endDate).toISOString();
    } else {
      // デフォルトは今月
      const now = new Date();
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
      timeMin = start.toISOString();
      timeMax = end.toISOString();
    }

    console.log('User Calendar Sync API: Google Calendar取得開始', { timeMin, timeMax });

    const response = await calendar.events.list({
      calendarId: 'primary',
      timeMin,
      timeMax,
      singleEvents: true,
      orderBy: 'startTime',
      maxResults
    });

    if (response.data.items) {
      console.log('User Calendar Sync API: イベント取得成功', { count: response.data.items.length });

      for (const event of response.data.items) {
        try {
          if (!event.id) {
            syncErrors.push('Event without ID found');
            continue;
          }

          // イベントの開始・終了時刻を取得
          const startTime = event.start?.dateTime || event.start?.date;
          const endTime = event.end?.dateTime || event.end?.date;
          const isAllDay = !event.start?.dateTime;

          if (!startTime || !endTime) {
            syncErrors.push(`Event ${event.id}: Missing start or end time`);
            continue;
          }

          // UserEventにupsert
          await prisma.userEvent.upsert({
            where: {
              userId_googleEventId: {
                userId: user.id,
                googleEventId: event.id
              }
            },
            update: {
              provider: 'google',
              title: event.summary || 'No Title',
              description: event.description || null,
              startTime: new Date(startTime),
              endTime: new Date(endTime),
              location: event.location || null,
              isAllDay,
              color: event.colorId || null,
              timeZone: event.start?.timeZone || null,
              recurrence: event.recurrence ? JSON.stringify(event.recurrence) : null,
              isSynced: true,
              lastSyncedAt: new Date(),
              updatedAt: new Date()
            },
            create: {
              userId: user.id,
              provider: 'google',
              googleEventId: event.id,
              title: event.summary || 'No Title',
              description: event.description || null,
              startTime: new Date(startTime),
              endTime: new Date(endTime),
              location: event.location || null,
              isAllDay,
              color: event.colorId || null,
              timeZone: event.start?.timeZone || null,
              recurrence: event.recurrence ? JSON.stringify(event.recurrence) : null,
              isSynced: true,
              lastSyncedAt: new Date()
            }
          });

          eventsSynced++;
        } catch (eventError) {
          console.error(`Error syncing event ${event.id}:`, eventError);
          syncErrors.push(`Event ${event.id}: ${eventError instanceof Error ? eventError.message : 'Unknown error'}`);
        }
      }
    }

    // 同期メタデータ更新
    await prisma.syncMetadata.upsert({
      where: { userId: user.id },
      update: {
        lastCalendarSync: new Date(),
        totalEvents: { increment: eventsSynced }
      },
      create: {
        userId: user.id,
        lastCalendarSync: new Date(),
        totalEvents: eventsSynced
      }
    });

    const duration = Date.now() - startTime;

    console.log('User Calendar Sync API: 同期完了', {
      eventsSynced,
      errors: syncErrors.length,
      duration
    });

    return NextResponse.json({
      success: true,
      eventsSynced,
      syncDuration: duration,
      lastSyncTime: new Date().toISOString(),
      errors: syncErrors.length > 0 ? syncErrors : undefined
    });

  } catch (error) {
    console.error('User calendar sync error:', error);

    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

/**
 * 個人カレンダーイベント取得API (GET)
 * DBから保存されたUserEventを取得
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // クエリパラメータから日付範囲を取得
    const { searchParams } = new URL(request.url);
    const startDateParam = searchParams.get('startDate');
    const endDateParam = searchParams.get('endDate');

    let startDate: Date;
    let endDate: Date;

    if (startDateParam && endDateParam) {
      startDate = new Date(startDateParam);
      endDate = new Date(endDateParam);
    } else {
      // デフォルトは今月
      const now = new Date();
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
    }

    // DBからイベント取得
    const events = await prisma.userEvent.findMany({
      where: {
        userId: user.id,
        startTime: {
          gte: startDate,
          lte: endDate
        },
        isDeleted: false
      },
      orderBy: {
        startTime: 'asc'
      }
    });

    return NextResponse.json({
      success: true,
      events,
      count: events.length
    });

  } catch (error) {
    console.error('User calendar fetch error:', error);

    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
