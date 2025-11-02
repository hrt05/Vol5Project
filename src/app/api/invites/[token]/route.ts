import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const invite = await prisma.groupInvite.findUnique({
      where: { token },
      include: {
        group: {
          include: {
            owner: {
              select: { id: true, name: true, email: true }
            },
            _count: {
              select: { members: true }
            }
          }
        }
      }
    });

    if (!invite) {
      return NextResponse.json({ error: 'Invite not found' }, { status: 404 });
    }

    return NextResponse.json({ invite });
  } catch (error) {
    console.error('Invite fetch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const invite = await prisma.groupInvite.findUnique({
      where: { token },
      include: {
        group: true
      }
    });

    if (!invite) {
      return NextResponse.json({ error: 'Invite not found' }, { status: 404 });
    }


    if (invite.expiresAt && invite.expiresAt < new Date()) {
      return NextResponse.json({ error: 'Invite expired' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const existingMember = await prisma.groupMember.findUnique({
      where: {
        groupId_userId: {
          groupId: invite.groupId,
          userId: user.id
        }
      }
    });

    if (existingMember) {
      return NextResponse.json({ error: 'Already a member of this group' }, { status: 400 });
    }

    // プロバイダー情報を取得（クロスプラットフォーム対応）
    const provider = (session as any).provider || 'google';

    await prisma.groupMember.create({
      data: {
        userId: user.id,
        groupId: invite.groupId,
        role: 'MEMBER',
        provider: provider // プロバイダー情報を保存
      }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Invite accept error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}