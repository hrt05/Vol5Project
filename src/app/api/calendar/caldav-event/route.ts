// src/app/api/calendar/caldav-event/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { ServerCalDAVService } from '@/services/caldav-server';

export async function POST(request: NextRequest) {
  try {
    console.log('=== CalDAV Event API - 開始 ===');
    
    // セッション確認
    const session = await getServerSession(authOptions);
    if (!session) {
      console.log('CalDAV Event API: 認証されていません');
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    console.log('CalDAV Event API: セッション確認完了', {
      provider: (session as any).provider,
      hasAppleEmail: !!(session as any).appleCalDavEmail,
      hasApplePassword: !!(session as any).appleCalDavPassword,
      sessionKeys: Object.keys(session),
      sessionUser: session.user,
      sessionExpires: session.expires
    });

    // Apple認証情報確認（統一された取得方法）
    const { PrismaClient } = await import('@prisma/client');
    const prisma = new PrismaClient();
    
    let appleEmail: string | undefined;
    let applePassword: string | undefined;
    
    try {
      // セッションから取得を試行
      const sessionAppleEmail = (session as any).appleCalDavEmail;
      const sessionApplePassword = (session as any).appleCalDavPassword;
      
      // データベースからユーザー情報を取得
      const userData = await prisma.user.findUnique({
        where: { email: session.user?.email! },
        include: { accounts: true }
      });
      
      // フォールバック処理で最終的な認証情報を決定
      appleEmail = userData?.appleCalDavEmail || sessionAppleEmail || session.user?.email;
      applePassword = userData?.appleCalDavPassword || sessionApplePassword;
      
      console.log('CalDAV Event API: 認証情報統合結果', {
        hasUserData: !!userData,
        sessionProvider: (session as any).provider,
        hasSessionAppleEmail: !!sessionAppleEmail,
        hasSessionApplePassword: !!sessionApplePassword,
        hasDBAppleEmail: !!userData?.appleCalDavEmail,
        hasDBApplePassword: !!userData?.appleCalDavPassword,
        finalHasEmail: !!appleEmail,
        finalHasPassword: !!applePassword
      });
      
    } catch (dbError) {
      console.error('CalDAV Event API: データベース取得エラー', dbError);
    } finally {
      await prisma.$disconnect();
    }
    
    if (!appleEmail || !applePassword) {
      console.log('CalDAV Event API: Apple認証情報が不足', {
        hasEmail: !!appleEmail,
        hasPassword: !!applePassword,
        provider: (session as any).provider,
        userEmail: session.user?.email
      });
      return NextResponse.json({ 
        error: 'Apple CalDAV credentials not found in session',
        details: 'Please re-authenticate with Apple CalDAV'
      }, { status: 400 });
    }

    // リクエストボディ解析
    const body = await request.json();
    console.log('CalDAV Event API: リクエスト受信', {
      title: body.title,
      startTime: body.startTime,
      endTime: body.endTime,
      isAllDay: body.isAllDay
    });

    const { title, description, startTime, endTime, isAllDay } = body;

    if (!title || !startTime || !endTime) {
      console.log('CalDAV Event API: 必須フィールドが不足');
      return NextResponse.json({ 
        error: 'Missing required fields: title, startTime, endTime' 
      }, { status: 400 });
    }

    // CalDAVサービス初期化
    console.log('CalDAV Event API: CalDAVサービス初期化', {
      email: appleEmail,
      hasPassword: !!applePassword
    });
    const caldavService = new ServerCalDAVService(appleEmail, applePassword);

    // CalDAV接続
    console.log('CalDAV Event API: CalDAV接続試行');
    const connectionResult = await caldavService.connect();
    
    if (!connectionResult) {
      console.error('CalDAV Event API: CalDAV接続失敗');
      return NextResponse.json({ 
        error: 'Failed to connect to iCloud CalDAV',
        details: 'Please check your Apple ID and App-specific password'
      }, { status: 500 });
    }

    console.log('CalDAV Event API: CalDAV接続成功');

    // カレンダー一覧取得
    console.log('CalDAV Event API: カレンダー一覧取得');
    const calendars = await caldavService.getCalendars();
    const primaryCalendar = calendars[0];

    if (!primaryCalendar) {
      console.error('CalDAV Event API: 利用可能なカレンダーなし');
      return NextResponse.json({ 
        error: 'No calendars available' 
      }, { status: 500 });
    }

    console.log('CalDAV Event API: プライマリカレンダー確認', {
      displayName: primaryCalendar.displayName,
      url: primaryCalendar.url
    });

    // イベント作成
    console.log('CalDAV Event API: イベント作成開始');
    const event = {
      title,
      description: description || '',
      startTime: new Date(startTime),
      endTime: new Date(endTime),
      isAllDay: isAllDay || false
    };

    const eventId = await caldavService.createEvent(primaryCalendar.url, event);
    console.log('CalDAV Event API: イベント作成成功', { eventId });

    return NextResponse.json({ 
      success: true, 
      eventId,
      calendarName: primaryCalendar.displayName 
    });

  } catch (error) {
    console.error('=== CalDAV Event API エラー ===', {
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      type: error instanceof Error ? error.constructor.name : typeof error
    });

    return NextResponse.json({ 
      error: 'Failed to create calendar event',
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}