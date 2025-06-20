import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../lib/auth';

export async function GET(request: NextRequest) {
  try {
    console.log('=== Test Calendar API Called ===');
    
    const session = await getServerSession(authOptions);
    console.log('Server session:', session);

    if (!session) {
      return NextResponse.json({ 
        error: 'Not authenticated',
        session: null 
      }, { status: 401 });
    }

    // セッション情報を返す
    const result: any = {
      authenticated: true,
      hasAccessToken: !!(session as any).accessToken,
      accessToken: (session as any).accessToken ? 'EXISTS (hidden)' : 'MISSING',
      user: session.user,
      error: (session as any).error || null,
      expires: session.expires
    };

    console.log('API result:', result);

    // 実際にGoogle Calendar APIを呼んでみる
    if ((session as any).accessToken) {
      try {
        const calendarResponse = await fetch(
          'https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=1',
          {
            headers: {
              'Authorization': `Bearer ${(session as any).accessToken}`,
              'Content-Type': 'application/json',
            },
          }
        );

        const calendarData = await calendarResponse.json();
        console.log('Calendar API test result:', calendarData);

        if (calendarResponse.ok) {
          result.calendarApiTest = 'SUCCESS';
        } else {
          result.calendarApiTest = `FAILED: ${calendarData.error?.message || 'Unknown error'}`;
        }
      } catch (error) {
        console.error('Calendar API test error:', error);
        result.calendarApiTest = `ERROR: ${error}`;
      }
    } else {
      result.calendarApiTest = 'SKIPPED (No access token)';
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error('Test API error:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}