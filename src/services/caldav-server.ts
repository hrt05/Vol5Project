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

  async getEvents(calendarUrl?: string, startDate?: Date, endDate?: Date): Promise<CalendarEvent[]> {
    if (!this.client) {
      console.log('🔗 CalDAV接続を開始します...');
      const connected = await this.connect();
      if (!connected) {
        throw new Error('CalDAV接続に失敗しました。認証情報を確認してください。');
      }
    }

    try {
      const calendars = calendarUrl 
        ? [{ url: calendarUrl }] as DAVCalendar[]
        : await this.getCalendars();

      const events: CalendarEvent[] = [];

      for (const calendar of calendars) {
        try {
          const calendarObjects = await this.client.fetchCalendarObjects({
            calendar,
            timeRange: startDate && endDate ? {
              start: startDate.toISOString(),
              end: endDate.toISOString()
            } : undefined
          });

          for (const obj of calendarObjects) {
            const parsedEvents = this.parseICS(obj.data || '');
            events.push(...parsedEvents);
          }
        } catch (calError) {
          console.warn(`カレンダー ${calendar.displayName || calendar.url} のイベント取得に失敗:`, calError);
        }
      }

      return events;
    } catch (error) {
      console.error('イベント取得エラー:', error);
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

  private parseICS(icsData: string): CalendarEvent[] {
    const events: CalendarEvent[] = [];
    
    // 簡易的なICSパーサー（実際の実装ではics-parserライブラリなどを使用することを推奨）
    const lines = icsData.split('\n');
    let currentEvent: Partial<CalendarEvent> = {};
    let inVEvent = false;
    
    for (let line of lines) {
      line = line.trim();
      
      if (line === 'BEGIN:VEVENT') {
        inVEvent = true;
        currentEvent = {};
      } else if (line === 'END:VEVENT') {
        if (currentEvent.id && currentEvent.title && currentEvent.startTime && currentEvent.endTime) {
          events.push(currentEvent as CalendarEvent);
        }
        inVEvent = false;
      } else if (inVEvent) {
        if (line.startsWith('UID:')) {
          currentEvent.id = line.substring(4);
        } else if (line.startsWith('SUMMARY:')) {
          currentEvent.title = line.substring(8);
        } else if (line.startsWith('DESCRIPTION:')) {
          currentEvent.description = line.substring(12);
        } else if (line.startsWith('LOCATION:')) {
          currentEvent.location = line.substring(9);
        } else if (line.startsWith('DTSTART')) {
          const dateStr = this.extractDateFromLine(line);
          currentEvent.startTime = this.parseICSDate(dateStr);
          currentEvent.isAllDay = line.includes('VALUE=DATE');
        } else if (line.startsWith('DTEND')) {
          const dateStr = this.extractDateFromLine(line);
          currentEvent.endTime = this.parseICSDate(dateStr);
        }
      }
    }
    
    return events;
  }

  private extractDateFromLine(line: string): string {
    const colonIndex = line.indexOf(':');
    return colonIndex !== -1 ? line.substring(colonIndex + 1) : '';
  }

  private parseICSDate(dateStr: string): Date {
    // ICS日付形式をパース（YYYYMMDDTHHMMSSZ形式など）
    if (!dateStr) return new Date();
    
    if (dateStr.length === 8) {
      // YYYYMMDD形式（終日イベント）
      const year = parseInt(dateStr.substring(0, 4));
      const month = parseInt(dateStr.substring(4, 6)) - 1; // 0ベース
      const day = parseInt(dateStr.substring(6, 8));
      return new Date(year, month, day);
    } else if (dateStr.includes('T')) {
      // YYYYMMDDTHHMMSS形式
      const datePart = dateStr.split('T')[0];
      const timePart = dateStr.split('T')[1].replace('Z', '');
      
      const year = parseInt(datePart.substring(0, 4));
      const month = parseInt(datePart.substring(4, 6)) - 1;
      const day = parseInt(datePart.substring(6, 8));
      const hour = parseInt(timePart.substring(0, 2));
      const minute = parseInt(timePart.substring(2, 4));
      const second = parseInt(timePart.substring(4, 6));
      
      const date = new Date(year, month, day, hour, minute, second);
      
      // UTC時間の場合は調整
      if (dateStr.endsWith('Z')) {
        return new Date(date.getTime() + date.getTimezoneOffset() * 60000);
      }
      
      return date;
    }
    
    return new Date(dateStr);
  }
}