import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

/**
 * ダッシュボード用メールAPI
 * UserEmailテーブルからキャッシュされたメールを取得（プロバイダー非依存）
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // ユーザー取得
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user) {
      // ★ 404ではなく200で空データを返す（修正）
      return NextResponse.json({
        emails: [],
        count: 0,
        message: 'User not found. Please try logging in again.'
      }, { status: 200 });
    }

    // ★ UserEmailテーブルから最新10件を取得（プロバイダー非依存）
    const userEmails = await prisma.userEmail.findMany({
      where: {
        userId: user.id,
        isDeleted: false
      },
      orderBy: {
        receivedAt: 'desc'
      },
      take: 10
    });

    // レスポンス形式に変換
    const emails = userEmails.map(email => ({
      id: email.gmailMessageId || email.icloudMessageId || email.id,
      subject: email.subject,
      fromName: email.fromName || 'Unknown',
      fromEmail: email.fromEmail,
      snippet: email.snippet,
      receivedAt: email.receivedAt.toISOString(),
      priority: email.priority,
      provider: email.provider // ★ プロバイダー情報も返す
    }));

    return NextResponse.json({
      emails,
      count: emails.length
    });

  } catch (error) {
    console.error('Dashboard emails fetch error:', error);

    return NextResponse.json({
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error',
      emails: [],
      count: 0
    }, { status: 500 });
  }
}