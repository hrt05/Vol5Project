import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function PUT(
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
    const { content } = body;

    // バリデーション
    if (!content || content.trim().length === 0) {
      return NextResponse.json({ error: 'Message content is required' }, { status: 400 });
    }

    if (content.length > 2000) {
      return NextResponse.json({ error: 'Message content too long' }, { status: 400 });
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

    // メッセージが存在し、ユーザーが作成者かチェック
    const existingMessage = await prisma.groupChatMessage.findFirst({
      where: {
        id: messageId,
        userId: user.id,
        chat: {
          groupId: groupId
        }
      }
    });

    if (!existingMessage) {
      return NextResponse.json({ error: 'Message not found or access denied' }, { status: 404 });
    }

    // メッセージが作成から5分以内かチェック（編集制限）
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    if (existingMessage.createdAt < fiveMinutesAgo) {
      return NextResponse.json({ error: 'Message edit time limit exceeded' }, { status: 400 });
    }

    // メッセージを更新
    const updatedMessage = await prisma.groupChatMessage.update({
      where: { id: messageId },
      data: {
        content: content.trim(),
        isEdited: true,
        editedAt: new Date()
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

    return NextResponse.json({ message: updatedMessage });

  } catch (error) {
    console.error('Message update error:', error);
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

    // メッセージが存在し、ユーザーが作成者またはグループ管理者かチェック
    const existingMessage = await prisma.groupChatMessage.findFirst({
      where: {
        id: messageId,
        chat: {
          groupId: groupId
        }
      }
    });

    if (!existingMessage) {
      return NextResponse.json({ error: 'Message not found' }, { status: 404 });
    }

    // 削除権限チェック：メッセージ作成者またはグループ管理者/オーナー
    const canDelete = existingMessage.userId === user.id || 
                     groupMember.role === 'admin' || 
                     groupMember.role === 'owner';

    if (!canDelete) {
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    // メッセージを削除（リアクションも自動で削除される）
    await prisma.groupChatMessage.delete({
      where: { id: messageId }
    });

    return NextResponse.json({ message: 'Message deleted successfully' });

  } catch (error) {
    console.error('Message deletion error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}