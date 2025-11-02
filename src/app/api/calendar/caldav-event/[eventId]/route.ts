// src/app/api/calendar/caldav-event/[eventId]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { CalDAVService } from '@/services/caldav';
import { getCalDavCredentials } from '@/lib/caldavHelper';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * CalDAVイベント更新API (PUT)
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    console.log('=== CalDAV Event Update API - 開始 ===');

    const { eventId } = await params;

    // セッション確認
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      console.log('CalDAV Event Update API: 認証されていません');
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    // ユーザー情報取得
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // UserEventを取得
    const userEvent = await prisma.userEvent.findUnique({
      where: { id: eventId }
    });

    if (!userEvent) {
      return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    }

    // 権限確認
    if (userEvent.userId !== user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    // CalDAVイベントかどうか確認
    if (!userEvent.caldavUrl || userEvent.provider !== 'apple-caldav') {
      return NextResponse.json({
        error: 'Not a CalDAV event'
      }, { status: 400 });
    }

    // CalDAV認証情報取得
    const { email: calDavEmail, password: calDavPassword } = getCalDavCredentials(user);

    if (!calDavEmail || !calDavPassword) {
      return NextResponse.json({
        error: 'CalDAV credentials not found',
        details: 'Please re-authenticate with Apple CalDAV'
      }, { status: 400 });
    }

    // リクエストボディ解析
    const body = await request.json();
    console.log('CalDAV Event Update API: リクエスト受信', body);

    const { title, description, startTime, endTime, location, isAllDay } = body;

    // CalDAVサービス初期化
    console.log('CalDAV Event Update API: CalDAVサービス初期化');
    const caldavService = new CalDAVService(calDavEmail, calDavPassword);

    // CalDAV接続
    console.log('CalDAV Event Update API: CalDAV接続試行');
    const connectionResult = await caldavService.connect();

    if (!connectionResult) {
      console.error('CalDAV Event Update API: CalDAV接続失敗');
      return NextResponse.json({
        error: 'Failed to connect to iCloud CalDAV',
        details: 'Please check your Apple ID and App-specific password'
      }, { status: 500 });
    }

    console.log('CalDAV Event Update API: CalDAV接続成功');

    // イベント更新データ準備
    const updateData: Partial<{
      title: string;
      description: string;
      startTime: Date;
      endTime: Date;
      location: string;
      isAllDay: boolean;
    }> = {};

    if (title !== undefined) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (startTime !== undefined) updateData.startTime = new Date(startTime);
    if (endTime !== undefined) updateData.endTime = new Date(endTime);
    if (location !== undefined) updateData.location = location;
    if (isAllDay !== undefined) updateData.isAllDay = isAllDay;

    // CalDAVイベント更新
    console.log('CalDAV Event Update API: イベント更新開始');
    await caldavService.updateEvent(userEvent.caldavUrl, updateData);
    console.log('CalDAV Event Update API: イベント更新成功');

    // UserEvent更新
    await prisma.userEvent.update({
      where: { id: eventId },
      data: {
        title: title !== undefined ? title : userEvent.title,
        description: description !== undefined ? description : userEvent.description,
        startTime: startTime !== undefined ? new Date(startTime) : userEvent.startTime,
        endTime: endTime !== undefined ? new Date(endTime) : userEvent.endTime,
        location: location !== undefined ? location : userEvent.location,
        isAllDay: isAllDay !== undefined ? isAllDay : userEvent.isAllDay,
        updatedAt: new Date()
      }
    });

    console.log('CalDAV Event Update API: UserEvent更新成功');

    return NextResponse.json({
      success: true,
      message: 'Event updated successfully'
    });

  } catch (error) {
    console.error('=== CalDAV Event Update API エラー ===', {
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined
    });

    return NextResponse.json({
      error: 'Failed to update calendar event',
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  } finally {
    await prisma.$disconnect();
  }
}

/**
 * CalDAVイベント削除API (DELETE)
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    console.log('=== CalDAV Event Delete API - 開始 ===');

    const { eventId } = await params;

    // セッション確認
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      console.log('CalDAV Event Delete API: 認証されていません');
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    // ユーザー情報取得
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // UserEventを取得
    const userEvent = await prisma.userEvent.findUnique({
      where: { id: eventId }
    });

    if (!userEvent) {
      return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    }

    // 権限確認
    if (userEvent.userId !== user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    // CalDAVイベントかどうか確認
    if (!userEvent.caldavUrl || userEvent.provider !== 'apple-caldav') {
      return NextResponse.json({
        error: 'Not a CalDAV event'
      }, { status: 400 });
    }

    // CalDAV認証情報取得
    const { email: calDavEmail, password: calDavPassword } = getCalDavCredentials(user);

    if (!calDavEmail || !calDavPassword) {
      return NextResponse.json({
        error: 'CalDAV credentials not found',
        details: 'Please re-authenticate with Apple CalDAV'
      }, { status: 400 });
    }

    // CalDAVサービス初期化
    console.log('CalDAV Event Delete API: CalDAVサービス初期化');
    const caldavService = new CalDAVService(calDavEmail, calDavPassword);

    // CalDAV接続
    console.log('CalDAV Event Delete API: CalDAV接続試行');
    const connectionResult = await caldavService.connect();

    if (!connectionResult) {
      console.error('CalDAV Event Delete API: CalDAV接続失敗');
      return NextResponse.json({
        error: 'Failed to connect to iCloud CalDAV',
        details: 'Please check your Apple ID and App-specific password'
      }, { status: 500 });
    }

    console.log('CalDAV Event Delete API: CalDAV接続成功');

    // CalDAVイベント削除
    console.log('CalDAV Event Delete API: イベント削除開始');
    await caldavService.deleteEvent(userEvent.caldavUrl);
    console.log('CalDAV Event Delete API: イベント削除成功');

    // UserEventを論理削除（または物理削除）
    await prisma.userEvent.update({
      where: { id: eventId },
      data: {
        isDeleted: true,
        updatedAt: new Date()
      }
    });

    console.log('CalDAV Event Delete API: UserEvent削除成功');

    return NextResponse.json({
      success: true,
      message: 'Event deleted successfully'
    });

  } catch (error) {
    console.error('=== CalDAV Event Delete API エラー ===', {
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined
    });

    return NextResponse.json({
      error: 'Failed to delete calendar event',
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  } finally {
    await prisma.$disconnect();
  }
}
