import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

/**
 * AIアドバイスキャッシュ取得APIエンドポイント
 * DBに保存されたタスクアドバイスと生活サポート提案を取得
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // ユーザー取得
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: {
        userAdvice: true
      }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // アドバイスが存在しない場合はnullを返す
    if (!user.userAdvice) {
      return NextResponse.json({
        taskAdvice: null,
        lifeSupportAdvice: null,
        lastGeneratedAt: null,
        generationCount: 0,
        needsGeneration: true
      });
    }

    return NextResponse.json({
      taskAdvice: user.userAdvice.taskAdvice,
      lifeSupportAdvice: user.userAdvice.lifeSupportAdvice,
      taskAdviceUpdatedAt: user.userAdvice.taskAdviceUpdatedAt?.toISOString() || null,
      lifeSupportUpdatedAt: user.userAdvice.lifeSupportUpdatedAt?.toISOString() || null,
      lastGeneratedAt: user.userAdvice.lastGeneratedAt?.toISOString() || null,
      generationCount: user.userAdvice.generationCount,
      needsGeneration: false
    });

  } catch (error) {
    console.error('Cached advice fetch error:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
