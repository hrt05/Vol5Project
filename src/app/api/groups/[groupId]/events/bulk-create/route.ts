import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface EventData {
  title: string;
  description?: string;
  startTime: string;
  endTime: string;
  location?: string;
  isAllDay?: boolean;
}

interface BulkCreateResult {
  userId: string;
  success: boolean;
  provider: string;
  error?: string;
  eventId?: string;
}

/**
 * 一括カレンダー追加APIエンドポイント
 * 複数メンバーのカレンダーに同じイベントを一度に追加
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ groupId: string }> }
) {
  try {
    const { groupId } = await params;

    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // グループメンバーシップ確認
    const groupMember = await prisma.groupMember.findUnique({
      where: {
        groupId_userId: {
          groupId: groupId,
          userId: user.id
        }
      }
    });

    if (!groupMember) {
      return NextResponse.json({ error: 'Not a member of this group' }, { status: 403 });
    }

    // リクエストボディ取得
    const body = await request.json();
    const { event, memberIds } = body as { event: EventData; memberIds: string[] };

    // バリデーション
    if (!event || !event.title || !event.startTime || !event.endTime) {
      return NextResponse.json({ error: 'Event data is incomplete' }, { status: 400 });
    }

    if (!memberIds || !Array.isArray(memberIds) || memberIds.length === 0) {
      return NextResponse.json({ error: 'memberIds array is required' }, { status: 400 });
    }

    // GroupEventを作成
    const groupEvent = await prisma.groupEvent.create({
      data: {
        groupId: groupId,
        userId: user.id,
        title: event.title,
        description: event.description || null,
        startTime: new Date(event.startTime),
        endTime: new Date(event.endTime),
        location: event.location || null,
        isAllDay: event.isAllDay || false,
        visibility: 'public',
        provider: (session as any).provider || 'google'
      },
      include: {
        user: {
          select: { id: true, name: true, email: true }
        }
      }
    });

    // 各メンバーのカレンダーにイベント追加
    const results: BulkCreateResult[] = [];

    for (const memberId of memberIds) {
      try {
        // メンバー情報取得
        const member = await prisma.groupMember.findFirst({
          where: {
            groupId: groupId,
            userId: memberId
          },
          include: {
            user: true
          }
        });

        if (!member) {
          results.push({
            userId: memberId,
            success: false,
            provider: 'unknown',
            error: 'User is not a group member'
          });
          continue;
        }

        const provider = member.provider || 'google';

        // プロバイダー別の処理
        if (provider === 'google') {
          // Google Calendar API
          const account = await prisma.account.findFirst({
            where: {
              userId: memberId,
              provider: 'google'
            }
          });

          if (!account?.access_token) {
            results.push({
              userId: memberId,
              success: false,
              provider,
              error: 'No access token available'
            });
            continue;
          }

          // Google Calendarイベント作成
          const eventData = {
            summary: event.title,
            description: event.description || '',
            start: {
              dateTime: event.startTime,
              timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            },
            end: {
              dateTime: event.endTime,
              timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            },
            location: event.location || undefined,
          };

          const response = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${account.access_token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(eventData),
          });

          if (!response.ok) {
            const errorData = await response.json();
            throw new Error(`Google Calendar API error: ${errorData.error?.message || response.statusText}`);
          }

          const createdEvent = await response.json();
          results.push({
            userId: memberId,
            success: true,
            provider,
            eventId: createdEvent.id
          });

        } else if (provider === 'apple-caldav') {
          // Apple CalDAV対応
          try {
            // ユーザーのCalDAV認証情報を取得
            const { PrismaClient: PClient } = await import('@prisma/client');
            const prismaClient = new PClient();

            const userData = await prismaClient.user.findUnique({
              where: { id: memberId }
            });

            if (!userData) {
              throw new Error('User data not found');
            }

            // CalDAV認証情報ヘルパーを使用
            const { getCalDavPassword } = await import('@/lib/caldavHelper');
            const calDavPassword = getCalDavPassword(userData);
            const calDavEmail = userData.appleCalDavEmail || userData.email;

            if (!calDavEmail || !calDavPassword) {
              throw new Error('CalDAV credentials not found');
            }

            // CalDAVServiceを使用してイベント作成
            const { CalDAVService } = await import('@/services/caldav');
            const caldavService = new CalDAVService(calDavEmail, calDavPassword);

            // CalDAV接続
            const connected = await caldavService.connect();
            if (!connected) {
              throw new Error('Failed to connect to CalDAV');
            }

            // カレンダー一覧取得
            const calendars = await caldavService.getCalendars();
            const primaryCalendar = calendars[0];

            if (!primaryCalendar) {
              throw new Error('No calendars available');
            }

            // イベント作成
            const caldavEvent = {
              title: event.title,
              description: event.description || '',
              startTime: new Date(event.startTime),
              endTime: new Date(event.endTime),
              location: event.location || undefined,
              isAllDay: event.isAllDay || false
            };

            const eventId = await caldavService.createEvent(primaryCalendar.url, caldavEvent);

            await prismaClient.$disconnect();

            results.push({
              userId: memberId,
              success: true,
              provider,
              eventId
            });
          } catch (caldavError) {
            console.error(`Apple CalDAV event creation failed for user ${memberId}:`, caldavError);
            results.push({
              userId: memberId,
              success: false,
              provider,
              error: caldavError instanceof Error ? caldavError.message : 'Unknown CalDAV error'
            });
          }
        } else {
          results.push({
            userId: memberId,
            success: false,
            provider,
            error: 'Unknown provider'
          });
        }

      } catch (error) {
        console.error(`Failed to create event for user ${memberId}:`, error);
        results.push({
          userId: memberId,
          success: false,
          provider: 'unknown',
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    // 成功・失敗の集計
    const successCount = results.filter(r => r.success).length;
    const failureCount = results.length - successCount;

    return NextResponse.json({
      success: true,
      groupEvent,
      results,
      summary: {
        total: results.length,
        succeeded: successCount,
        failed: failureCount
      },
      message: `${successCount}/${results.length}人のカレンダーにイベントを追加しました`
    });

  } catch (error) {
    console.error('Bulk event creation error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
