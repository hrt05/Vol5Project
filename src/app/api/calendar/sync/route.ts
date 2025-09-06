import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// ダッシュボード用：カレンダー統計を取得
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: {
        groupEvents: {
          where: {
            startTime: {
              gte: new Date()
            }
          },
          take: 10,
          orderBy: { startTime: 'asc' }
        }
      }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({
      events: user.groupEvents,
      count: user.groupEvents.length
    });
  } catch (error) {
    console.error('Calendar fetch error:', error);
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
      include: {
        groupMembers: {
          include: { group: true }
        }
      }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const { events, groupId } = await request.json();

    if (!events || !Array.isArray(events) || !groupId) {
      return NextResponse.json({ error: 'Invalid request data' }, { status: 400 });
    }

    // Check if user is member of the group
    const groupMember = user.groupMembers.find(member => member.groupId === groupId);
    if (!groupMember) {
      return NextResponse.json({ error: 'Not a member of this group' }, { status: 403 });
    }

    // Process and save events
    const syncResults = [];
    for (const event of events) {
      try {
        const eventData = {
          googleEventId: event.id,
          groupId,
          userId: user.id,
          title: event.summary || 'No Title',
          description: event.description || null,
          startTime: new Date(event.start.dateTime || event.start.date),
          endTime: new Date(event.end.dateTime || event.end.date),
          location: event.location || null,
          isAllDay: !event.start.dateTime,
          visibility: event.visibility || 'public',
          color: event.colorId || null
        };

        const savedEvent = await prisma.groupEvent.upsert({
          where: {
            googleEventId_userId_groupId: {
              googleEventId: event.id,
              userId: user.id,
              groupId
            }
          },
          update: eventData,
          create: eventData
        });

        syncResults.push({ status: 'success', eventId: event.id, id: savedEvent.id });
      } catch (eventError) {
        console.error(`Error syncing event ${event.id}:`, eventError);
        syncResults.push({ status: 'error', eventId: event.id, error: 'Failed to sync' });
      }
    }

    return NextResponse.json({ 
      message: 'Calendar sync completed',
      results: syncResults,
      totalEvents: events.length,
      successCount: syncResults.filter(r => r.status === 'success').length
    });
  } catch (error) {
    console.error('Calendar sync error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}