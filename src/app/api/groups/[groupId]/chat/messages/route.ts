import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ groupId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { groupId } = await context.params;
    const url = new URL(request.url);
    const limit = parseInt(url.searchParams.get('limit') || '50');
    const cursor = url.searchParams.get('cursor'); // カーソルベースページネーション用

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

    // グループチャットを取得
    const groupChat = await prisma.groupChat.findUnique({
      where: { groupId: groupId }
    });

    if (!groupChat) {
      return NextResponse.json({ messages: [], hasMore: false });
    }

    // メッセージを取得（カーソルベース）
    const whereClause: { chatId: string; id?: { lt: string } } = {
      chatId: groupChat.id
    };

    if (cursor) {
      whereClause.id = {
        lt: cursor // cursorより古いメッセージを取得
      };
    }

    const messages = await prisma.groupChatMessage.findMany({
      where: whereClause,
      take: limit + 1, // hasMoreを判定するために1件多く取得
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            image: true
          }
        },
        reactions: {
          include: {
            user: {
              select: {
                id: true,
                name: true
              }
            }
          }
        }
      }
    });

    const hasMore = messages.length > limit;
    const resultMessages = hasMore ? messages.slice(0, -1) : messages;

    return NextResponse.json({
      messages: resultMessages.reverse(), // 新しい順に並び替え
      hasMore,
      nextCursor: resultMessages.length > 0 ? resultMessages[0].id : null
    });

  } catch (error) {
    console.error('Messages fetch error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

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
    const { content, messageType = 'text', metadata, voiceUrl, voiceContent } = body;

    // バリデーション
    if (!content || content.trim().length === 0) {
      return NextResponse.json({ error: 'Message content is required' }, { status: 400 });
    }

    if (content.length > 2000) {
      return NextResponse.json({ error: 'Message content too long' }, { status: 400 });
    }

    // Sageからのメッセージかチェック
    const isSageMessage = metadata?.isSageResponse === true;
    let messageUserId: string;

    if (isSageMessage) {
      // キャラクター画像をメタデータから取得
      const characterImage = metadata?.characterImage || null;
      
      // Sage AIユーザーを取得または作成（キャラクター画像で更新）
      const sageUser = await prisma.user.upsert({
        where: { email: 'sage@system.local' },
        update: {
          image: characterImage
        },
        create: {
          email: 'sage@system.local',
          name: '🧙‍♂️ 賢者 (Sage)',
          image: characterImage
        }
      });
      messageUserId = sageUser.id;
    } else {
      // 通常のユーザーメッセージ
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

      messageUserId = user.id;
    }

    // グループチャットを取得または作成
    const groupChat = await prisma.groupChat.upsert({
      where: { groupId: groupId },
      update: { updatedAt: new Date() },
      create: { groupId: groupId }
    });

    // メッセージを作成
    const message = await prisma.groupChatMessage.create({
      data: {
        chatId: groupChat.id,
        userId: messageUserId,
        content: content.trim(),
        messageType,
        metadata,
        voiceUrl,
        voiceContent
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            image: true
          }
        },
        reactions: {
          include: {
            user: {
              select: {
                id: true,
                name: true
              }
            }
          }
        }
      }
    });

    return NextResponse.json({ message });

  } catch (error) {
    console.error('Message creation error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}