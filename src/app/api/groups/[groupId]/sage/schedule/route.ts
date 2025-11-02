import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';
import type { ScheduleProposal } from '@/services/sageService';
import { GoogleGenerativeAI } from '@google/generative-ai';

const prisma = new PrismaClient();

// Gemini API初期化
const genAI = process.env.GEMINI_API_KEY
  ? new GoogleGenerativeAI(process.env.GEMINI_API_KEY)
  : null;

/**
 * Sage AI日程提案API（GET）
 * 共通空き時間を検出し、AIが最適なスケジュールを提案
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ groupId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { groupId } = await context.params;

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

    // クエリパラメータ取得
    const { searchParams } = new URL(request.url);
    const duration = parseInt(searchParams.get('duration') || '60'); // デフォルト60分
    const targetDate = searchParams.get('targetDate') || new Date().toISOString().split('T')[0]; // デフォルト今日

    // 対象期間を設定（指定日から7日間）
    const startDate = new Date(targetDate);
    startDate.setHours(9, 0, 0, 0); // 9:00から
    const endDate = new Date(targetDate);
    endDate.setDate(endDate.getDate() + 7);
    endDate.setHours(18, 0, 0, 0); // 18:00まで

    // 共通空き時間APIを呼び出し
    const freeTimeResponse = await fetch(
      `${request.nextUrl.origin}/api/groups/${groupId}/free-time?` +
      `startDate=${startDate.toISOString()}&` +
      `endDate=${endDate.toISOString()}&` +
      `duration=${duration}`,
      {
        headers: {
          cookie: request.headers.get('cookie') || ''
        }
      }
    );

    if (!freeTimeResponse.ok) {
      throw new Error('Failed to fetch free time slots');
    }

    const { freeSlots } = await freeTimeResponse.json();

    if (!freeSlots || freeSlots.length === 0) {
      return NextResponse.json({
        success: false,
        message: '指定期間内に全メンバーが参加可能な時間が見つかりませんでした',
        proposals: []
      });
    }

    // グループ情報とメンバー情報を取得
    const group = await prisma.group.findUnique({
      where: { id: groupId },
      include: {
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true }
            }
          }
        }
      }
    });

    if (!group) {
      return NextResponse.json({ error: 'Group not found' }, { status: 404 });
    }

    // AI提案生成（Gemini API）
    let proposals: ScheduleProposal[] = [];

    if (genAI && freeSlots.length > 0) {
      const model = genAI.getGenerativeModel({ model: 'gemini-pro' });

      // 上位3つの空き時間スロットを選択
      const topSlots = freeSlots.slice(0, 3);

      const prompt = `あなたはグループスケジュール調整の専門家です。
以下の情報を元に、最適なミーティング時間を提案してください。

グループ名: ${group.name}
メンバー数: ${group.members.length}人
必要な時間: ${duration}分

利用可能な時間スロット:
${topSlots.map((slot: any, index: number) => `
${index + 1}. ${new Date(slot.startTime).toLocaleString('ja-JP')} - ${new Date(slot.endTime).toLocaleString('ja-JP')} (${slot.duration}分)
`).join('')}

以下の形式でJSON配列として3つの提案を返してください：
[
  {
    "title": "ミーティングのタイトル",
    "description": "ミーティングの目的や内容",
    "startTime": "ISO 8601形式の開始時刻",
    "endTime": "ISO 8601形式の終了時刻",
    "reason": "この時間を推奨する理由",
    "location": "オンライン" または "会議室A" など
  }
]

注意:
- startTimeとendTimeは利用可能なスロット内で設定してください
- reasonは具体的で説得力のあるものにしてください
- 時間帯の特徴（午前/午後/夕方）を考慮してください`;

      try {
        const result = await model.generateContent(prompt);
        const responseText = result.response.text();

        // JSONの抽出
        const jsonMatch = responseText.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          proposals = JSON.parse(jsonMatch[0]);
        }
      } catch (error) {
        console.error('Gemini API error:', error);
        // Gemini失敗時は手動で提案生成
        proposals = generateFallbackProposals(topSlots, duration);
      }
    } else {
      // Gemini利用不可時は手動で提案生成
      const topSlots = freeSlots.slice(0, 3);
      proposals = generateFallbackProposals(topSlots, duration);
    }

    return NextResponse.json({
      success: true,
      proposals,
      freeSlots: freeSlots.slice(0, 5), // 上位5つの空き時間も返却
      message: `${proposals.length}件の日程提案を生成しました`
    });

  } catch (error) {
    console.error('Schedule proposal error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * Gemini失敗時のフォールバック提案生成
 */
function generateFallbackProposals(
  freeSlots: any[],
  duration: number
): ScheduleProposal[] {
  return freeSlots.slice(0, 3).map((slot: any, index: number) => {
    const start = new Date(slot.startTime);
    const end = new Date(start.getTime() + duration * 60 * 1000);

    const hour = start.getHours();
    let timeOfDay = '午前';
    let reason = '全メンバーが参加可能な時間帯です。';

    if (hour >= 12 && hour < 17) {
      timeOfDay = '午後';
      reason += '午後の時間帯で、集中力が高まる時間です。';
    } else if (hour >= 17) {
      timeOfDay = '夕方';
      reason += '夕方の落ち着いた時間帯で、まとめの議論に適しています。';
    } else {
      reason += '午前中の時間帯で、活発な議論が期待できます。';
    }

    return {
      title: `${timeOfDay}のグループミーティング${index > 0 ? ` (案${index + 1})` : ''}`,
      description: `グループメンバー全員が参加可能なミーティングです。`,
      startTime: start.toISOString(),
      endTime: end.toISOString(),
      reason,
      location: 'オンライン'
    };
  });
}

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