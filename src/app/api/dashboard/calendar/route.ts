import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';
import { google } from 'googleapis';

const prisma = new PrismaClient();

function parseCalDAVDate(dateStr: string): string {
  try {
    // iCalendar形式の日付をパース (YYYYMMDD or YYYYMMDDTHHMMSS形式)
    if (dateStr.length === 8) {
      // YYYYMMDD 形式 (終日イベント)
      const year = dateStr.substring(0, 4);
      const month = dateStr.substring(4, 6);
      const day = dateStr.substring(6, 8);
      return new Date(`${year}-${month}-${day}T00:00:00.000Z`).toISOString();
    } else if (dateStr.length === 15) {
      // YYYYMMDDTHHMMSS 形式
      const year = dateStr.substring(0, 4);
      const month = dateStr.substring(4, 6);
      const day = dateStr.substring(6, 8);
      const hour = dateStr.substring(9, 11);
      const minute = dateStr.substring(11, 13);
      const second = dateStr.substring(13, 15);
      return new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}.000Z`).toISOString();
    } else if (dateStr.includes('T')) {
      // ISO形式の場合はそのまま返す
      return new Date(dateStr).toISOString();
    }
    
    // フォールバック: 現在時刻を返す
    return new Date().toISOString();
  } catch (error) {
    console.warn('日付パースエラー:', dateStr, error);
    return new Date().toISOString();
  }
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // セッション情報からプロバイダーを確認
    const provider = (session as any).provider;
    console.log('Dashboard calendar - Provider:', provider);

    if (provider === 'apple-caldav') {
      // Apple CalDAV認証の場合
      const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: {
          appleCalDavEmail: true,
          appleCalDavPassword: true
        }
      });

      if (!user?.appleCalDavEmail || !user?.appleCalDavPassword) {
        return NextResponse.json({ 
          error: 'No Apple CalDAV credentials found',
          events: [],
          needsAuth: true 
        }, { status: 200 });
      }

      try {
        const { createDAVClient } = await import('tsdav');
        
        const client = await createDAVClient({
          serverUrl: 'https://caldav.icloud.com',
          credentials: {
            username: user.appleCalDavEmail,
            password: user.appleCalDavPassword,
          },
          authMethod: 'Basic',
          defaultAccountType: 'caldav',
        });

        const calendars = await client.fetchCalendars();
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

        let allEvents: any[] = [];
        
        for (const calendar of calendars) {
          try {
            const calendarObjects = await client.fetchCalendarObjects({
              calendar,
              timeRange: {
                start: today.toISOString(),
                end: endOfMonth.toISOString(),
              },
            });

            for (const obj of calendarObjects) {
              if (obj.data) {
                // iCal形式のデータを簡易パース
                const lines = obj.data.split('\n');
                let event: any = { id: obj.etag || Date.now().toString() };
                
                for (const line of lines) {
                  if (line.startsWith('SUMMARY:')) {
                    event.title = line.substring(8).trim();
                  } else if (line.startsWith('DTSTART:') || line.startsWith('DTSTART;')) {
                    const dateStr = line.includes(':') ? line.split(':')[1] : line.split('=')[1];
                    event.startTime = parseCalDAVDate(dateStr);
                  } else if (line.startsWith('DTEND:') || line.startsWith('DTEND;')) {
                    const dateStr = line.includes(':') ? line.split(':')[1] : line.split('=')[1];
                    event.endTime = parseCalDAVDate(dateStr);
                  } else if (line.startsWith('LOCATION:')) {
                    event.location = line.substring(9).trim();
                  } else if (line.startsWith('DESCRIPTION:')) {
                    event.description = line.substring(12).trim();
                  }
                }
                
                if (event.title && event.startTime) {
                  allEvents.push(event);
                }
              }
            }
          } catch (calendarError) {
            console.warn('カレンダー取得エラー:', calendarError);
          }
        }

        // イベントを日時でソート
        allEvents.sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

        // 今日のイベントのみを抽出
        const todayForFiltering = new Date();
        todayForFiltering.setHours(0, 0, 0, 0);
        const tomorrow = new Date(todayForFiltering);
        tomorrow.setDate(tomorrow.getDate() + 1);

        const todayEvents = allEvents.filter(event => {
          const eventDate = new Date(event.startTime);
          return eventDate >= todayForFiltering && eventDate < tomorrow;
        });

        return NextResponse.json({
          events: allEvents.slice(0, 15),
          todayEvents,
          monthEvents: allEvents,
          count: allEvents.length,
          todayCount: todayEvents.length,
          monthCount: allEvents.length
        });

      } catch (caldavError) {
        console.error('Apple CalDAV error:', caldavError);
        return NextResponse.json({ 
          error: 'CalDAV connection failed',
          events: [],
          needsAuth: true 
        }, { status: 200 });
      }
    } else {
      // Google認証の場合（従来の処理）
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
    }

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