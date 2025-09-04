import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// ダッシュボード用：メール統計を取得
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: {
        groupEmails: {
          take: 50,
          orderBy: { receivedAt: 'desc' }
        }
      }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({
      emails: user.groupEmails,
      count: user.groupEmails.length
    });
  } catch (error) {
    console.error('Mail fetch error:', error);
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

    const { emails, groupId } = await request.json();

    if (!emails || !Array.isArray(emails) || !groupId) {
      return NextResponse.json({ error: 'Invalid request data' }, { status: 400 });
    }

    // Check if user is member of the group
    const groupMember = user.groupMembers.find(member => member.groupId === groupId);
    if (!groupMember) {
      return NextResponse.json({ error: 'Not a member of this group' }, { status: 403 });
    }

    // Process and save emails
    const syncResults = [];
    for (const email of emails) {
      try {
        const emailData = {
          gmailId: email.id,
          groupId,
          userId: user.id,
          subject: email.subject || 'No Subject',
          fromEmail: email.from || '',
          fromName: email.fromName || null,
          snippet: email.snippet || '',
          receivedAt: new Date(email.date || new Date()),
          visibility: 'public'
        };

        const savedEmail = await prisma.groupEmail.upsert({
          where: {
            gmailId_userId_groupId: {
              gmailId: email.id,
              userId: user.id,
              groupId
            }
          },
          update: emailData,
          create: emailData
        });

        syncResults.push({ status: 'success', emailId: email.id, id: savedEmail.id });
      } catch (emailError) {
        console.error(`Error syncing email ${email.id}:`, emailError);
        syncResults.push({ status: 'error', emailId: email.id, error: 'Failed to sync' });
      }
    }

    return NextResponse.json({ 
      message: 'Mail sync completed',
      results: syncResults,
      totalEmails: emails.length,
      successCount: syncResults.filter(r => r.status === 'success').length
    });
  } catch (error) {
    console.error('Mail sync error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}