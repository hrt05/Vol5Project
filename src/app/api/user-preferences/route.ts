import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// ユーザー好み取得
export async function GET() {
  console.log('=== /api/user-preferences GET HANDLER EXECUTED ===');
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: {
        preferences: true
      }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // 設定が存在しない場合はデフォルトを返す
    const preferences = user.preferences || {
      categoryScores: {},
      timePreferences: {}
    };

    return NextResponse.json({
      categories: preferences.categoryScores,
      timePreferences: preferences.timePreferences,
      lastUpdated: 'updatedAt' in preferences ? preferences.updatedAt.toISOString() : new Date().toISOString()
    });
  } catch (error) {
    console.error('User preferences fetch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ユーザー好み保存
export async function POST(request: NextRequest) {
  console.log('=== /api/user-preferences POST HANDLER EXECUTED ===');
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

    const { categories, timePreferences } = await request.json();

    if (!categories || !timePreferences) {
      return NextResponse.json({ error: 'Invalid request data' }, { status: 400 });
    }

    // upsert操作でユーザー設定を保存/更新
    const savedPreferences = await prisma.userPreference.upsert({
      where: { userId: user.id },
      update: {
        categoryScores: categories,
        timePreferences: timePreferences
      },
      create: {
        userId: user.id,
        categoryScores: categories,
        timePreferences: timePreferences
      }
    });

    return NextResponse.json({
      message: 'Preferences saved successfully',
      categories: savedPreferences.categoryScores,
      timePreferences: savedPreferences.timePreferences,
      lastUpdated: savedPreferences.updatedAt.toISOString()
    });
  } catch (error) {
    console.error('User preferences save error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}