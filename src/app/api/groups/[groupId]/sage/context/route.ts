import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';
import type { SageContext } from '@/services/sageService';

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

    // グループ情報を取得
    const group = await prisma.group.findUnique({
      where: { id: groupId },
      select: {
        id: true,
        name: true,
        description: true
      }
    });

    if (!group) {
      return NextResponse.json({ error: 'Group not found' }, { status: 404 });
    }

    // 並列でデータを取得
    const [chatHistory, groupEvents, groupEmails, groupMembers] = await Promise.all([
      // チャット履歴 (直近50件)
      prisma.groupChatMessage.findMany({
        where: {
          chat: {
            groupId: groupId
          }
        },
        take: 50,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          content: true,
          messageType: true,
          createdAt: true,
          user: {
            select: {
              id: true,
              name: true
            }
          }
        }
      }),

      // グループイベント (過去1週間〜未来2週間)
      prisma.groupEvent.findMany({
        where: {
          groupId: groupId,
          startTime: {
            gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 1週間前
            lte: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000) // 2週間後
          }
        },
        orderBy: { startTime: 'asc' },
        select: {
          id: true,
          title: true,
          description: true,
          startTime: true,
          endTime: true,
          location: true,
          isAllDay: true,
          user: {
            select: {
              name: true
            }
          }
        }
      }),

      // グループメール (直近20件)
      prisma.groupEmail.findMany({
        where: {
          groupId: groupId
        },
        take: 20,
        orderBy: { receivedAt: 'desc' },
        select: {
          id: true,
          subject: true,
          fromEmail: true,
          fromName: true,
          snippet: true,
          receivedAt: true,
          user: {
            select: {
              name: true
            }
          }
        }
      }),

      // グループメンバー
      prisma.groupMember.findMany({
        where: {
          groupId: groupId
        },
        select: {
          user: {
            select: {
              id: true,
              name: true,
              email: true
            }
          },
          role: true
        }
      })
    ]);

    // SageContextの形式に変換
    const sageContext: SageContext = {
      chatHistory: chatHistory.reverse().map((msg: any) => ({
        id: msg.id,
        content: msg.content,
        messageType: msg.messageType,
        createdAt: msg.createdAt.toISOString(),
        user: {
          id: msg.user.id,
          name: msg.user.name || 'Unknown User'
        }
      })),
      groupEvents: groupEvents.map((event: any) => ({
        id: event.id,
        title: event.title,
        description: event.description || undefined,
        startTime: event.startTime.toISOString(),
        endTime: event.endTime.toISOString(),
        location: event.location || undefined,
        isAllDay: event.isAllDay,
        user: {
          name: event.user.name || 'Unknown User'
        }
      })),
      groupEmails: groupEmails.map((email: any) => ({
        id: email.id,
        subject: email.subject,
        fromEmail: email.fromEmail,
        fromName: email.fromName || undefined,
        snippet: email.snippet,
        receivedAt: email.receivedAt.toISOString(),
        user: {
          name: email.user.name || 'Unknown User'
        }
      })),
      groupMembers: groupMembers.map((member: any) => ({
        id: member.user.id,
        name: member.user.name || 'Unknown User',
        email: member.user.email || '',
        role: member.role
      })),
      groupInfo: {
        id: group.id,
        name: group.name,
        description: group.description || undefined
      }
    };

    return NextResponse.json({ context: sageContext });

  } catch (error) {
    console.error('Sage context fetch error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}