import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET() {
  try {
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

    const groups = await prisma.group.findMany({
      where: {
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
          }
        },
        _count: {
          select: { events: true }
        }
      }
    });

    return NextResponse.json({ groups });
  } catch (error) {
    console.error('Groups fetch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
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

    const { name, description, memberEmails } = await request.json();

    if (!name || !Array.isArray(memberEmails)) {
      return NextResponse.json({ error: 'Invalid request data' }, { status: 400 });
    }

    const group = await prisma.group.create({
      data: {
        name,
        description,
        ownerId: user.id,
        members: {
          create: {
            userId: user.id,
            role: 'admin'
          }
        }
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
          }
        }
      }
    });

    // メンバー招待の作成
    const inviteResults = [];
    if (memberEmails.length > 0) {
      for (const email of memberEmails) {
        if (!email.trim()) continue;
        
        try {
          const invite = await prisma.groupInvite.create({
            data: {
              groupId: group.id,
              email: email.trim(),
              token: crypto.randomUUID(),
              expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7日後
            }
          });
          
          inviteResults.push({
            email: email.trim(),
            token: invite.token,
            status: 'invited'
          });
        } catch {
          inviteResults.push({
            email: email.trim(),
            status: 'error'
          });
        }
      }
    }

    return NextResponse.json({ group, invites: inviteResults }, { status: 201 });
  } catch (error) {
    console.error('Group creation error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}