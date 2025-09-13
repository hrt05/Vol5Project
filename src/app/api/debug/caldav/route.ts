import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const { email, password } = await request.json();
    
    if (!email || !password) {
      return NextResponse.json({ 
        error: "Apple IDとApp用パスワードが必要です" 
      }, { status: 400 });
    }

    console.log('=== CalDAV接続デバッグ開始 ===');
    console.log('Email:', email);
    console.log('Password length:', password.length);
    console.log('Password format check:', /^[A-Za-z0-9]{16}$/.test(password));

    // Step 1: tsdavライブラリのインポート
    let tsdav;
    try {
      tsdav = await import('tsdav');
      console.log('✅ tsdavライブラリインポート成功');
    } catch (error) {
      console.error('❌ tsdavライブラリインポートエラー:', error);
      return NextResponse.json({
        error: 'tsdavライブラリのインポートに失敗',
        details: error instanceof Error ? error.message : String(error),
        step: 'import'
      }, { status: 500 });
    }

    // Step 2: iCloud CalDAVサーバー接続テスト
    let client;
    try {
      console.log('CalDAVクライアント作成中...');
      
      client = await tsdav.createDAVClient({
        serverUrl: 'https://caldav.icloud.com',
        credentials: {
          username: email,
          password: password,
        },
        authMethod: 'Basic',
        defaultAccountType: 'caldav',
      });
      
      console.log('✅ CalDAVクライアント作成成功');

    } catch (error) {
      console.error('❌ CalDAVクライアント作成エラー:', error);
      return NextResponse.json({
        error: 'CalDAVクライアントの作成に失敗',
        details: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        step: 'client_creation',
        possibleCauses: [
          'App用パスワードが無効',
          'Apple IDが間違っている',
          '2ファクタ認証が無効',
          'iCloudサービスが利用できない状態'
        ]
      }, { status: 500 });
    }

    // Step 3: 基本的な認証確認
    try {
      console.log('基本認証確認中...');
      
      const authHeader = `Basic ${Buffer.from(`${email}:${password}`).toString('base64')}`;
      console.log('認証ヘッダー作成完了');
      
      // 複数のエンドポイントを試行
      const endpoints = [
        'https://caldav.icloud.com/',
        'https://caldav.icloud.com/.well-known/caldav',
        'https://caldav.icloud.com/principals/',
        'https://p01-caldav.icloud.com/',
        'https://p02-caldav.icloud.com/'
      ];
      
      for (const endpoint of endpoints) {
        try {
          console.log(`エンドポイント試行: ${endpoint}`);
          const response = await fetch(endpoint, {
            method: 'PROPFIND',
            headers: {
              'Authorization': authHeader,
              'Content-Type': 'application/xml',
              'Depth': '0'
            },
            body: `<?xml version="1.0" encoding="UTF-8"?>
<d:propfind xmlns:d="DAV:">
  <d:prop>
    <d:current-user-principal/>
  </d:prop>
</d:propfind>`
          });
          
          console.log(`${endpoint} レスポンス:`, {
            status: response.status,
            statusText: response.statusText,
            headers: Object.fromEntries(response.headers.entries())
          });
          
          if (response.status === 207 || response.status === 200) {
            const responseText = await response.text();
            console.log(`✅ ${endpoint} で認証成功:`, responseText.substring(0, 200));
            break;
          }
          
        } catch (endpointError) {
          console.log(`❌ ${endpoint} エラー:`, endpointError instanceof Error ? endpointError.message : String(endpointError));
        }
      }
      
    } catch (error) {
      console.error('❌ 基本認証確認エラー:', error);
    }

    // Step 4: カレンダー一覧取得テスト
    try {
      console.log('カレンダー一覧取得中...');
      const calendars = await client.fetchCalendars();
      
      console.log('✅ カレンダー取得成功:', {
        count: calendars?.length || 0,
        calendars: calendars?.map(cal => ({
          url: cal.url,
          displayName: cal.displayName,
          description: cal.description
        })) || []
      });

      return NextResponse.json({
        success: true,
        message: 'CalDAV接続テスト成功',
        details: {
          calendarsCount: calendars?.length || 0,
          calendars: calendars?.map(cal => ({
            url: cal.url,
            displayName: cal.displayName,
            description: cal.description
          })) || []
        }
      });

    } catch (error) {
      console.error('❌ カレンダー取得エラー:', error);
      return NextResponse.json({
        error: 'カレンダーの取得に失敗',
        details: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        step: 'calendar_fetch',
        possibleCauses: [
          'App用パスワードが無効または期限切れ',
          'Apple IDの2ファクタ認証が無効',
          'iCloudカレンダーが有効になっていない',
          'App用パスワードがカレンダー用に生成されていない'
        ]
      }, { status: 500 });
    }

  } catch (error) {
    console.error('=== CalDAV接続デバッグ全般エラー ===', error);
    return NextResponse.json({
      error: '予期しないエラーが発生しました',
      details: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      step: 'general'
    }, { status: 500 });
  }
}