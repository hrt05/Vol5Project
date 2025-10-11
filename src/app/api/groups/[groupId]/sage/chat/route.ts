import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';
import { SageService } from '@/services/sageService';
import type { SageContext } from '@/services/sageService';
import { sageVoiceContentFilter } from '@/services/voiceContentFilter';
import { sageVoiceService } from '@/services/sageVoiceService';

const prisma = new PrismaClient();

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ groupId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { groupId } = await context.params;
    const body = await request.json();
    const { query, context: sageContext } = body;

    // バリデーション
    if (!query || typeof query !== 'string' || query.trim().length === 0) {
      return NextResponse.json({ error: 'Query is required' }, { status: 400 });
    }

    if (!sageContext) {
      return NextResponse.json({ error: 'Context is required' }, { status: 400 });
    }

    // ユーザーがグループメンバーかチェック
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const groupMember = await prisma.groupMember.findFirst({
      where: {
        groupId: groupId,
        userId: user.id
      }
    });

    if (!groupMember) {
      return NextResponse.json({ error: 'Access denied - not a group member' }, { status: 403 });
    }

    // SageServiceを初期化
    const sageService = new SageService();

    // AI応答を生成
    const sageResponse = await sageService.generateSageResponse(
      query.trim(),
      sageContext as SageContext
    );

    // 音声生成の判定と処理
    let voiceUrl: string | undefined;
    let voiceContent: string | undefined;
    let characterImage: string | undefined;
    
    // ユーザーの音声設定を取得
    const userVoiceSettings = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        sageVoiceEnabled: true,
        sageVoiceCharacterId: true,
        sageVoiceSettings: true,
      }
    });

    // キャラクター画像を取得（設定されている場合）
    if (userVoiceSettings?.sageVoiceCharacterId) {
      try {
        const voiceActorsResponse = await fetch(`${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/api/voice-actors`);
        if (voiceActorsResponse.ok) {
          const voiceActorsData = await voiceActorsResponse.json();
          const selectedCharacter = voiceActorsData.voiceActors?.find(
            (actor: any) => actor.id === userVoiceSettings.sageVoiceCharacterId
          );
          if (selectedCharacter) {
            characterImage = selectedCharacter.largeImageUrl || 
                           selectedCharacter.mediumImageUrl || 
                           selectedCharacter.smallImageUrl;
          }
        }
      } catch (error) {
        console.warn('Failed to fetch character image:', error);
        // エラーが発生しても処理を続行
      }
    }

    // 音声生成の条件チェック
    const shouldGenerateVoice = userVoiceSettings?.sageVoiceEnabled && 
                               userVoiceSettings.sageVoiceCharacterId &&
                               sageVoiceContentFilter.shouldGenerateVoice(
                                 sageResponse.content,
                                 sageResponse.type
                               );

    if (shouldGenerateVoice) {
      try {
        // 音声化対象のテキストを取得
        voiceContent = sageVoiceContentFilter.getVoiceContent(
          sageResponse.content,
          sageResponse.type
        );

        // 音声生成
        const voiceSettings = (userVoiceSettings.sageVoiceSettings as Record<string, unknown>) || {};
        const voiceResult = await sageVoiceService.generateVoice(voiceContent, {
          characterId: userVoiceSettings.sageVoiceCharacterId!,
          speed: (voiceSettings.voiceSpeed as number) || 1.0,
          volume: (voiceSettings.volume as number) || 1.0,
        });

        if (voiceResult.success) {
          voiceUrl = voiceResult.audioUrl;
        } else {
          console.warn('Voice generation failed:', voiceResult.error);
          // 音声生成失敗時は voiceUrl を undefined のままにして続行
        }
      } catch (error) {
        console.error('Voice generation error:', error);
        // 音声生成エラー時も続行（テキストのみ表示）
      }
    }

    // Sage履歴をデータベースに保存
    await prisma.$transaction(async (tx: any) => {
      // SageInteractionテーブルが存在する場合のみ保存
      try {
        await tx.$executeRaw`
          INSERT INTO "SageInteraction" (id, "groupId", "userId", query, response, context, "actionType", "createdAt")
          VALUES (${generateCUID()}, ${groupId}, ${user.id}, ${query.trim()}, ${JSON.stringify(sageResponse)}, ${JSON.stringify(sageContext)}, ${sageResponse.type}, NOW())
        `;
      } catch {
        // テーブルが存在しない場合はログのみ出力
        console.log('SageInteraction table not found, skipping history save');
      }
    });

    return NextResponse.json({ 
      response: sageResponse,
      voiceUrl,
      voiceContent,
      characterImage,
      characterId: userVoiceSettings?.sageVoiceCharacterId,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Sage chat error:', error);
    
    // Gemini APIのエラーの場合は詳細を返す
    if (error instanceof Error && error.message.includes('Sage API error')) {
      return NextResponse.json(
        { error: 'AI service is currently unavailable. Please try again later.' },
        { status: 503 }
      );
    }

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

function generateCUID(): string {
  return 'c' + Math.random().toString(36).substr(2, 9);
}