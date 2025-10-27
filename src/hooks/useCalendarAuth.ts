import { useState, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { CalendarEvent } from '@/types/calendar';
import { API_CONFIG } from '@/constants/calendar';

export const useCalendarAuth = () => {
  const { data: session } = useSession();
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const provider = (session as any)?.provider;
  const isSignedIn = !!(session && (session.accessToken || provider === 'apple-caldav'));

  console.log('useCalendarAuth - session:', !!session);
  console.log('useCalendarAuth - provider:', provider);
  console.log('useCalendarAuth - accessToken:', session?.accessToken ? 'あり' : 'なし');
  console.log('useCalendarAuth - isSignedIn:', isSignedIn);

  const loadScript = (src: string): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve();
        return;
      }
      const script = document.createElement('script');
      script.src = src;
      script.onload = () => resolve();
      script.onerror = () => reject();
      document.head.appendChild(script);
    });
  };

  const initializeGapi = useCallback(async (): Promise<void> => {
    // Googleプロバイダーの場合のみGAPI初期化
    if (provider !== 'google') {
      console.log('useCalendarAuth: Google以外のプロバイダーのためGAPI初期化をスキップ');
      return;
    }

    if (typeof window === 'undefined' || !session?.accessToken || session.accessToken === null) return;

    try {
      if (!window.gapi) {
        await loadScript('https://apis.google.com/js/api.js');

        // gapi オブジェクトが初期化されるまで待機
        await new Promise<void>((resolve) => {
          const checkGapi = () => {
            if (window.gapi && typeof window.gapi.load === 'function') {
              resolve();
            } else {
              setTimeout(checkGapi, 50);
            }
          };
          checkGapi();
        });
      }

      window.gapi.load('client', async () => {
        try {
          await window.gapi.client.init({
            apiKey: process.env.NEXT_PUBLIC_GOOGLE_API_KEY || '',
            discoveryDocs: [API_CONFIG.DISCOVERY_DOC],
          });

          if (session.accessToken) {
            window.gapi.client.setToken({ access_token: session.accessToken });
            await window.gapi.client.load('calendar', 'v3');
            console.log('Calendar API初期化完了');
          }
        } catch (error) {
          console.error('GAPI client初期化エラー:', error);
          setError('Google APIクライアントの初期化に失敗しました');
        }
      });
    } catch (err) {
      setError('Google APIの初期化に失敗しました');
      console.error('初期化エラー:', err);
    }
  }, [session?.accessToken, provider]);

  const fetchMonthEvents = useCallback(async (): Promise<CalendarEvent[]> => {
    if (!session) {
      throw new Error('セッションが無効です。ログインしてください。');
    }

    setLoading(true);
    setError('');

    try {
      // プロバイダー別にイベント取得
      if (provider === 'apple-caldav') {
        console.log('useCalendarAuth: Apple CalDAVからイベント取得');
        return await fetchCalDAVEvents();
      } else if (provider === 'google') {
        console.log('useCalendarAuth: Google Calendarからイベント取得');
        return await fetchGoogleEvents();
      } else {
        throw new Error('不明なプロバイダーです');
      }
    } catch (err: unknown) {
      console.error('Calendar API エラー:', err);
      if (err instanceof Error) {
        throw err;
      }
      throw new Error('予定の取得に失敗しました');
    } finally {
      setLoading(false);
    }
  }, [session, provider]);

  const fetchGoogleEvents = async (): Promise<CalendarEvent[]> => {
    if (!session?.accessToken || session.accessToken === null) {
      throw new Error('Googleアクセストークンがありません');
    }

    console.log('Google Calendar APIで予定取得:', session.accessToken.substring(0, 20) + '...');

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    // 現在時刻から開始
    const timeMin = now.toISOString();

    // 月末の最後の7日間かどうかをチェック
    const endOfMonth = new Date(currentYear, currentMonth + 1, 0);
    const daysInMonth = endOfMonth.getDate();
    const currentDay = now.getDate();
    const isLastWeek = (daysInMonth - currentDay) < 7;

    // 取得範囲を決定（最後の1週間なら次月も含む）
    const timeMax = isLastWeek
      ? new Date(currentYear, currentMonth + 2, 0).toISOString() // 次月末まで
      : endOfMonth.toISOString(); // 今月末まで

    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events?` +
      new URLSearchParams({
        timeMin: timeMin,
        timeMax: timeMax,
        singleEvents: 'true',
        orderBy: 'startTime',
        maxResults: '100',
      }),
      {
        headers: {
          'Authorization': `Bearer ${session.accessToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      const errorData = await response.json();
      console.error('Calendar API レスポンスエラー:', errorData);
      if (response.status === 403) {
        throw new Error('Google Calendar APIへのアクセス権限がありません。');
      } else if (response.status === 401) {
        throw new Error('認証が無効です。再度ログインしてください。');
      } else {
        throw new Error(`Calendar API エラー: ${errorData.error?.message || 'Unknown error'}`);
      }
    }

    const data = await response.json();
    return data.items || [];
  };

  const fetchCalDAVEvents = async (): Promise<CalendarEvent[]> => {
    console.log('CalDAV APIで予定取得');

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    // 現在時刻から開始
    const startDate = now;

    // 月末の最後の7日間かどうかをチェック
    const endOfMonth = new Date(currentYear, currentMonth + 1, 0);
    const daysInMonth = endOfMonth.getDate();
    const currentDay = now.getDate();
    const isLastWeek = (daysInMonth - currentDay) < 7;

    // 取得範囲を決定（最後の1週間なら次月も含む）
    const endDate = isLastWeek
      ? new Date(currentYear, currentMonth + 2, 0, 23, 59, 59) // 次月末まで
      : endOfMonth; // 今月末まで

    const response = await fetch(
      `/api/calendar/caldav-events?` +
      new URLSearchParams({
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
      })
    );

    if (!response.ok) {
      const errorData = await response.json();
      console.error('CalDAV API レスポンスエラー:', errorData);
      throw new Error(`CalDAV API エラー: ${errorData.error || 'Unknown error'}`);
    }

    const data = await response.json();
    return data.events || [];
  };

  return {
    isSignedIn,
    loading,
    error,
    setError,
    initializeGapi,
    fetchMonthEvents,
    provider,
  };
};

// 後方互換性のためuseGoogleAuthとしてもエクスポート
export const useGoogleAuth = useCalendarAuth;
