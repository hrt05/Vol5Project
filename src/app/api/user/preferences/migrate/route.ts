import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// localStorage のデータをデータベースに移行
export async function POST(request: NextRequest) {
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

    // localStorageデータをデータベースに保存
    const migratedPreferences = await prisma.userPreference.create({
      data: {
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
  } catch (error) {
    console.error('Migration error:', error);
    return NextResponse.json({ error: 'Migration failed' }, { status: 500 });
  }
}