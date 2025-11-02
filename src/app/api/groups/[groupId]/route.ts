import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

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

    const group = await prisma.group.findFirst({
      where: {
        id: groupId,
        OR: [
          { ownerId: user.id },
          { members: { some: { userId: user.id } } }
        ]
      },
      include: {
        owner: {
          select: { id: true, name: true, email: true }
        },
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true }
            }
          },
          select: {
            id: true,
            role: true,
            provider: true,
            user: {
              select: { id: true, name: true, email: true }
            }
          }
        },
        events: {
          include: {
            user: {
              select: { id: true, name: true, email: true }
            }
          },
          orderBy: { startTime: 'asc' }
        }
      }
    });

    if (!group) {
      return NextResponse.json({ error: 'Group not found' }, { status: 404 });
    }

    return NextResponse.json({ group });
  } catch (error) {
    console.error('Group fetch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(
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

    const { name, description } = await request.json();

    const group = await prisma.group.findFirst({
      where: {
        id: groupId,
        ownerId: user.id // Only owner can edit
      }
    });

    if (!group) {
      return NextResponse.json({ error: 'Group not found or no permission' }, { status: 404 });
    }

    const updatedGroup = await prisma.group.update({
      where: { id: groupId },
      data: { name, description },
      include: {
        owner: {
          select: { id: true, name: true, email: true }
        },
        members: {
          select: {
            id: true,
            role: true,
            provider: true,
            user: {
              select: { id: true, name: true, email: true }
            }
          }
        }
      }
    });

    return NextResponse.json({ group: updatedGroup });
  } catch (error) {
    console.error('Group update error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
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

    const group = await prisma.group.findFirst({
      where: {
        id: groupId,
        ownerId: user.id // Only owner can delete
      }
    });

    if (!group) {
      return NextResponse.json({ error: 'Group not found or no permission' }, { status: 404 });
    }

    await prisma.group.delete({
      where: { id: groupId }
    });

    return NextResponse.json({ message: 'Group deleted successfully' });
  } catch (error) {
    console.error('Group deletion error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}