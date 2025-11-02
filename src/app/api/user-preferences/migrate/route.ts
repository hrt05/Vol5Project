import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';

// localStorage のデータをデータベースに移行
export async function POST(request: NextRequest) {
  console.log('=== /api/user-preferences/migrate POST HANDLER EXECUTED ===');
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

    const { categories, timePreferences } = await request.json();

    if (!categories || !timePreferences) {
      return NextResponse.json({ error: 'Invalid migration data' }, { status: 400 });
    }

    // 既存のDB設定がある場合は移行をスキップ
    if (user.preferences) {
      return NextResponse.json({
        message: 'Migration skipped - preferences already exist in database',
        migrated: false
      });
    }

    // localStorageデータをデータベースに保存 (upsertを使用してユニーク制約エラーを回避)
    try {
      const migratedPreferences = await prisma.userPreference.upsert({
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
        message: 'LocalStorage data migrated to database successfully',
        migrated: true,
        preferences: {
          categories: migratedPreferences.categoryScores,
          timePreferences: migratedPreferences.timePreferences,
          lastUpdated: migratedPreferences.updatedAt.toISOString()
        }
      });
    } catch (createError) {
      // ユニーク制約エラーの場合は既存のデータを返す
      if (createError instanceof Prisma.PrismaClientKnownRequestError && createError.code === 'P2002') {
        const existingPreferences = await prisma.userPreference.findUnique({
          where: { userId: user.id }
        });

        return NextResponse.json({
          message: 'Migration skipped - preferences already exist in database',
          migrated: false,
          preferences: existingPreferences ? {
            categories: existingPreferences.categoryScores,
            timePreferences: existingPreferences.timePreferences,
            lastUpdated: existingPreferences.updatedAt.toISOString()
          } : undefined
        });
      }
      throw createError;
    }
  } catch (error) {
    console.error('Migration error:', error);
    return NextResponse.json({
      error: 'Migration failed',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
