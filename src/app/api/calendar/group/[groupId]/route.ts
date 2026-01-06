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

    const { searchParams } = new URL(request.url);
    const startTime = searchParams.get('startTime');
    const endTime = searchParams.get('endTime');

    const whereClause: { groupId: string; AND?: Array<{ startTime?: { gte: Date }; endTime?: { lte: Date } }> } = {
      groupId: groupId
    };

    if (startTime && endTime) {
      whereClause.AND = [
        { startTime: { gte: new Date(startTime) } },
        { endTime: { lte: new Date(endTime) } }
      ];
    }

    const events = await prisma.groupEvent.findMany({
      where: whereClause,
      include: {
        user: {
          select: { id: true, name: true, email: true, image: true }
        }
      },
      orderBy: { startTime: 'asc' }
    });

    console.log(`Found ${events.length} events for group ${groupId}:`, events.map((e: any) => ({
      id: e.id,
      title: e.title,
      startTime: e.startTime,
      userName: e.user?.name || 'Unknown User',
      userId: e.userId,
      hasUser: !!e.user
    })));

    // Filter events based on visibility and user permissions
    const filteredEvents = events.map((event: any) => {
      // ユーザー情報が存在しない場合のデフォルト値
      const eventUser = event.user || {
        id: event.userId,
        name: 'Unknown User',
        email: null,
        image: null
      };

      if (event.visibility === 'private' && event.userId !== user.id) {
        return {
          ...event,
          user: eventUser,
          title: 'Private Event',
          description: null,
          location: null
        };
      } else if (event.visibility === 'title_only' && event.userId !== user.id) {
        return {
          ...event,
          user: eventUser,
          description: null,
          location: null
        };
      }
      return {
        ...event,
        user: eventUser
      };
    });

    return NextResponse.json({ events: filteredEvents });
  } catch (error) {
    console.error('Group calendar fetch error:', error);
    console.error('Error details:', {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined
    });
    return NextResponse.json({
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}