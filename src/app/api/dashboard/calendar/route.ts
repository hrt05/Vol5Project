import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

/**
 * ダッシュボード用カレンダーAPI
 * UserEventテーブルからキャッシュされたイベントを取得（プロバイダー非依存）
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // ユーザー取得
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user) {
      // ★ 404ではなく200で空データを返す（修正）
      return NextResponse.json({
        events: [],
        todayEvents: [],
        monthEvents: [],
        count: 0,
        todayCount: 0,
        monthCount: 0,
        message: 'User not found. Please try logging in again.'
      }, { status: 200 });
    }

    // 日付範囲設定
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // ★ UserEventテーブルから今月のイベントを取得（プロバイダー非依存）
    const userEvents = await prisma.userEvent.findMany({
      where: {
        userId: user.id,
        isDeleted: false,
        startTime: {
          gte: today,
          lte: endOfMonth
        }
      },
      orderBy: {
        startTime: 'asc'
      },
      take: 50
    });

    // レスポンス形式に変換
    const events = userEvents.map(event => ({
      id: event.googleEventId || event.caldavEventId || event.id,
      title: event.title,
      startTime: event.startTime.toISOString(),
      endTime: event.endTime.toISOString(),
      location: event.location || null,
      description: event.description || null,
      isAllDay: event.isAllDay,
      provider: event.provider // ★ プロバイダー情報も返す
    }));

    // 今日のイベントのみを抽出
    const todayEvents = events.filter(event => {
      const eventDate = new Date(event.startTime);
      return eventDate >= today && eventDate < tomorrow;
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

    return NextResponse.json({
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error',
      events: [],
      count: 0
    }, { status: 500 });
  }
}