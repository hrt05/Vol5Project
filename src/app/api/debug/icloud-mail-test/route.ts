import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';
import { ICloudMailService } from '@/services/icloud-mail';
import { getCalDavPassword } from '@/lib/caldavHelper';

const prisma = new PrismaClient();

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }

    console.log('=== iCloudメールテスト開始 ===');

    // ユーザー情報を取得
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { accounts: true }
    });

    if (!user) {
      return NextResponse.json({ error: 'ユーザーが見つかりません' }, { status: 404 });
    }

    const appleAccount = user.accounts?.find(acc => acc.provider === 'apple-caldav');
    
    // セッションからApple認証情報も取得を試行
    const sessionAppleEmail = (session as any).appleCalDavEmail;
    const sessionApplePassword = (session as any).appleCalDavPassword;
    
    // 最終的な認証情報を決定
    const finalAppleEmail = user.appleCalDavEmail || sessionAppleEmail;
    const finalApplePassword = getCalDavPassword(user) || sessionApplePassword;

    console.log('🔍 テスト情報:', {
      userEmail: session.user.email,
      provider: (session as any).provider,
      hasAppleAccount: !!appleAccount,
      hasUserAppleEmail: !!user.appleCalDavEmail,
      hasUserApplePassword: !!getCalDavPassword(user),
      hasSessionAppleEmail: !!sessionAppleEmail,
      hasSessionApplePassword: !!sessionApplePassword,
      finalAppleEmail,
      passwordLength: finalApplePassword?.length
    });

    if (!finalAppleEmail || !finalApplePassword) {
      return NextResponse.json({
        success: false,
        error: 'Apple認証情報が不足',
        details: {
          hasAppleAccount: !!appleAccount,
          hasUserAppleEmail: !!user.appleCalDavEmail,
          hasUserApplePassword: !!getCalDavPassword(user),
          hasSessionAppleEmail: !!sessionAppleEmail,
          hasSessionApplePassword: !!sessionApplePassword,
          finalAppleEmail,
          hasPassword: !!finalApplePassword
        }
      });
    }

    // iCloudメールサービスをテスト
    const icloudService = new ICloudMailService(finalAppleEmail, finalApplePassword);
    
    console.log('🔧 接続テスト実行中...');
    const connectionTest = await icloudService.testConnection();
    
    if (!connectionTest.success) {
      return NextResponse.json({
        success: false,
        error: '接続テスト失敗',
        connectionResult: connectionTest
      });
    }

    console.log('📧 メール取得テスト実行中...');
    const emails = await icloudService.getRecentEmails(3);
    
    return NextResponse.json({
      success: true,
      connectionTest,
      emails: emails.map(email => ({
        id: email.id,
        subject: email.subject,
        from: email.from,
        date: email.date.toISOString(),
        snippet: email.snippet.substring(0, 100)
      })),
      emailCount: emails.length,
      finalCredentials: {
        email: finalAppleEmail,
        hasPassword: !!finalApplePassword,
        passwordLength: finalApplePassword?.length
      }
    });

  } catch (error) {
    console.error('iCloudメールテストエラー:', error);
    
    return NextResponse.json({
      success: false,
      error: 'テスト実行エラー',
      details: {
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined
      }
    }, { status: 500 });
  }
}