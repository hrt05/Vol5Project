import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { PrismaClient } from "@prisma/client";
import { UnifiedCalendarService, GoogleCalendarProvider, AppleCalendarProvider } from "@/services/calendar";

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: "認証が必要です" }, { status: 401 });
    }

    // ユーザー情報とプロバイダー情報を取得
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { accounts: true }
    });

    if (!user) {
      return NextResponse.json({ error: "ユーザーが見つかりません" }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const start = searchParams.get('start');
    const end = searchParams.get('end');

    const startDate = start ? new Date(start) : undefined;
    const endDate = end ? new Date(end) : undefined;

    const unifiedService = new UnifiedCalendarService();

    // プロバイダーに応じてサービスを追加
    console.log('=== Calendar Events API デバッグ ===');
    console.log('User Email:', session.user.email);
    console.log('User accounts:', user.accounts?.map(acc => ({ provider: acc.provider, id: acc.id })));
    console.log('User Apple data:', { hasEmail: !!user.appleCalDavEmail, hasPassword: !!user.appleCalDavPassword });
    console.log('Session accessToken:', !!session.accessToken);
    console.log('Session provider:', (session as any)?.provider);
    console.log('Session Apple credentials:', { 
      hasAppleEmail: !!(session as any).appleCalDavEmail, 
      hasApplePassword: !!(session as any).appleCalDavPassword 
    });
    
    const account = user.accounts?.[0];
    console.log('Selected account:', account ? { provider: account.provider, id: account.id } : 'none');
    
    // プロバイダー判定を改善
    const provider = (session as any)?.provider;
    const sessionAppleEmail = (session as any)?.appleCalDavEmail;
    const sessionApplePassword = (session as any)?.appleCalDavPassword;
    const finalAppleEmail = user.appleCalDavEmail || sessionAppleEmail;
    const finalApplePassword = user.appleCalDavPassword || sessionApplePassword;
    
    if (provider === 'google' && session.accessToken) {
      console.log('✅ Google プロバイダーを追加');
      const googleProvider = new GoogleCalendarProvider(session.accessToken);
      unifiedService.addProvider(googleProvider);
    } else if (provider === 'apple-caldav' && finalAppleEmail && finalApplePassword) {
      console.log('✅ Apple CalDAV プロバイダーを追加');
      const appleProvider = new AppleCalendarProvider(finalAppleEmail, finalApplePassword);
      await appleProvider.connect();
      unifiedService.addProvider(appleProvider);
    } else {
      console.log('❌ プロバイダー条件が一致しません');
      console.log('Session provider:', provider);
      console.log('Account provider:', account?.provider);
      console.log('Has Google access token:', !!session.accessToken);
      console.log('Has Apple credentials (DB):', !!(user.appleCalDavEmail && user.appleCalDavPassword));
      console.log('Has Apple credentials (Session):', !!(sessionAppleEmail && sessionApplePassword));
      console.log('Final Apple credentials:', !!(finalAppleEmail && finalApplePassword));
    }

    // イベントを取得
    const events = await unifiedService.getEvents(startDate, endDate);

    console.log(`✅ Events fetched successfully: ${events.length} events from ${unifiedService.getProviderCount()} provider(s)`);
    console.log('Provider count:', unifiedService.getProviderCount());
    console.log('Events summary:', events.map(e => ({ title: e.title, source: e.source })));

    return NextResponse.json({ events });

  } catch (error) {
    console.error("Calendar events fetch error:", error);
    return NextResponse.json({ 
      error: "カレンダーイベントの取得に失敗しました",
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: "認証が必要です" }, { status: 401 });
    }

    // ユーザー情報とプロバイダー情報を取得
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { accounts: true }
    });

    if (!user) {
      return NextResponse.json({ error: "ユーザーが見つかりません" }, { status: 404 });
    }

    const eventData = await request.json();

    const unifiedService = new UnifiedCalendarService();

    // プロバイダーに応じてサービスを追加（POSTでも同様の処理）
    const provider = (session as any)?.provider;
    const sessionAppleEmail = (session as any)?.appleCalDavEmail;
    const sessionApplePassword = (session as any)?.appleCalDavPassword;
    const finalAppleEmail = user.appleCalDavEmail || sessionAppleEmail;
    const finalApplePassword = user.appleCalDavPassword || sessionApplePassword;
    
    if (provider === 'google' && session.accessToken) {
      const googleProvider = new GoogleCalendarProvider(session.accessToken);
      unifiedService.addProvider(googleProvider);
    } else if (provider === 'apple-caldav' && finalAppleEmail && finalApplePassword) {
      const appleProvider = new AppleCalendarProvider(finalAppleEmail, finalApplePassword);
      await appleProvider.connect();
      unifiedService.addProvider(appleProvider);
    }

    // イベントを作成
    const eventId = await unifiedService.createEvent({
      title: eventData.title,
      description: eventData.description,
      startTime: new Date(eventData.startTime),
      endTime: new Date(eventData.endTime),
      location: eventData.location,
      isAllDay: eventData.isAllDay || false,
    });

    console.log(`Event created successfully: ${eventId}`);

    return NextResponse.json({ eventId, success: true });

  } catch (error) {
    console.error("Calendar event creation error:", error);
    return NextResponse.json({ 
      error: "カレンダーイベントの作成に失敗しました",
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}