import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ groupId: string; messageId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { groupId, messageId } = await context.params;
    const body = await request.json();
    const { emoji } = body;

    // バリデーション
    if (!emoji || emoji.trim().length === 0) {
      return NextResponse.json({ error: 'Emoji is required' }, { status: 400 });
    }

    // 絵文字の形式チェック（簡単な検証）
    const emojiRegex = /^[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]$/u;
    if (!emojiRegex.test(emoji) && !['👍', '❤️', '😄', '😢', '😮', '😡'].includes(emoji)) {
      return NextResponse.json({ error: 'Invalid emoji format' }, { status: 400 });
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

    // メッセージが存在するかチェック
    const message = await prisma.groupChatMessage.findFirst({
      where: {
        id: messageId,
        chat: {
          groupId: groupId
        }
      }
    });

    if (!message) {
      return NextResponse.json({ error: 'Message not found' }, { status: 404 });
    }

    // リアクションを追加または削除（トグル動作）
    const existingReaction = await prisma.messageReaction.findUnique({
      where: {
        messageId_userId_emoji: {
          messageId: messageId,
          userId: user.id,
          emoji: emoji
        }
      }
    });

    let reaction;
    let action: 'added' | 'removed';

    if (existingReaction) {
      // 既存のリアクションを削除
      await prisma.messageReaction.delete({
        where: { id: existingReaction.id }
      });
      action = 'removed';
      reaction = null;
    } else {
      // 新しいリアクションを追加
      reaction = await prisma.messageReaction.create({
        data: {
          messageId: messageId,
          userId: user.id,
          emoji: emoji
        },
        include: {
          user: {
            select: {
              id: true,
              name: true
            }
          }
        }
      });
      action = 'added';
    }

    return NextResponse.json({ 
      reaction,
      action,
      emoji
    });

  } catch (error) {
    console.error('Reaction operation error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ groupId: string; messageId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { groupId, messageId } = await context.params;
    const url = new URL(request.url);
    const emoji = url.searchParams.get('emoji');

    if (!emoji) {
      return NextResponse.json({ error: 'Emoji parameter is required' }, { status: 400 });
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

    // リアクションを削除
    const deletedReaction = await prisma.messageReaction.deleteMany({
      where: {
        messageId: messageId,
        userId: user.id,
        emoji: emoji
      }
    });

    if (deletedReaction.count === 0) {
      return NextResponse.json({ error: 'Reaction not found' }, { status: 404 });
    }

    return NextResponse.json({ message: 'Reaction removed successfully' });

  } catch (error) {
    console.error('Reaction deletion error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}