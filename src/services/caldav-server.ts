// サーバーサイド専用のCalDAVサービス
import { createDAVClient } from 'tsdav';
import type { DAVClient, DAVCalendar } from 'tsdav';

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  startTime: Date;
  endTime: Date;
  location?: string;
  isAllDay: boolean;
}

export class ServerCalDAVService {
  private client: DAVClient | null = null;
  private email: string;
  private password: string;

  constructor(email: string, password: string) {
    this.email = email;
    this.password = password;
  }

  async connect(): Promise<boolean> {
    try {
      console.log('=== サーバーサイドCalDAV接続開始 ===');
      console.log('接続パラメータ:', { 
        email: this.email, 
        serverUrl: 'https://caldav.icloud.com',
        passwordLength: this.password.length,
        passwordFirst4: this.password.substring(0, 4) + '****'
      });

      // サーバーサイドでは直接CalDAVクライアントを作成
      console.log('🔗 tsdavクライアント作成中...');
      this.client = await createDAVClient({
        serverUrl: 'https://caldav.icloud.com',
        credentials: {
          username: this.email,
          password: this.password,
        },
        authMethod: 'Basic',
        defaultAccountType: 'caldav',
      });
      
      console.log('✅ tsdavクライアント作成成功');

      // カレンダー一覧取得テスト
      console.log('📅 カレンダー一覧取得テスト中...');
      const testCalendars = await this.client.fetchCalendars();
      console.log('✅ カレンダー一覧取得成功:', {
        count: testCalendars.length,
        calendars: testCalendars.map(c => ({ displayName: c.displayName, url: c.url }))
      });

      console.log('=== サーバーサイドCalDAV接続完了 ===');
      return true;
    } catch (error) {
      console.error('=== サーバーサイドCalDAV接続エラー ===', {
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        email: this.email,
        passwordLength: this.password.length,
        type: error instanceof Error ? error.constructor.name : typeof error
      });
      return false;
    }
  }

  async getCalendars(): Promise<DAVCalendar[]> {
    if (!this.client) {
      console.log('🔗 CalDAV接続を開始します...');
      const connected = await this.connect();
      if (!connected) {
        throw new Error('CalDAV接続に失敗しました。認証情報を確認してください。');
      }
    }

    try {
      const calendars = await this.client.fetchCalendars();
      return calendars;
    } catch (error) {
      console.error('カレンダー取得エラー:', error);
      throw error;
    }
  }

  async createEvent(calendarUrl: string, event: Omit<CalendarEvent, 'id'>): Promise<string> {
    if (!this.client) {
      console.log('🔗 CalDAV接続を開始します...');
      const connected = await this.connect();
      if (!connected) {
        throw new Error('CalDAV接続に失敗しました。認証情報を確認してください。');
      }
    }

    try {
      const icsData = this.generateICS(event);
      const eventId = `${Date.now()}-${Math.random().toString(36).substring(7)}`;
      
      await this.client.createCalendarObject({
        calendar: { url: calendarUrl } as DAVCalendar,
        filename: `${eventId}.ics`,
        iCalString: icsData
      });

      return eventId;
    } catch (error) {
      console.error('イベント作成エラー:', error);
      throw error;
    }
  }

  private generateICS(event: Omit<CalendarEvent, 'id'>): string {
    const formatDate = (date: Date, isAllDay = false): string => {
      if (isAllDay) {
        return date.toISOString().split('T')[0].replace(/-/g, '');
      }
      return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    };

    const now = new Date();
    const eventId = `${Date.now()}-${Math.random().toString(36).substring(7)}`;

    return [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Vol5Project//Vol5Project CalDAV//EN',
      'BEGIN:VEVENT',
      `UID:${eventId}`,
      `DTSTAMP:${formatDate(now)}`,
      `DTSTART${event.isAllDay ? ';VALUE=DATE' : ''}:${formatDate(event.startTime, event.isAllDay)}`,
      `DTEND${event.isAllDay ? ';VALUE=DATE' : ''}:${formatDate(event.endTime, event.isAllDay)}`,
      `SUMMARY:${event.title}`,
      event.description ? `DESCRIPTION:${event.description}` : '',
      event.location ? `LOCATION:${event.location}` : '',
      'STATUS:CONFIRMED',
      'END:VEVENT',
      'END:VCALENDAR'
    ].filter(line => line !== '').join('\r\n');
  }
}