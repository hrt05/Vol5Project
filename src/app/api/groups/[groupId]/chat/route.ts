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

    // グループチャットを取得（存在しない場合は作成）
    let groupChat = await prisma.groupChat.findUnique({
      where: { groupId: groupId },
      include: {
        messages: {
          take: 50, // 最新50件を取得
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
        },
        group: {
          select: {
            id: true,
            name: true,
            description: true
          }
        }
      }
    });

    if (!groupChat) {
      try {
        // チャットが存在しない場合は作成（競合エラーを処理）
        groupChat = await prisma.groupChat.create({
          data: {
            groupId: groupId
          },
          include: {
            messages: {
              take: 50,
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
            },
            group: {
              select: {
                id: true,
                name: true,
                description: true
              }
            }
          }
        });
      } catch (error: unknown) {
        // 競合エラーの場合は既存のチャットを再取得
        if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') {
          groupChat = await prisma.groupChat.findUnique({
            where: { groupId: groupId },
            include: {
              messages: {
                take: 50,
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
              },
              group: {
                select: {
                  id: true,
                  name: true,
                  description: true
                }
              }
            }
          });
        } else {
          throw error;
        }
      }
    }

    // メッセージを新しい順に並び替え（表示用）
    const sortedMessages = groupChat?.messages?.reverse() || [];

    return NextResponse.json({
      chat: {
        ...groupChat,
        messages: sortedMessages
      }
    });

  } catch (error) {
    console.error('Group chat fetch error:', error);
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

    // グループチャットを作成（まだ存在しない場合）
    const groupChat = await prisma.groupChat.upsert({
      where: { groupId: groupId },
      update: {},
      create: { groupId: groupId },
      include: {
        group: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });

    return NextResponse.json({ chat: groupChat });

  } catch (error) {
    console.error('Group chat creation error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}