import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkAuth, userNotFound, badRequest, success, handleError } from '@/lib/apiError';

/**
 * 同期設定取得APIエンドポイント
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const authError = checkAuth(session);
    if (authError) return authError;

    const user = await prisma.user.findUnique({
      where: { email: (session as any).user.email },
      include: {
        syncMetadata: true
      }
    });

    if (!user) return userNotFound();

    // SyncMetadataが存在しない場合はデフォルト値で作成
    if (!user.syncMetadata) {
      const syncMetadata = await prisma.syncMetadata.create({
        data: {
          userId: user.id,
          autoSyncInterval: 600, // 10分
          autoSyncEnabled: true
        }
      });

      return success({
        autoSyncInterval: syncMetadata.autoSyncInterval,
        autoSyncEnabled: syncMetadata.autoSyncEnabled
      });
    }

    return success({
      autoSyncInterval: user.syncMetadata.autoSyncInterval,
      autoSyncEnabled: user.syncMetadata.autoSyncEnabled
    });
  } catch (error) {
    return handleError(error, 'GET /api/user/sync-settings');
  }
}

/**
 * 同期設定更新APIエンドポイント
 */
export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const authError = checkAuth(session);
    if (authError) return authError;

    const user = await prisma.user.findUnique({
      where: { email: (session as any).user.email }
    });

    if (!user) return userNotFound();

    const body = await request.json();
    const { autoSyncInterval, autoSyncEnabled } = body;

    // バリデーション
    if (autoSyncInterval !== undefined && typeof autoSyncInterval !== 'number') {
      return badRequest('autoSyncInterval must be a number');
    }

    if (autoSyncEnabled !== undefined && typeof autoSyncEnabled !== 'boolean') {
      return badRequest('autoSyncEnabled must be a boolean');
    }

    // 同期間隔の範囲チェック（0 = オフ、または 10分〜24時間）
    if (autoSyncInterval !== undefined && autoSyncInterval !== 0) {
      if (autoSyncInterval < 600 || autoSyncInterval > 86400) {
        return badRequest('autoSyncInterval must be 0 or between 600 (10 min) and 86400 (24 hours)');
      }
    }

    // SyncMetadata更新（upsert）
    const syncMetadata = await prisma.syncMetadata.upsert({
      where: { userId: user.id },
      update: {
        ...(autoSyncInterval !== undefined && { autoSyncInterval }),
        ...(autoSyncEnabled !== undefined && { autoSyncEnabled }),
        updatedAt: new Date()
      },
      create: {
        userId: user.id,
        autoSyncInterval: autoSyncInterval ?? 600,
        autoSyncEnabled: autoSyncEnabled ?? true
      }
    });

    return success({
      autoSyncInterval: syncMetadata.autoSyncInterval,
      autoSyncEnabled: syncMetadata.autoSyncEnabled
    }, 'Sync settings updated successfully');
  } catch (error) {
    return handleError(error, 'PUT /api/user/sync-settings');
  }
}
