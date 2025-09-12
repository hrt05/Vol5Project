import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';
import type { ScheduleProposal } from '@/services/sageService';

const prisma = new PrismaClient();

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ groupId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { groupId } = await context.params;
    const body = await request.json();
    const { proposal, participants } = body;

    // バリデーション
    if (!proposal || typeof proposal !== 'object') {
      return NextResponse.json({ error: 'Schedule proposal is required' }, { status: 400 });
    }

    if (!participants || !Array.isArray(participants)) {
      return NextResponse.json({ error: 'Participants array is required' }, { status: 400 });
    }

    // ユーザーがグループメンバーかチェック
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const groupMember = await prisma.groupMember.findFirst({
      where: {
        groupId: groupId,
        userId: user.id
      }
    });

    if (!groupMember) {
      return NextResponse.json({ error: 'Access denied - not a group member' }, { status: 403 });
    }

    // グループメンバーなら誰でもスケジュール作成可能に変更（デバッグ用）
    console.log('User role:', groupMember.role, 'Creating schedule for group:', groupId);

    // プロポーザルをGroupEventとして保存
    const scheduleProposal = proposal as ScheduleProposal;
    
    console.log('Creating GroupEvent with data:', {
      groupId,
      userId: user.id,
      title: scheduleProposal.title,
      startTime: scheduleProposal.startTime,
      endTime: scheduleProposal.endTime,
      participants
    });
    
    const groupEvent = await prisma.groupEvent.create({
      data: {
        groupId: groupId,
        userId: user.id,
        title: scheduleProposal.title,
        description: `${scheduleProposal.description}\n\n🧙‍♂️ 賢者(Sage)による提案: ${scheduleProposal.reason}`,
        startTime: new Date(scheduleProposal.startTime),
        endTime: new Date(scheduleProposal.endTime),
        location: scheduleProposal.location || null,
        isAllDay: false,
        visibility: 'public',
        color: '#3B82F6' // 青色でSage提案を区別
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    });

    console.log('GroupEvent created successfully:', groupEvent);

    // 参加者にGoogle Calendarイベントを作成
    const calendarResults = await createCalendarEventsForParticipants(
      groupId,
      participants,
      scheduleProposal,
      session.accessToken as string
    );

    // 成功した場合、最初のGoogle Event IDでGroupEventを更新
    const successfulResult = calendarResults.find(result => result.success && result.googleEventId);
    if (successfulResult?.googleEventId) {
      await prisma.groupEvent.update({
        where: { id: groupEvent.id },
        data: { googleEventId: successfulResult.googleEventId }
      });
      console.log(`Updated GroupEvent ${groupEvent.id} with Google Event ID: ${successfulResult.googleEventId}`);
    }

    return NextResponse.json({
      success: true,
      groupEvent,
      calendarResults,
      message: 'スケジュールが正常に作成されました'
    });

  } catch (error) {
    console.error('Schedule creation error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * 参加者のGoogle Calendarにイベントを作成
 */
async function createCalendarEventsForParticipants(
  groupId: string,
  participantIds: string[],
  scheduleProposal: ScheduleProposal,
  creatorAccessToken: string
): Promise<Array<{ userId: string; success: boolean; error?: string; googleEventId?: string }>> {
  const results: Array<{ userId: string; success: boolean; error?: string; googleEventId?: string }> = [];

  for (const participantId of participantIds) {
    try {
      // 参加者がグループメンバーかチェック
      const member = await prisma.groupMember.findFirst({
        where: {
          groupId: groupId,
          userId: participantId
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        }
      });

      if (!member) {
        results.push({
          userId: participantId,
          success: false,
          error: 'User is not a group member'
        });
        continue;
      }

      // 各参加者のアクセストークンを取得
      const userAccount = await prisma.account.findFirst({
        where: {
          userId: participantId,
          provider: 'google'
        }
      });

      if (!userAccount?.access_token) {
        // アクセストークンがない場合は作成者のトークンを使用
        console.log(`Using creator's token for user ${participantId} (no personal token found)`);
      }

      const accessToken = userAccount?.access_token || creatorAccessToken;

      // 参加者のメールアドレスを取得
      let attendeesEmails: string[] = [];
      if (participantIds.length > 1) {
        const participants = await prisma.user.findMany({
          where: { id: { in: participantIds } },
          select: { email: true }
        });
        attendeesEmails = participants.map((p: any) => p.email).filter((email: any): email is string => email !== null);
      }

      // Google Calendarイベントデータを準備
      const eventData = {
        summary: scheduleProposal.title,
        description: `${scheduleProposal.description}\n\n🧙‍♂️ 賢者(Sage)による提案: ${scheduleProposal.reason}`,
        start: {
          dateTime: scheduleProposal.startTime,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        end: {
          dateTime: scheduleProposal.endTime,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        location: scheduleProposal.location || undefined,
        attendees: attendeesEmails.length > 0 ? attendeesEmails.map(email => ({ email })) : undefined,
        reminders: {
          useDefault: false,
          overrides: [
            { method: 'popup', minutes: 15 },
          ],
        },
      };

      // Google Calendar APIに直接リクエスト
      const response = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(eventData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`Calendar event creation failed: ${errorData.error?.message || response.statusText}`);
      }

      const createdEvent = await response.json();
      const eventId = createdEvent.id;
      
      console.log(`Calendar event created for user ${participantId}: ${eventId}`);
      
      results.push({
        userId: participantId,
        success: true,
        googleEventId: eventId
      });

    } catch (error) {
      console.error(`Failed to create calendar event for user ${participantId}:`, error);
      results.push({
        userId: participantId,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  return results;
}