import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

/**
 * キャッシュデータ取得APIエンドポイント
 * DBに保存されたメール・カレンダー・タスクデータを高速取得
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // 時間範囲の計算
    const now = new Date();
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const oneWeekLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    // ユーザー取得
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: {
        userEmails: {
          where: {
            isDeleted: false,
            receivedAt: {
              gte: oneWeekAgo // 過去1週間のメールのみ
            }
          },
          orderBy: {
            receivedAt: 'desc'
          },
          take: 20 // 最大20件
        },
        userEvents: {
          where: {
            isDeleted: false,
            endTime: {
              gte: now // 現在時刻以降の終わってないイベントのみ
            },
            startTime: {
              lte: oneWeekLater // 1週間先までのイベント
            }
          },
          orderBy: {
            startTime: 'asc'
          },
          take: 20 // 最大20件
        },
        emailTasks: {
          orderBy: {
            createdAt: 'desc'
          },
          take: 50
        },
        syncMetadata: true,
        userAdvice: true // AIアドバイスも取得
      }
    });

    if (!user) {
      // ★ 404ではなく200で空データを返す（修正）
      return NextResponse.json({
        emails: [],
        events: [],
        tasks: [],
        syncMetadata: null,
        advice: null,
        counts: {
          emails: 0,
          events: 0,
          tasks: 0,
          completedTasks: 0,
          taskifiedEmails: 0,
          sharedEmails: 0,
          sharedEvents: 0
        },
        message: 'User not found. Please try logging in again.'
      }, { status: 200 });
    }

    // メールデータを整形
    const emails = user.userEmails.map(email => ({
      id: email.id,
      gmailMessageId: email.gmailMessageId,
      subject: email.subject,
      fromEmail: email.fromEmail,
      fromName: email.fromName,
      snippet: email.snippet,
      receivedAt: email.receivedAt.toISOString(),
      priority: email.priority,
      isTaskified: email.isTaskified,
      isSharedToGroup: email.isSharedToGroup,
      isArchived: email.isArchived
    }));

    // イベントデータを整形
    const events = user.userEvents.map(event => ({
      id: event.id,
      googleEventId: event.googleEventId,
      title: event.title,
      description: event.description,
      startTime: event.startTime.toISOString(),
      endTime: event.endTime.toISOString(),
      location: event.location,
      isAllDay: event.isAllDay,
      color: event.color,
      isSharedToGroup: event.isSharedToGroup
    }));

    // タスクデータを整形
    const tasks = user.emailTasks.map(task => ({
      id: task.id,
      gmailMessageId: task.gmailMessageId,
      subject: task.subject,
      fromEmail: task.fromEmail,
      fromName: task.fromName,
      snippet: task.snippet,
      receivedAt: task.receivedAt.toISOString(),
      priorityLevel: task.priorityLevel,
      priorityLabel: task.priorityLabel,
      hasDeadline: task.hasDeadline,
      deadline: task.deadline?.toISOString() || null,
      deadlineText: task.deadlineText,
      isOverdue: task.isOverdue,
      urgencyStatus: task.urgencyStatus,
      isScheduled: task.isScheduled,
      isCompleted: task.isCompleted,
      completedAt: task.completedAt?.toISOString() || null
    }));

    // 同期メタデータを整形
    const syncMetadata = user.syncMetadata ? {
      lastEmailSync: user.syncMetadata.lastEmailSync?.toISOString() || null,
      lastCalendarSync: user.syncMetadata.lastCalendarSync?.toISOString() || null,
      autoSyncInterval: user.syncMetadata.autoSyncInterval,
      autoSyncEnabled: user.syncMetadata.autoSyncEnabled,
      totalEmails: user.syncMetadata.totalEmails,
      totalEvents: user.syncMetadata.totalEvents,
      totalTasks: user.syncMetadata.totalTasks,
      sharedEmails: user.syncMetadata.sharedEmails,
      sharedEvents: user.syncMetadata.sharedEvents
    } : null;

    // AIアドバイスを整形
    const advice = user.userAdvice ? {
      taskAdvice: user.userAdvice.taskAdvice,
      lifeSupportAdvice: user.userAdvice.lifeSupportAdvice,
      taskAdviceUpdatedAt: user.userAdvice.taskAdviceUpdatedAt?.toISOString() || null,
      lifeSupportUpdatedAt: user.userAdvice.lifeSupportUpdatedAt?.toISOString() || null,
      lastGeneratedAt: user.userAdvice.lastGeneratedAt?.toISOString() || null,
      generationCount: user.userAdvice.generationCount
    } : null;

    return NextResponse.json({
      emails,
      events,
      tasks,
      syncMetadata,
      advice,
      counts: {
        emails: emails.length,
        events: events.length,
        tasks: tasks.length,
        completedTasks: tasks.filter(t => t.isCompleted).length,
        taskifiedEmails: emails.filter(e => e.isTaskified).length,
        sharedEmails: emails.filter(e => e.isSharedToGroup).length,
        sharedEvents: events.filter(e => e.isSharedToGroup).length
      }
    });

  } catch (error) {
    console.error('Cached data fetch error:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
