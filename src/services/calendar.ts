import { ServerCalDAVService, CalendarEvent } from './caldav-server';

export interface UnifiedCalendarEvent {
  id: string;
  title: string;
  description?: string;
  startTime: Date;
  endTime: Date;
  location?: string;
  isAllDay: boolean;
  source: 'google' | 'apple';
}

export interface CalendarProvider {
  getEvents(startDate?: Date, endDate?: Date): Promise<UnifiedCalendarEvent[]>;
  createEvent(event: Omit<UnifiedCalendarEvent, 'id' | 'source'>): Promise<string>;
}

export class GoogleCalendarProvider implements CalendarProvider {
  constructor(private accessToken: string) {}

  async getEvents(startDate?: Date, endDate?: Date): Promise<UnifiedCalendarEvent[]> {
    try {
      const params = new URLSearchParams({
        maxResults: '50',
        singleEvents: 'true',
        orderBy: 'startTime',
      });

      if (startDate) {
        params.append('timeMin', startDate.toISOString());
      }
      if (endDate) {
        params.append('timeMax', endDate.toISOString());
      }

      const response = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`,
        {
          headers: {
            'Authorization': `Bearer ${this.accessToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Google Calendar API error: ${response.statusText}`);
      }

      const data = await response.json();

      return data.items.map((item: any) => ({
        id: item.id,
        title: item.summary || '無題のイベント',
        description: item.description,
        startTime: new Date(item.start.dateTime || item.start.date),
        endTime: new Date(item.end.dateTime || item.end.date),
        location: item.location,
        isAllDay: !!item.start.date, // date形式の場合は終日
        source: 'google' as const,
      }));
    } catch (error) {
      console.error('Google Calendar取得エラー:', error);
      throw error;
    }
  }

  async createEvent(event: Omit<UnifiedCalendarEvent, 'id' | 'source'>): Promise<string> {
    try {
      const googleEvent = {
        summary: event.title,
        description: event.description,
        location: event.location,
        start: event.isAllDay
          ? { date: event.startTime.toISOString().split('T')[0] }
          : { dateTime: event.startTime.toISOString() },
        end: event.isAllDay
          ? { date: event.endTime.toISOString().split('T')[0] }
          : { dateTime: event.endTime.toISOString() },
      };

      const response = await fetch(
        'https://www.googleapis.com/calendar/v3/calendars/primary/events',
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${this.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(googleEvent),
        }
      );

      if (!response.ok) {
        throw new Error(`Google Calendar API error: ${response.statusText}`);
      }

      const data = await response.json();
      return data.id;
    } catch (error) {
      console.error('Google Calendar作成エラー:', error);
      throw error;
    }
  }
}

export class AppleCalendarProvider implements CalendarProvider {
  private caldavService: ServerCalDAVService;
  private defaultCalendarUrl: string | null = null;

  constructor(email: string, password: string) {
    this.caldavService = new ServerCalDAVService(email, password);
  }

  async connect(): Promise<void> {
    console.log('🍎 AppleCalendarProvider接続開始...');
    try {
      const connected = await this.caldavService.connect();
      if (!connected) {
        throw new Error('Apple CalDAV接続に失敗しました');
      }

      // デフォルトカレンダーを取得
      console.log('📅 カレンダー一覧を取得中...');
      const calendars = await this.caldavService.getCalendars();
      console.log(`✅ ${calendars.length}個のカレンダーを取得`);
      
      if (calendars.length > 0) {
        this.defaultCalendarUrl = calendars[0].url;
        console.log('✅ デフォルトカレンダー設定:', calendars[0].displayName);
      } else {
        console.warn('⚠️ 利用可能なカレンダーがありません');
      }
    } catch (error) {
      console.error('❌ AppleCalendarProvider接続エラー:', error);
      throw error;
    }
  }

  async getEvents(startDate?: Date, endDate?: Date): Promise<UnifiedCalendarEvent[]> {
    console.log('📅 Apple CalDAVからイベントを取得中...', {
      defaultCalendarUrl: this.defaultCalendarUrl,
      startDate: startDate?.toISOString(),
      endDate: endDate?.toISOString()
    });

    try {
      const events = await this.caldavService.getEvents(
        this.defaultCalendarUrl || undefined,
        startDate,
        endDate
      );

      console.log(`✅ Apple CalDAVから${events.length}個のイベントを取得`);

      return events.map(event => ({
        id: event.id,
        title: event.title,
        description: event.description,
        startTime: event.startTime,
        endTime: event.endTime,
        location: event.location,
        isAllDay: event.isAllDay,
        source: 'apple' as const,
      }));
    } catch (error) {
      console.error('❌ Apple CalDAVイベント取得エラー:', error);
      throw error;
    }
  }

  async createEvent(event: Omit<UnifiedCalendarEvent, 'id' | 'source'>): Promise<string> {
    if (!this.defaultCalendarUrl) {
      throw new Error('デフォルトカレンダーが見つかりません');
    }

    return await this.caldavService.createEvent(this.defaultCalendarUrl, {
      title: event.title,
      description: event.description,
      startTime: event.startTime,
      endTime: event.endTime,
      location: event.location,
      isAllDay: event.isAllDay,
    });
  }
}

export class UnifiedCalendarService {
  private providers: CalendarProvider[] = [];

  addProvider(provider: CalendarProvider): void {
    this.providers.push(provider);
  }

  async getEvents(startDate?: Date, endDate?: Date): Promise<UnifiedCalendarEvent[]> {
    const allEvents: UnifiedCalendarEvent[] = [];

    for (const provider of this.providers) {
      try {
        const events = await provider.getEvents(startDate, endDate);
        allEvents.push(...events);
      } catch (error) {
        console.error('プロバイダーからのイベント取得エラー:', error);
      }
    }

    // 開始時間でソート
    return allEvents.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
  }

  async createEvent(
    event: Omit<UnifiedCalendarEvent, 'id' | 'source'>,
    providerIndex = 0
  ): Promise<string> {
    if (!this.providers[providerIndex]) {
      throw new Error('指定されたプロバイダーが見つかりません');
    }

    return await this.providers[providerIndex].createEvent(event);
  }

  getProviderCount(): number {
    return this.providers.length;
  }
}