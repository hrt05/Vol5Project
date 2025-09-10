import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// タスク一覧取得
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

    const { searchParams } = new URL(request.url);
    const priority = searchParams.get('priority');
    const completed = searchParams.get('completed');
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!) : undefined;

    const where: any = { userId: user.id };
    
    if (priority) {
      where.priority = priority;
    }
    
    if (completed !== null) {
      where.completed = completed === 'true';
    }

    const tasks = await prisma.task.findMany({
      where,
      orderBy: [
        { completed: 'asc' },
        { priority: 'desc' },
        { deadline: 'asc' },
        { createdAt: 'desc' }
      ],
      take: limit
    });

    return NextResponse.json({
      tasks,
      count: tasks.length
    });

  } catch (error) {
    console.error('Tasks fetch error:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      tasks: [],
      count: 0
    }, { status: 500 });
  }
}

// タスク作成
export async function POST(request: NextRequest) {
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

    const body = await request.json();
    const { title, description, priority, source, sourceId, deadline } = body;

    if (!title || !priority || !source) {
      return NextResponse.json({ 
        error: 'Missing required fields: title, priority, source' 
      }, { status: 400 });
    }

    const task = await prisma.task.create({
      data: {
        userId: user.id,
        title,
        description,
        priority,
        source,
        sourceId,
        deadline: deadline ? new Date(deadline) : null
      }
    });

    return NextResponse.json({ task });

  } catch (error) {
    console.error('Task creation error:', error);
    return NextResponse.json({ 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}

// タスク一括作成
export async function PUT(request: NextRequest) {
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

    const body = await request.json();
    const { tasks } = body;

    if (!Array.isArray(tasks)) {
      return NextResponse.json({ 
        error: 'Tasks must be an array' 
      }, { status: 400 });
    }

    // 既存のタスクを削除（同じsourceのもの）
    const sources = tasks.map(t => t.source).filter(Boolean);
    if (sources.length > 0) {
      await prisma.task.deleteMany({
        where: {
          userId: user.id,
          source: { in: sources },
          completed: false
        }
      });
    }

    // 新しいタスクを作成
    const createdTasks = await Promise.all(
      tasks.map(async (taskData: any) => {
        const { title, description, priority, source, sourceId, deadline } = taskData;
        
        if (!title || !priority || !source) {
          return null;
        }

        return prisma.task.create({
          data: {
            userId: user.id,
            title,
            description,
            priority,
            source,
            sourceId,
            deadline: deadline ? new Date(deadline) : null
          }
        });
      })
    );

    const validTasks = createdTasks.filter(task => task !== null);

    return NextResponse.json({ 
      tasks: validTasks,
      count: validTasks.length
    });

  } catch (error) {
    console.error('Bulk task creation error:', error);
    return NextResponse.json({ 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}