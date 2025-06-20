import { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { CalendarEvent, GoogleApiResponse, FreeTimeSlot, CalendarEventResource } from '../types/calendar';

interface GoogleGapi {
  load: (library: string, callback: () => Promise<void>) => void;
  client: {
    init: (config: { apiKey: string; discoveryDocs: string[] }) => Promise<void>;
    setToken: (token: { access_token: string }) => void;
    getToken: () => { access_token: string } | null;
    calendar: {
      events: {
        list: (params: {
          calendarId: string;
          timeMin: string;
          timeMax: string;
          singleEvents: boolean;
          orderBy: string;
          maxResults: number;
        }) => Promise<GoogleApiResponse>;
        insert: (params: {
          calendarId: string;
          resource: CalendarEventResource;
        }) => Promise<{ status: number }>;
      };
    };
    load: (api: string, version: string) => Promise<void>;
  };
}

declare global {
  interface Window {
    gapi: GoogleGapi;
  }
}

export const useGoogleCalendar = () => {
  const { data: session, status } = useSession();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [freeTimeSlots, setFreeTimeSlots] = useState<FreeTimeSlot[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [isApiReady, setIsApiReady] = useState<boolean>(false);

  const DISCOVERY_DOC = 'https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest';

  // Google API初期化
  useEffect(() => {
    console.log('useGoogleCalendar - Session status:', status);
    console.log('useGoogleCalendar - Session:', session);
    console.log('useGoogleCalendar - Access token:', session?.accessToken);
    
    if (session?.accessToken && status === 'authenticated') {
      console.log('Initializing Google API...');
      initializeGapi();
    }
  }, [session?.accessToken, status]);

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

  const initializeGapi = async (): Promise<void> => {
    if (typeof window === 'undefined') return;

    try {
      console.log('Starting Google API initialization...');
      
      if (!window.gapi) {
        console.log('Loading gapi script...');
        await loadScript('https://apis.google.com/js/api.js');
      }

      console.log('Loading gapi client...');
      await new Promise<void>((resolve, reject) => {
        window.gapi.load('client', async () => {
          try {
            console.log('Initializing gapi client...');
            await window.gapi.client.init({
              apiKey: '', // APIキーは不要（OAuth使用）
              discoveryDocs: [DISCOVERY_DOC],
            });
            
            console.log('Setting access token:', session?.accessToken);
            // NextAuthのアクセストークンを設定
            if (session?.accessToken) {
              window.gapi.client.setToken({ access_token: session.accessToken });
              
              console.log('Loading calendar API...');
              await window.gapi.client.load('calendar', 'v3');
              
              console.log('Google API initialization completed');
              setIsApiReady(true);
              setError('');
            } else {
              throw new Error('アクセストークンがありません');
            }
            resolve();
          } catch (error) {
            console.error('GAPI client initialization error:', error);
            reject(error);
          }
        });
      });
    } catch (err) {
      console.error('Google API初期化エラー:', err);
      setError(`Google APIの初期化に失敗しました: ${err instanceof Error ? err.message : 'Unknown error'}`);
      setIsApiReady(false);
    }
  };

  const fetchMonthEvents = useCallback(async (): Promise<void> => {
    console.log('fetchMonthEvents called');
    console.log('isApiReady:', isApiReady);
    console.log('window.gapi:', window.gapi);
    console.log('window.gapi?.client:', window.gapi?.client);
    console.log('window.gapi?.client?.calendar:', window.gapi?.client?.calendar);

    if (!isApiReady) {
      setError('Google Calendar APIがまだ初期化されていません');
      return;
    }

    if (!window.gapi || !window.gapi.client || !window.gapi.client.calendar) {
      setError('Google Calendar APIが初期化されていません');
      return;
    }
    
    setLoading(true);
    setError('');

    try {
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

      console.log('Calling calendar.events.list...');
      const response: GoogleApiResponse = await window.gapi.client.calendar.events.list({
        calendarId: 'primary',
        timeMin: startOfMonth.toISOString(),
        timeMax: endOfMonth.toISOString(),
        singleEvents: true,
        orderBy: 'startTime',
        maxResults: 100,
      });

      console.log('Calendar API response:', response);
      const items = response.result.items || [];
      setEvents(items);
      
      const freeSlots = calculateFreeTimeSlots(items);
      setFreeTimeSlots(freeSlots);
      
    } catch (err: any) {
      console.error('Calendar API エラー:', err);
      if (err.result?.error?.code === 403) {
        setError('Google Calendar APIへのアクセス権限がありません。');
      } else if (err.result?.error?.code === 401) {
        setError('認証が無効です。再度ログインしてください。');
      } else {
        setError(`予定の取得に失敗しました: ${err.result?.error?.message || err.message}`);
      }
    } finally {
      setLoading(false);
    }
  }, [isApiReady]);

  const calculateFreeTimeSlots = (events: CalendarEvent[]): FreeTimeSlot[] => {
    const today = new Date();
    const weekFromNow = new Date(today);
    weekFromNow.setDate(today.getDate() + 7);

    const relevantEvents = events.filter(event => {
      const eventStart = event.start?.dateTime ? new Date(event.start.dateTime) : null;
      return eventStart && eventStart >= today && eventStart <= weekFromNow;
    });

    const sortedEvents = relevantEvents
      .filter(event => event.start?.dateTime && event.end?.dateTime)
      .map(event => ({
        start: new Date(event.start!.dateTime!),
        end: new Date(event.end!.dateTime!)
      }))
      .sort((a, b) => a.start.getTime() - b.start.getTime());

    const freeSlots: FreeTimeSlot[] = [];
    const currentTime = new Date();
    
    for (let day = 0; day < 7; day++) {
      const dayStart = new Date(today);
      dayStart.setDate(today.getDate() + day);
      dayStart.setHours(9, 0, 0, 0);
      
      const dayEnd = new Date(today);
      dayEnd.setDate(today.getDate() + day);
      dayEnd.setHours(18, 0, 0, 0);

      const dayEvents = sortedEvents.filter(event => {
        return event.start >= dayStart && event.start < dayEnd;
      });

      let slotStart = day === 0 ? new Date(Math.max(currentTime.getTime(), dayStart.getTime())) : dayStart;

      for (const event of dayEvents) {
        if (event.start > slotStart) {
          const duration = (event.start.getTime() - slotStart.getTime()) / (1000 * 60);
          if (duration >= 30) {
            freeSlots.push({
              start: new Date(slotStart),
              end: new Date(event.start),
              duration: Math.floor(duration)
            });
          }
        }
        slotStart = new Date(Math.max(event.end.getTime(), slotStart.getTime()));
      }

      if (slotStart < dayEnd) {
        const duration = (dayEnd.getTime() - slotStart.getTime()) / (1000 * 60);
        if (duration >= 30) {
          freeSlots.push({
            start: new Date(slotStart),
            end: new Date(dayEnd),
            duration: Math.floor(duration)
          });
        }
      }
    }

    return freeSlots;
  };

  const addEventToCalendar = async (eventData: CalendarEventResource): Promise<boolean> => {
    console.log('addEventToCalendar called');
    console.log('isApiReady:', isApiReady);
    
    if (!isApiReady) {
      setError('Google Calendar APIがまだ初期化されていません');
      return false;
    }

    if (!window.gapi || !window.gapi.client || !window.gapi.client.calendar) {
      setError('Calendar APIが初期化されていません');
      return false;
    }

    try {
      console.log('Adding event to calendar:', eventData);
      const response = await window.gapi.client.calendar.events.insert({
        calendarId: 'primary',
        resource: eventData,
      });

      console.log('Event added successfully:', response);
      if (response.status === 200) {
        // カレンダーを更新
        await fetchMonthEvents();
        return true;
      }
      return false;
    } catch (error) {
      console.error('カレンダー追加エラー:', error);
      setError('カレンダーへの追加に失敗しました');
      return false;
    }
  };

  return {
    events,
    freeTimeSlots,
    loading,
    error,
    isApiReady,
    fetchMonthEvents,
    addEventToCalendar,
    isAuthenticated: status === 'authenticated' && !!session?.accessToken,
    initializeGapi, // 手動初期化用に公開
  };
};