import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// グループの招待一覧取得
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
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    const invites = await prisma.groupInvite.findMany({
      where: { groupId },
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json({ invites });
  } catch (error) {
    console.error('Group invites fetch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// 招待を削除
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ groupId: string }> }
) {
  try {
    const { groupId } = await params;
    const { inviteId } = await request.json();
    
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
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    await prisma.groupInvite.delete({
      where: { id: inviteId }
    });

    return NextResponse.json({ message: 'Invite deleted successfully' });
  } catch (error) {
    console.error('Group invite deletion error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}