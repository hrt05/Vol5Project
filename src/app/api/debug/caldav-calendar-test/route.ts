import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';
import { ServerCalDAVService } from '@/services/caldav-server';

const prisma = new PrismaClient();

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }

    console.log('=== CalDAVカレンダーテスト開始 ===');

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
    const finalApplePassword = user.appleCalDavPassword || sessionApplePassword;
    
    console.log('🔍 テスト情報:', {
      userEmail: session.user.email,
      provider: (session as any).provider,
      hasAppleAccount: !!appleAccount,
      finalAppleEmail,
      passwordLength: finalApplePassword?.length
    });

    if (!finalAppleEmail || !finalApplePassword) {
      return NextResponse.json({
        success: false,
        error: 'Apple認証情報が不足',
        details: {
          hasAppleAccount: !!appleAccount,
          finalAppleEmail,
          hasPassword: !!finalApplePassword
        }
      });
    }

    // CalDAVサービスをテスト
    const caldavService = new ServerCalDAVService(finalAppleEmail, finalApplePassword);
    
    console.log('🔧 CalDAV接続テスト実行中...');
    const connectionResult = await caldavService.connect();
    
    if (!connectionResult) {
      return NextResponse.json({
        success: false,
        error: 'CalDAV接続テスト失敗',
        finalCredentials: {
          email: finalAppleEmail,
          hasPassword: !!finalApplePassword,
          passwordLength: finalApplePassword?.length
        }
      });
    }

    console.log('📅 カレンダー一覧取得中...');
    const calendars = await caldavService.getCalendars();
    
    console.log('🗓️ テストイベント作成中...');
    
    // テストイベントを作成
    const testEvent = {
      title: '[テスト] Vol5Project CalDAVテスト',
      description: 'CalDAV接続とイベント作成のテストイベントです',
      startTime: new Date(Date.now() + 60 * 60 * 1000), // 1時間後
      endTime: new Date(Date.now() + 2 * 60 * 60 * 1000), // 2時間後
      isAllDay: false
    };

    let eventCreationResult: string | null = null;
    try {
      if (calendars.length > 0) {
        eventCreationResult = await caldavService.createEvent(calendars[0].url, testEvent);
        console.log('✅ テストイベント作成成功:', eventCreationResult);
      }
    } catch (eventError) {
      console.warn('⚠️ テストイベント作成失敗:', eventError);
    }
    
    return NextResponse.json({
      success: true,
      connectionTest: {
        success: connectionResult,
        message: 'CalDAV接続成功'
      },
      calendars: calendars.map(cal => ({
        displayName: cal.displayName,
        url: cal.url,
        description: cal.description
      })),
      calendarCount: calendars.length,
      testEvent: eventCreationResult ? {
        id: eventCreationResult,
        created: true,
        ...testEvent
      } : {
        created: false,
        reason: 'カレンダーが見つからないか作成に失敗'
      },
      finalCredentials: {
        email: finalAppleEmail,
        hasPassword: !!finalApplePassword,
        passwordLength: finalApplePassword?.length
      }
    });

  } catch (error) {
    console.error('CalDAVカレンダーテストエラー:', error);
    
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

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }

    const { taskTitle, taskDescription, deadlineDate } = await request.json();

    if (!taskTitle || !deadlineDate) {
      return NextResponse.json({
        error: 'taskTitle と deadlineDate が必要です'
      }, { status: 400 });
    }

    // ユーザー情報を取得
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { accounts: true }
    });

    if (!user) {
      return NextResponse.json({ error: 'ユーザーが見つかりません' }, { status: 404 });
    }

    // Apple認証情報を取得
    const sessionAppleEmail = (session as any).appleCalDavEmail;
    const sessionApplePassword = (session as any).appleCalDavPassword;
    const finalAppleEmail = user.appleCalDavEmail || sessionAppleEmail;
    const finalApplePassword = user.appleCalDavPassword || sessionApplePassword;

    if (!finalAppleEmail || !finalApplePassword) {
      return NextResponse.json({
        success: false,
        error: 'Apple認証情報が不足'
      });
    }

    const caldavService = new ServerCalDAVService(finalAppleEmail, finalApplePassword);
    
    // 接続確認
    const connected = await caldavService.connect();
    if (!connected) {
      return NextResponse.json({
        success: false,
        error: 'CalDAV接続失敗'
      });
    }

    const calendars = await caldavService.getCalendars();
    if (calendars.length === 0) {
      return NextResponse.json({
        success: false,
        error: '利用可能なカレンダーがありません'
      });
    }

    // タスクイベントを作成
    const deadlineTime = new Date(deadlineDate);
    const startTime = new Date(deadlineTime.getTime() - 60 * 60 * 1000); // 1時間前

    const taskEvent = {
      title: `[タスク] ${taskTitle}`,
      description: taskDescription || 'Vol5Projectから登録されたタスクです',
      startTime,
      endTime: deadlineTime,
      isAllDay: false
    };

    const eventId = await caldavService.createEvent(calendars[0].url, taskEvent);

    return NextResponse.json({
      success: true,
      message: 'タスクをiCloudカレンダーに登録しました',
      eventId,
      event: taskEvent,
      calendar: {
        displayName: calendars[0].displayName,
        url: calendars[0].url
      }
    });

  } catch (error) {
    console.error('=== タスクカレンダー登録エラー詳細 ===');
    console.error('エラーメッセージ:', error instanceof Error ? error.message : String(error));
    console.error('エラースタック:', error instanceof Error ? error.stack : 'スタック情報なし');
    console.error('エラータイプ:', error instanceof Error ? error.constructor.name : typeof error);
    
    return NextResponse.json({
      success: false,
      error: 'タスクカレンダー登録エラー',
      details: {
        message: error instanceof Error ? error.message : String(error),
        type: error instanceof Error ? error.constructor.name : typeof error,
        stack: error instanceof Error ? error.stack : undefined
      }
    }, { status: 500 });
  }
}