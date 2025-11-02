import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';
import type { TaskData } from '@/types/email';

const prisma = new PrismaClient();

// GET /api/tasks - タスク一覧取得
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // ユーザーIDを取得
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user) {
      // ★ 404ではなく200で空データを返す（修正）
      return NextResponse.json({
        tasks: [],
        count: 0,
        message: 'User not found. Please try logging in again.'
      }, { status: 200 });
    }

    // クエリパラメータ
    const { searchParams } = new URL(request.url);
    const completed = searchParams.get('completed');
    const priority = searchParams.get('priority');
    const hasDeadline = searchParams.get('hasDeadline');

    // タスク取得
    const tasks = await prisma.emailTask.findMany({
      where: {
        userId: user.id,
        ...(completed !== null && { isCompleted: completed === 'true' }),
        ...(priority && { priorityLevel: priority }),
        ...(hasDeadline !== null && { hasDeadline: hasDeadline === 'true' })
      },
      orderBy: [
        { isCompleted: 'asc' },
        { deadline: 'asc' },
        { createdAt: 'desc' }
      ]
    });

    // TaskData型に変換
    const taskData: TaskData[] = tasks.map(task => ({
      id: task.gmailMessageId,
      subject: task.subject,
      from: task.fromName || task.fromEmail,
      date: task.receivedAt.toLocaleString('ja-JP'),
      snippet: task.snippet,
      geminiAnalysis: task.geminiAnalysis as any,
      deadline: task.hasDeadline ? {
        hasDeadline: true,
        extractedDate: task.deadline?.toISOString(),
        originalText: task.deadlineText || undefined,
        confidenceScore: task.confidenceScore || undefined,
        daysRemaining: task.daysRemaining || undefined,
        isOverdue: task.isOverdue,
        urgencyStatus: task.urgencyStatus as any
      } : undefined,
      priority: {
        level: task.priorityLevel as any,
        label: task.priorityLabel,
        color: `priority${task.priorityLevel.charAt(0).toUpperCase() + task.priorityLevel.slice(1)}`
      },
      extractedAt: task.analyzedAt.toISOString(),
      isScheduled: task.isScheduled,
      calendarEventId: task.calendarEventId || undefined,
      scheduledAt: task.scheduledAt?.toISOString()
    }));

    return NextResponse.json({ tasks: taskData });
  } catch (error) {
    console.error('GET /api/tasks error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch tasks' },
      { status: 500 }
    );
  }
}

// POST /api/tasks - タスク保存
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // ユーザーIDを取得
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user) {
      // ★ 404ではなく200で空データを返す（修正）
      return NextResponse.json({
        success: false,
        count: 0,
        message: 'User not found. Please try logging in again.'
      }, { status: 200 });
    }

    const body = await request.json();
    const { tasks }: { tasks: TaskData[] } = body;

    if (!tasks || !Array.isArray(tasks)) {
      return NextResponse.json({ error: 'Invalid tasks data' }, { status: 400 });
    }

    // タスクを一括保存（upsert）
    const savedTasks = await Promise.all(
      tasks.map(task =>
        prisma.emailTask.upsert({
          where: {
            userId_gmailMessageId: {
              userId: user.id,
              gmailMessageId: task.id
            }
          },
          update: {
            subject: task.subject,
            fromEmail: task.from,
            fromName: task.from,
            snippet: task.snippet,
            receivedAt: new Date(task.date),
            geminiAnalysis: task.geminiAnalysis as any,
            hasDeadline: task.deadline?.hasDeadline || false,
            deadline: task.deadline?.extractedDate ? new Date(task.deadline.extractedDate) : null,
            deadlineText: task.deadline?.originalText,
            confidenceScore: task.deadline?.confidenceScore,
            daysRemaining: task.deadline?.daysRemaining,
            isOverdue: task.deadline?.isOverdue || false,
            urgencyStatus: task.deadline?.urgencyStatus || 'none',
            priorityLevel: task.priority.level,
            priorityLabel: task.priority.label,
            analyzedAt: new Date()
          },
          create: {
            userId: user.id,
            gmailMessageId: task.id,
            subject: task.subject,
            fromEmail: task.from,
            fromName: task.from,
            snippet: task.snippet,
            receivedAt: new Date(task.date),
            geminiAnalysis: task.geminiAnalysis as any,
            hasDeadline: task.deadline?.hasDeadline || false,
            deadline: task.deadline?.extractedDate ? new Date(task.deadline.extractedDate) : null,
            deadlineText: task.deadline?.originalText,
            confidenceScore: task.deadline?.confidenceScore,
            daysRemaining: task.deadline?.daysRemaining,
            isOverdue: task.deadline?.isOverdue || false,
            urgencyStatus: task.deadline?.urgencyStatus || 'none',
            priorityLevel: task.priority.level,
            priorityLabel: task.priority.label
          }
        })
      )
    );

    return NextResponse.json({
      success: true,
      count: savedTasks.length
    });
  } catch (error) {
    console.error('POST /api/tasks error:', error);
    return NextResponse.json(
      { error: 'Failed to save tasks' },
      { status: 500 }
    );
  }
}
