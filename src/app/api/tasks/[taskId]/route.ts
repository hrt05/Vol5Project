import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// PATCH /api/tasks/[taskId] - タスク更新
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ taskId: string }> }
) {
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
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const body = await request.json();
    const { taskId } = await params;

    // タスク更新
    const updatedTask = await prisma.emailTask.updateMany({
      where: {
        userId: user.id,
        gmailMessageId: taskId
      },
      data: {
        ...(body.isCompleted !== undefined && {
          isCompleted: body.isCompleted,
          completedAt: body.isCompleted ? new Date() : null
        }),
        ...(body.isScheduled !== undefined && {
          isScheduled: body.isScheduled,
          calendarEventId: body.calendarEventId,
          scheduledAt: body.isScheduled ? new Date(body.scheduledAt || new Date()) : null
        })
      }
    });

    if (updatedTask.count === 0) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('PATCH /api/tasks/[taskId] error:', error);
    return NextResponse.json(
      { error: 'Failed to update task' },
      { status: 500 }
    );
  }
}

// DELETE /api/tasks/[taskId] - タスク削除
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ taskId: string }> }
) {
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
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const { taskId } = await params;

    // タスク削除
    const deletedTask = await prisma.emailTask.deleteMany({
      where: {
        userId: user.id,
        gmailMessageId: taskId
      }
    });

    if (deletedTask.count === 0) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/tasks/[taskId] error:', error);
    return NextResponse.json(
      { error: 'Failed to delete task' },
      { status: 500 }
    );
  }
}
