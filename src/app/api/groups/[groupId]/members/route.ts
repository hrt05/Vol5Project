import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// グループメンバー一覧取得
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ groupId: string }> }
) {
  try {
    const { groupId } = await params;
    
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Check if user is member of the group
    const groupMember = await prisma.groupMember.findUnique({
      where: {
        groupId_userId: {
          groupId: groupId,
          userId: user.id
        }
      }
    });

    if (!groupMember) {
      return NextResponse.json({ error: 'Not a member of this group' }, { status: 403 });
    }

    const members = await prisma.groupMember.findMany({
      where: { groupId },
      include: {
        user: {
          select: { id: true, name: true, email: true, image: true }
        }
      },
      orderBy: { joinedAt: 'asc' }
    });

    return NextResponse.json({ members });
  } catch (error) {
    console.error('Group members fetch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// グループにメンバーを招待
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ groupId: string }> }
) {
  try {
    const { groupId } = await params;
    const { memberEmails, role = 'member' } = await request.json();
    
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Check if user is admin or owner of the group
    const groupMember = await prisma.groupMember.findUnique({
      where: {
        groupId_userId: {
          groupId: groupId,
          userId: user.id
        }
      },
      include: { group: true }
    });

    if (!groupMember || (groupMember.role !== 'admin' && groupMember.group.ownerId !== user.id)) {
      return NextResponse.json({ error: 'Permission denied. Only admins can add members.' }, { status: 403 });
    }

    if (!Array.isArray(memberEmails) || memberEmails.length === 0) {
      return NextResponse.json({ error: 'Member emails are required' }, { status: 400 });
    }

    const results = [];
    console.log('招待するメールアドレス:', memberEmails);
    
    for (const email of memberEmails) {
      if (!email.trim()) {
        console.log('空のメールアドレスをスキップ:', email);
        continue;
      }
      console.log('処理中のメールアドレス:', email.trim());

      try {
        // Check if already a member
        const existingUser = await prisma.user.findUnique({
          where: { email: email.trim() }
        });

        if (existingUser) {
          console.log('既存ユーザーが見つかりました:', existingUser.email);
          const existingMember = await prisma.groupMember.findUnique({
            where: {
              groupId_userId: {
                groupId: groupId,
                userId: existingUser.id
              }
            }
          });

          if (existingMember) {
            console.log('既にグループメンバーです:', email);
            results.push({ email, status: 'already_member' });
            continue;
          }
        } else {
          console.log('新規ユーザーです:', email.trim());
        }

        // Check if already invited and delete existing invite
        const existingInvite = await prisma.groupInvite.findUnique({
          where: {
            groupId_email: {
              groupId: groupId,
              email: email.trim()
            }
          }
        });

        if (existingInvite) {
          console.log('既存の招待を削除して新規招待を作成します:', email);
          await prisma.groupInvite.delete({
            where: {
              id: existingInvite.id
            }
          });
        }

        // Create invite
        console.log('新規招待を作成します:', email.trim());
        const invite = await prisma.groupInvite.create({
          data: {
            groupId,
            email: email.trim(),
            token: crypto.randomUUID(),
            role,
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7日後
          }
        });

        console.log('招待が作成されました:', invite.token);
        results.push({ email, status: 'invited', token: invite.token });
      } catch (error) {
        console.error(`Error inviting ${email}:`, error);
        results.push({ email, status: 'error' });
      }
    }

    return NextResponse.json({ results }, { status: 201 });
  } catch (error) {
    console.error('Group member invitation error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}