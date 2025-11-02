// src/app/api/calendar/caldav-events/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { CalDAVService } from '@/services/caldav';
import prisma from '@/lib/prisma';
import { getCalDavPassword } from '@/lib/caldavHelper';

export async function GET(request: NextRequest) {
  try {
    console.log('=== CalDAV Events API - 開始 ===');

    // セッション確認
    const session = await getServerSession(authOptions);
    if (!session) {
      console.log('CalDAV Events API: 認証されていません');
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    console.log('CalDAV Events API: セッション確認完了', {
      provider: (session as any).provider,
      hasAppleEmail: !!(session as any).appleCalDavEmail,
      hasApplePassword: !!(session as any).appleCalDavPassword
    });

    // Apple認証情報確認
    let appleEmail = (session as any).appleCalDavEmail;
    let applePassword = (session as any).appleCalDavPassword;

    // セッションに直接存在しない場合、データベースから取得
    if (!appleEmail || !applePassword) {
      const provider = (session as any).provider;

      if (provider === 'apple-caldav') {
        const { PrismaClient } = await import('@prisma/client');
        const prisma = new PrismaClient();

        try {
          if (!session.user?.email) {
            throw new Error('ユーザーのメールアドレスが見つかりません');
          }

          const userData = await prisma.user.findUnique({
            where: { email: session.user.email },
            include: { accounts: true }
          });

          const appleAccount = userData?.accounts?.find(acc => acc.provider === 'apple-caldav');
          if (appleAccount && userData) {
            appleEmail = userData.appleCalDavEmail || session.user?.email;
            applePassword = getCalDavPassword(userData) || appleAccount.access_token;
          }

          console.log('CalDAV Events API: データベースから認証情報を取得', {
            hasUserData: !!userData,
            hasAppleAccount: !!appleAccount
          });
        } catch (dbError) {
          console.error('CalDAV Events API: データベース取得エラー', dbError);
        } finally {
          await prisma.$disconnect();
        }
      }
    }

    if (!appleEmail || !applePassword) {
      console.log('CalDAV Events API: Apple認証情報が不足');
      return NextResponse.json({
        error: 'Apple CalDAV credentials not found in session',
        details: 'Please re-authenticate with Apple CalDAV'
      }, { status: 400 });
    }

    // クエリパラメータから日付範囲を取得
    const { searchParams } = new URL(request.url);
    const startDateParam = searchParams.get('startDate');
    const endDateParam = searchParams.get('endDate');

    let startDate: Date | undefined;
    let endDate: Date | undefined;

    if (startDateParam && endDateParam) {
      startDate = new Date(startDateParam);
      endDate = new Date(endDateParam);
      console.log('CalDAV Events API: 日付範囲指定', {
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString()
      });
    } else {
      // デフォルトは今月
      const now = new Date();
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
      console.log('CalDAV Events API: デフォルト日付範囲（今月）', {
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString()
      });
    }

    // CalDAVサービス初期化
    console.log('CalDAV Events API: CalDAVサービス初期化');
    const caldavService = new CalDAVService(appleEmail, applePassword);

    // CalDAV接続
    console.log('CalDAV Events API: CalDAV接続試行');
    const connectionResult = await caldavService.connect();

    if (!connectionResult) {
      console.error('CalDAV Events API: CalDAV接続失敗');
      return NextResponse.json({
        error: 'Failed to connect to iCloud CalDAV',
        details: 'Please check your Apple ID and App-specific password'
      }, { status: 500 });
    }

    console.log('CalDAV Events API: CalDAV接続成功');

    // イベント取得
    console.log('CalDAV Events API: イベント取得開始');
    const events = await caldavService.getEvents(undefined, startDate, endDate);
    console.log('CalDAV Events API: イベント取得成功', {
      count: events.length,
      sampleEvent: events[0] ? {
        title: events[0].title,
        startTime: events[0].startTime,
        endTime: events[0].endTime
      } : null
    });

    // ★ DB保存処理（新規追加）
    console.log('CalDAV Events API: DB保存開始');

    // ユーザーIDを取得
    const user = await prisma.user.findUnique({
      where: { email: session.user?.email || '' }
    });

    if (!user) {
      console.error('CalDAV Events API: ユーザーが見つかりません');
      return NextResponse.json({
        error: 'User not found',
        details: 'Cannot save events without valid user'
      }, { status: 400 });
    }

    let savedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    for (const event of events) {
      try {
        // 既存イベントをチェック
        const existingEvent = await prisma.userEvent.findUnique({
          where: {
            userId_caldavEventId: {
              userId: user.id,
              caldavEventId: event.id
            }
          }
        });

        const eventData = {
          provider: 'apple-caldav',
          caldavEventId: event.id,
          caldavUrl: event.url || null,
          title: event.title || '(No Title)',
          description: event.description || null,
          startTime: new Date(event.startTime),
          endTime: new Date(event.endTime),
          location: event.location || null,
          isAllDay: event.isAllDay || false,
          color: event.color || null,
          timeZone: event.timeZone || null,
          recurrence: event.recurrence || null,
          isSynced: true,
          lastSyncedAt: new Date()
        };

        if (existingEvent) {
          // 既存イベントを更新
          await prisma.userEvent.update({
            where: { id: existingEvent.id },
            data: {
              ...eventData,
              syncVersion: existingEvent.syncVersion + 1,
              updatedAt: new Date()
            }
          });
          updatedCount++;
        } else {
          // 新規イベントを作成
          await prisma.userEvent.create({
            data: {
              ...eventData,
              userId: user.id
            }
          });
          savedCount++;
        }
      } catch (saveError) {
        console.error('CalDAV Events API: イベント保存エラー', {
          eventId: event.id,
          title: event.title,
          error: saveError instanceof Error ? saveError.message : String(saveError)
        });
        skippedCount++;
      }
    }

    console.log('CalDAV Events API: DB保存完了', {
      savedCount,
      updatedCount,
      skippedCount,
      totalProcessed: events.length
    });

    return NextResponse.json({
      success: true,
      events: events.map(event => ({
        id: event.id,
        summary: event.title,
        description: event.description || '',
        start: {
          dateTime: event.isAllDay ? undefined : event.startTime.toISOString(),
          date: event.isAllDay ? event.startTime.toISOString().split('T')[0] : undefined
        },
        end: {
          dateTime: event.isAllDay ? undefined : event.endTime.toISOString(),
          date: event.isAllDay ? event.endTime.toISOString().split('T')[0] : undefined
        },
        location: event.location || ''
      })),
      saved: {
        new: savedCount,
        updated: updatedCount,
        skipped: skippedCount
      }
    });

  } catch (error) {
    console.error('=== CalDAV Events API エラー ===', {
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      type: error instanceof Error ? error.constructor.name : typeof error
    });

    return NextResponse.json({
      error: 'Failed to fetch calendar events',
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}
