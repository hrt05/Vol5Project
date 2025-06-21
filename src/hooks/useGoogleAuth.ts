import { useState, useCallback } from 'react';
import { CalendarEvent } from '@/types/calendar';
import { API_CONFIG } from '@/constants/calendar';

export const useGoogleAuth = () => {
  const [isSignedIn, setIsSignedIn] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  
  const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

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

  const initializeGapiClient = async (): Promise<void> => {
    if (window.gapi) {
      try {
        await window.gapi.client.init({
          apiKey: '',
          discoveryDocs: [API_CONFIG.DISCOVERY_DOC],
        });
        console.log('GAPI client初期化完了');
        setIsSignedIn(false);
      } catch (error) {
        console.error('GAPI client初期化エラー:', error);
        setError('Google APIクライアントの初期化に失敗しました');
      }
    }
  };

  const initializeGapi = useCallback(async (): Promise<void> => {
    if (typeof window === 'undefined') return;

    try {
      if (!window.gapi) {
        await loadScript('https://apis.google.com/js/api.js');
      }
      if (!window.google?.accounts) {
        await loadScript('https://accounts.google.com/gsi/client');
      }

      await window.gapi.load('client', initializeGapiClient);
    } catch (err) {
      setError('Google APIの初期化に失敗しました');
      console.error('初期化エラー:', err);
    }
  }, []);

  const handleAuthClick = useCallback((): void => {
    if (!window.google?.accounts) {
      setError('Google Identity Services が読み込まれていません');
      return;
    }

    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID!,
      scope: API_CONFIG.SCOPES,
      callback: async (tokenResponse) => {
        if (tokenResponse.error !== undefined) {
          setError(`認証に失敗しました: ${tokenResponse.error}`);
          console.error('認証エラー:', tokenResponse);
          return;
        }
        
        window.gapi.client.setToken({ access_token: tokenResponse.access_token });
        
        try {
          await window.gapi.client.load('calendar', 'v3');
          console.log('Calendar APIロード完了');
          setIsSignedIn(true);
          setError('');
        } catch (error) {
          console.error('Calendar APIロードエラー:', error);
          setError('Calendar APIの初期化に失敗しました');
        }
      },
    });

    tokenClient.requestAccessToken({ prompt: 'consent' });
  }, [CLIENT_ID]);

  const handleSignoutClick = useCallback((): void => {
    if (window.gapi) {
      const token = window.gapi.client.getToken();
      if (token !== null) {
        window.google.accounts.oauth2.revoke(token.access_token);
        window.gapi.client.setToken({ access_token: '' });
        setIsSignedIn(false);
      }
    }
  }, []);

  const fetchMonthEvents = useCallback(async (): Promise<CalendarEvent[]> => {
    if (!window.gapi || !window.gapi.client || !window.gapi.client.calendar) {
      throw new Error('Google Calendar APIが初期化されていません');
    }
    
    setLoading(true);
    setError('');

    try {
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

      const response = await window.gapi.client.calendar.events.list({
        calendarId: 'primary',
        timeMin: startOfMonth.toISOString(),
        timeMax: endOfMonth.toISOString(),
        singleEvents: true,
        orderBy: 'startTime',
        maxResults: 100,
      });

      const items = response.result.items || [];
      return items;
      
    } catch (err: unknown) {
      console.error('Calendar API エラー:', err);
      const error = err as { result?: { error?: { code: number; message: string } }; message?: string };
      if (error.result?.error?.code === 403) {
        throw new Error('Google Calendar APIへのアクセス権限がありません。');
      } else if (error.result?.error?.code === 401) {
        setIsSignedIn(false);
        throw new Error('認証が無効です。再度ログインしてください。');
      } else {
        throw new Error(`予定の取得に失敗しました: ${error.result?.error?.message || error.message}`);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    isSignedIn,
    loading,
    error,
    setError,
    initializeGapi,
    handleAuthClick,
    handleSignoutClick,
    fetchMonthEvents,
  };
};