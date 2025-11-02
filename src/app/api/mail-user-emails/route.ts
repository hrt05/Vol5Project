import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

/**
 * 個人メール取得API (GET)
 * DBから保存されたUserEmailを取得
 */
export async function GET(request: NextRequest) {
  console.log('=== /api/mail-user-emails GET HANDLER EXECUTED ===');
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

    // クエリパラメータから件数を取得
    const { searchParams } = new URL(request.url);
    const limitParam = searchParams.get('limit');
    const limit = limitParam ? parseInt(limitParam) : 50;

    // DBからメール取得
    const emails = await prisma.userEmail.findMany({
      where: {
        userId: user.id,
        isArchived: false
      },
      orderBy: {
        receivedAt: 'desc'
      },
      take: limit
    });

    return NextResponse.json({
      success: true,
      emails,
      count: emails.length
    });

  } catch (error) {
    console.error('User email fetch error:', error);

    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
