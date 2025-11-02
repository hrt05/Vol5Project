import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface TimeSlot {
  startTime: Date;
  endTime: Date;
}

interface FreeSlot {
  startTime: string;
  endTime: string;
  duration: number; // 分単位
  availableMembers: string[];
}

/**
 * 共通空き時間検出APIエンドポイント
 * グループメンバー全員の空き時間を検出する
 */
export async function GET(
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

    // クエリパラメータ取得
    const { searchParams } = new URL(request.url);
    const startDateParam = searchParams.get('startDate');
    const endDateParam = searchParams.get('endDate');
    const durationParam = searchParams.get('duration');
    const userIdsParam = searchParams.get('userIds');

    if (!startDateParam || !endDateParam) {
      return NextResponse.json({ error: 'startDate and endDate are required' }, { status: 400 });
    }

    const startDate = new Date(startDateParam);
    const endDate = new Date(endDateParam);
    const duration = durationParam ? parseInt(durationParam) : 60; // デフォルト60分

    // 対象ユーザーID取得（省略時は全メンバー）
    let targetUserIds: string[];
    if (userIdsParam) {
      targetUserIds = userIdsParam.split(',');
    } else {
      const groupMembers = await prisma.groupMember.findMany({
        where: { groupId },
        select: { userId: true }
      });
      targetUserIds = groupMembers.map(m => m.userId);
    }

    if (targetUserIds.length === 0) {
      return NextResponse.json({ freeSlots: [] });
    }

    // 各メンバーの予定を取得
    const allEvents: { [userId: string]: TimeSlot[] } = {};

    for (const userId of targetUserIds) {
      // UserEvent（個人カレンダー）を取得
      const userEvents = await prisma.userEvent.findMany({
        where: {
          userId,
          startTime: { lte: endDate },
          endTime: { gte: startDate }
        },
        select: {
          startTime: true,
          endTime: true
        }
      });

      // GroupEvent（グループカレンダー）を取得
      const groupEvents = await prisma.groupEvent.findMany({
        where: {
          userId,
          groupId,
          startTime: { lte: endDate },
          endTime: { gte: startDate }
        },
        select: {
          startTime: true,
          endTime: true
        }
      });

      // イベントをマージ
      allEvents[userId] = [
        ...userEvents.map(e => ({ startTime: e.startTime, endTime: e.endTime })),
        ...groupEvents.map(e => ({ startTime: e.startTime, endTime: e.endTime }))
      ].sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
    }

    // 全メンバーの共通空き時間を計算
    const freeSlots = calculateCommonFreeTime(
      allEvents,
      targetUserIds,
      startDate,
      endDate,
      duration
    );

    return NextResponse.json({ freeSlots });
  } catch (error) {
    console.error('Free time calculation error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/**
 * 共通空き時間を計算
 */
function calculateCommonFreeTime(
  allEvents: { [userId: string]: TimeSlot[] },
  userIds: string[],
  startDate: Date,
  endDate: Date,
  minDuration: number
): FreeSlot[] {
  const freeSlots: FreeSlot[] = [];

  // タイムスロットを15分単位で区切る
  const slotDuration = 15 * 60 * 1000; // 15分（ミリ秒）
  const currentTime = new Date(startDate.getTime());

  while (currentTime < endDate) {
    const slotEnd = new Date(currentTime.getTime() + slotDuration);

    // このスロットで空いているユーザーを確認
    const availableMembers = userIds.filter(userId => {
      const userEvents = allEvents[userId] || [];
      return !userEvents.some(event =>
        event.startTime < slotEnd && event.endTime > currentTime
      );
    });

    // 全員が空いている場合
    if (availableMembers.length === userIds.length) {
      // 既存の空きスロットに連続している場合は結合
      if (freeSlots.length > 0) {
        const lastSlot = freeSlots[freeSlots.length - 1];
        const lastEnd = new Date(lastSlot.endTime);

        if (lastEnd.getTime() === currentTime.getTime()) {
          // 連続しているので結合
          lastSlot.endTime = slotEnd.toISOString();
          lastSlot.duration = (new Date(lastSlot.endTime).getTime() - new Date(lastSlot.startTime).getTime()) / (60 * 1000);
        } else {
          // 新しいスロット
          freeSlots.push({
            startTime: currentTime.toISOString(),
            endTime: slotEnd.toISOString(),
            duration: slotDuration / (60 * 1000),
            availableMembers
          });
        }
      } else {
        // 最初のスロット
        freeSlots.push({
          startTime: currentTime.toISOString(),
          endTime: slotEnd.toISOString(),
          duration: slotDuration / (60 * 1000),
          availableMembers
        });
      }
    }

    currentTime.setTime(currentTime.getTime() + slotDuration);
  }

  // 最小継続時間でフィルタリング
  return freeSlots.filter(slot => slot.duration >= minDuration);
}
