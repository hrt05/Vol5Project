// src/app/api/users/sage-settings/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface SageSettings {
  voiceEnabled: boolean;
  characterId: string | null;
  voiceSpeed: number;
  volume: number;
}

// ユーザーのSage音声設定を取得
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: {
        sageVoiceEnabled: true,
        sageVoiceCharacterId: true,
        sageVoiceSettings: true,
      }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // デフォルト設定とマージ
    const defaultSettings = {
      voiceSpeed: 1.0,
      volume: 1.0,
    };

    const userSettings = user.sageVoiceSettings as Record<string, unknown> || {};
    const voiceSettings = { 
      ...defaultSettings, 
      ...userSettings 
    };

    const settings: SageSettings = {
      voiceEnabled: user.sageVoiceEnabled,
      characterId: user.sageVoiceCharacterId,
      voiceSpeed: voiceSettings.voiceSpeed as number,
      volume: voiceSettings.volume as number,
    };

    return NextResponse.json({ settings });

  } catch (error) {
    console.error('Get sage settings error:', error);
    return NextResponse.json(
      { error: 'Failed to get sage settings' },
      { status: 500 }
    );
  }
}

// ユーザーのSage音声設定を更新
export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { voiceEnabled, characterId, voiceSpeed, volume } = body;

    // バリデーション
    if (typeof voiceEnabled !== 'boolean') {
      return NextResponse.json(
        { error: 'voiceEnabled must be a boolean' },
        { status: 400 }
      );
    }

    if (characterId !== null && typeof characterId !== 'string') {
      return NextResponse.json(
        { error: 'characterId must be a string or null' },
        { status: 400 }
      );
    }

    if (typeof voiceSpeed !== 'number' || voiceSpeed < 0.5 || voiceSpeed > 2.0) {
      return NextResponse.json(
        { error: 'voiceSpeed must be a number between 0.5 and 2.0' },
        { status: 400 }
      );
    }

    if (typeof volume !== 'number' || volume < 0.0 || volume > 1.0) {
      return NextResponse.json(
        { error: 'volume must be a number between 0.0 and 1.0' },
        { status: 400 }
      );
    }

    // 音声が有効な場合はキャラクターIDが必須
    if (voiceEnabled && !characterId) {
      return NextResponse.json(
        { error: 'characterId is required when voice is enabled' },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // 設定を更新
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        sageVoiceEnabled: voiceEnabled,
        sageVoiceCharacterId: characterId,
        sageVoiceSettings: {
          voiceSpeed,
          volume,
        }
      },
      select: {
        sageVoiceEnabled: true,
        sageVoiceCharacterId: true,
        sageVoiceSettings: true,
      }
    });

    const settings: SageSettings = {
      voiceEnabled: updatedUser.sageVoiceEnabled,
      characterId: updatedUser.sageVoiceCharacterId,
      voiceSpeed: (updatedUser.sageVoiceSettings as Record<string, unknown>)?.voiceSpeed as number || 1.0,
      volume: (updatedUser.sageVoiceSettings as Record<string, unknown>)?.volume as number || 1.0,
    };

    return NextResponse.json({ 
      message: 'Settings updated successfully',
      settings 
    });

  } catch (error) {
    console.error('Update sage settings error:', error);
    return NextResponse.json(
      { error: 'Failed to update sage settings' },
      { status: 500 }
    );
  }
}

// PATCH: 部分的な設定更新
export async function PATCH(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: {
        id: true,
        sageVoiceEnabled: true,
        sageVoiceCharacterId: true,
        sageVoiceSettings: true,
      }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // 現在の設定を取得
    const currentSettings = (user.sageVoiceSettings as Record<string, unknown>) || {};
    
    // 更新データを準備
    const updateData: Record<string, unknown> = {};
    
    if ('voiceEnabled' in body) {
      if (typeof body.voiceEnabled !== 'boolean') {
        return NextResponse.json(
          { error: 'voiceEnabled must be a boolean' },
          { status: 400 }
        );
      }
      updateData.sageVoiceEnabled = body.voiceEnabled;
    }

    if ('characterId' in body) {
      if (body.characterId !== null && typeof body.characterId !== 'string') {
        return NextResponse.json(
          { error: 'characterId must be a string or null' },
          { status: 400 }
        );
      }
      updateData.sageVoiceCharacterId = body.characterId;
    }

    // 音声設定の更新
    const newVoiceSettings = { ...currentSettings };
    
    if ('voiceSpeed' in body) {
      if (typeof body.voiceSpeed !== 'number' || body.voiceSpeed < 0.5 || body.voiceSpeed > 2.0) {
        return NextResponse.json(
          { error: 'voiceSpeed must be a number between 0.5 and 2.0' },
          { status: 400 }
        );
      }
      newVoiceSettings.voiceSpeed = body.voiceSpeed;
    }

    if ('volume' in body) {
      if (typeof body.volume !== 'number' || body.volume < 0.0 || body.volume > 1.0) {
        return NextResponse.json(
          { error: 'volume must be a number between 0.0 and 1.0' },
          { status: 400 }
        );
      }
      newVoiceSettings.volume = body.volume;
    }

    if ('voiceSpeed' in body || 'volume' in body) {
      updateData.sageVoiceSettings = newVoiceSettings;
    }

    // 設定を更新
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: updateData,
      select: {
        sageVoiceEnabled: true,
        sageVoiceCharacterId: true,
        sageVoiceSettings: true,
      }
    });

    const settings: SageSettings = {
      voiceEnabled: updatedUser.sageVoiceEnabled,
      characterId: updatedUser.sageVoiceCharacterId,
      voiceSpeed: (updatedUser.sageVoiceSettings as Record<string, unknown>)?.voiceSpeed as number || 1.0,
      volume: (updatedUser.sageVoiceSettings as Record<string, unknown>)?.volume as number || 1.0,
    };

    return NextResponse.json({ 
      message: 'Settings updated successfully',
      settings 
    });

  } catch (error) {
    console.error('Patch sage settings error:', error);
    return NextResponse.json(
      { error: 'Failed to update sage settings' },
      { status: 500 }
    );
  }
}