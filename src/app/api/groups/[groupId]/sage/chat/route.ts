import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';
import { SageService } from '@/services/sageService';
import type { SageContext } from '@/services/sageService';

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

    // Sage履歴をデータベースに保存
    await prisma.$transaction(async (tx) => {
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