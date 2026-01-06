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
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resolvedParams = await params;

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: {
        groupMembers: {
          where: { groupId: resolvedParams.groupId }
        }
      }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Check if user is member of the group
    if (user.groupMembers.length === 0) {
      return NextResponse.json({ error: 'Not a member of this group' }, { status: 403 });
    }

    // Get query parameters
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = (page - 1) * limit;

    // Fetch group emails
    const emails = await prisma.groupEmail.findMany({
      where: {
        groupId: resolvedParams.groupId
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      },
      orderBy: {
        receivedAt: 'desc'
      },
      skip: offset,
      take: limit
    });

    // ユーザー情報が存在しない場合のデフォルト値を設定
    const safeEmails = emails.map((email: any) => ({
      ...email,
      user: email.user || {
        id: email.userId,
        name: 'Unknown User',
        email: null
      }
    }));

    console.log(`Found ${safeEmails.length} emails for group ${resolvedParams.groupId}`);

    // Get total count for pagination
    const total = await prisma.groupEmail.count({
      where: {
        groupId: resolvedParams.groupId
      }
    });

    return NextResponse.json({
      emails: safeEmails,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get group emails error:', error);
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