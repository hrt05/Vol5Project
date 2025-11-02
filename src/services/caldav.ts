import { createDAVClient } from 'tsdav';
import type { DAVClient, DAVCalendar, DAVCalendarObject } from 'tsdav';
import type { TaskData } from '../types/email';

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  startTime: Date;
  endTime: Date;
  location?: string;
  isAllDay: boolean;
}

export class CalDAVService {
  private client: DAVClient | null = null;
  private email: string;
  private password: string;

  constructor(email: string, password: string) {
    this.email = email;
    this.password = password;
  }

  async connect(): Promise<boolean> {
    try {
      console.log('=== CalDAV接続開始 ===');
      console.log('接続パラメータ:', {
        email: this.email,
        serverUrl: 'https://caldav.icloud.com',
        passwordLength: this.password.length,
        passwordFirst4: this.password.substring(0, 4) + '****'
      });

      // Step 1: まず基本的なHTTP認証をテスト
      const authHeader = `Basic ${Buffer.from(`${this.email}:${this.password}`).toString('base64')}`;
      console.log('Step 1: Basic認証テスト中...');

      try {
        const response = await fetch('https://caldav.icloud.com/', {
          method: 'OPTIONS',
          headers: {
            'Authorization': authHeader,
            'User-Agent': 'Vol5Project-CalDAV/1.0',
          }
        });
        console.log('HTTP認証テスト結果:', {
          status: response.status,
          statusText: response.statusText,
          headers: Object.fromEntries(response.headers.entries())
        });

        if (response.status === 401) {
          console.error('HTTP認証失敗: 認証情報が無効です');
          return false;
        }
      } catch (httpError) {
        console.error('HTTP認証テストエラー:', httpError);
        return false;
      }

      // Step 2: tsdavクライアント作成
      console.log('Step 2: tsdavクライアント作成中...');
      try {
        this.client = await createDAVClient({
          serverUrl: 'https://caldav.icloud.com',
          credentials: {
            username: this.email,
            password: this.password,
          },
          authMethod: 'Basic',
          defaultAccountType: 'caldav',
        }) as unknown as DAVClient;
        console.log('tsdavクライアント作成成功');
      } catch (clientError) {
        console.error('tsdavクライアント作成エラー:', clientError);
        throw clientError;
      }

      // Step 3: カレンダー一覧取得テスト
      console.log('Step 3: カレンダー一覧取得テスト中...');
      try {
        if (!this.client) {
          throw new Error('CalDAVクライアントが初期化されていません');
        }
        const testCalendars = await this.client.fetchCalendars();
        console.log('カレンダー一覧取得成功:', {
          count: testCalendars?.length || 0,
          calendars: testCalendars?.map(c => ({ displayName: c.displayName, url: c.url })) || []
        });
      } catch (calendarError) {
        console.error('カレンダー一覧取得エラー:', calendarError);
        throw calendarError;
      }

      console.log('=== CalDAV接続完了 ===');
      return true;
    } catch (error) {
      console.error('=== CalDAV接続エラー詳細 ===', {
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
      throw new Error('CalDAVクライアントが初期化されていません');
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
      throw new Error('CalDAVクライアントが初期化されていません');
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

  async createEvent(calendarUrl: string, event: Omit<CalendarEvent, 'id'>): Promise<string> {
    if (!this.client) {
      throw new Error('CalDAVクライアントが初期化されていません');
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

  async updateEvent(eventUrl: string, event: Partial<Omit<CalendarEvent, 'id'>>): Promise<void> {
    if (!this.client) {
      throw new Error('CalDAVクライアントが初期化されていません');
    }

    try {
      // 既存のイベントを取得
      const calendarObject = await this.client.fetchCalendarObjects({
        calendar: { url: eventUrl.substring(0, eventUrl.lastIndexOf('/')) } as DAVCalendar,
        objectUrls: [eventUrl]
      });

      if (!calendarObject || calendarObject.length === 0) {
        throw new Error('イベントが見つかりません');
      }

      const existingICS = calendarObject[0].data || '';
      const updatedICS = this.updateICS(existingICS, event);

      await this.client.updateCalendarObject({
        calendarObject: {
          url: eventUrl,
          data: updatedICS,
          etag: calendarObject[0].etag
        }
      });

      console.log('イベント更新成功:', eventUrl);
    } catch (error) {
      console.error('イベント更新エラー:', error);
      throw error;
    }
  }

  async deleteEvent(eventUrl: string): Promise<void> {
    if (!this.client) {
      throw new Error('CalDAVクライアントが初期化されていません');
    }

    try {
      await this.client.deleteCalendarObject({
        calendarObject: {
          url: eventUrl
        }
      });

      console.log('イベント削除成功:', eventUrl);
    } catch (error) {
      console.error('イベント削除エラー:', error);
      throw error;
    }
  }

  private updateICS(existingICS: string, updates: Partial<Omit<CalendarEvent, 'id'>>): string {
    let lines = existingICS.split(/\r?\n/);
    const updatedLines: string[] = [];

    const formatDate = (date: Date, isAllDay = false): string => {
      if (isAllDay) {
        return date.toISOString().split('T')[0].replace(/-/g, '');
      }
      return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    };

    let inVEvent = false;
    let hasUpdatedTitle = false;
    let hasUpdatedDescription = false;
    let hasUpdatedLocation = false;
    let hasUpdatedStart = false;
    let hasUpdatedEnd = false;

    for (let line of lines) {
      let updatedLine = line;

      if (line.trim() === 'BEGIN:VEVENT') {
        inVEvent = true;
      } else if (line.trim() === 'END:VEVENT') {
        // 未更新のフィールドを追加
        if (inVEvent && updates.title && !hasUpdatedTitle) {
          updatedLines.push(`SUMMARY:${updates.title}`);
        }
        if (inVEvent && updates.description !== undefined && !hasUpdatedDescription) {
          updatedLines.push(`DESCRIPTION:${updates.description}`);
        }
        if (inVEvent && updates.location !== undefined && !hasUpdatedLocation) {
          updatedLines.push(`LOCATION:${updates.location}`);
        }
        inVEvent = false;
      } else if (inVEvent) {
        if (line.startsWith('SUMMARY:') && updates.title !== undefined) {
          updatedLine = `SUMMARY:${updates.title}`;
          hasUpdatedTitle = true;
        } else if (line.startsWith('DESCRIPTION:') && updates.description !== undefined) {
          updatedLine = `DESCRIPTION:${updates.description}`;
          hasUpdatedDescription = true;
        } else if (line.startsWith('LOCATION:') && updates.location !== undefined) {
          updatedLine = `LOCATION:${updates.location}`;
          hasUpdatedLocation = true;
        } else if (line.startsWith('DTSTART') && updates.startTime !== undefined) {
          const isAllDay = updates.isAllDay !== undefined ? updates.isAllDay : line.includes('VALUE=DATE');
          updatedLine = `DTSTART${isAllDay ? ';VALUE=DATE' : ''}:${formatDate(updates.startTime, isAllDay)}`;
          hasUpdatedStart = true;
        } else if (line.startsWith('DTEND') && updates.endTime !== undefined) {
          const isAllDay = updates.isAllDay !== undefined ? updates.isAllDay : line.includes('VALUE=DATE');
          updatedLine = `DTEND${isAllDay ? ';VALUE=DATE' : ''}:${formatDate(updates.endTime, isAllDay)}`;
          hasUpdatedEnd = true;
        }
      }

      updatedLines.push(updatedLine);
    }

    return updatedLines.join('\r\n');
  }

  async createTaskEvent(task: TaskData): Promise<string> {
    // CalDAV接続を確認・実行
    if (!this.client) {
      console.log('🔗 CalDAV接続を開始します...');
      const connected = await this.connect();
      if (!connected) {
        throw new Error('CalDAV接続に失敗しました。認証情報を確認してください。');
      }
    }

    const calendars = await this.getCalendars();
    const primaryCalendar = calendars[0]; // 最初のカレンダーを使用

    if (!primaryCalendar) {
      throw new Error('利用可能なカレンダーがありません');
    }

    // 締切日を決定（優先順位：抽出日 > 現在時刻+24時間）
    let deadlineDate: Date;

    if (task.deadline?.extractedDate) {
      deadlineDate = new Date(task.deadline.extractedDate);
      console.log('📅 抽出された締切日を使用:', deadlineDate);
    } else {
      // デフォルト：24時間後を締切として設定
      deadlineDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
      console.log('📅 デフォルト締切日を設定（24時間後）:', deadlineDate);
    }

    // 締切日の1時間前に1時間のイベントとして作成
    const startTime = new Date(deadlineDate.getTime() - 60 * 60 * 1000); // 1時間前
    const endTime = new Date(deadlineDate.getTime()); // 締切時刻

    // 優先度の文字列を取得
    const priorityText = typeof task.priority === 'string'
      ? (task.priority === 'high' ? '高' : task.priority === 'medium' ? '中' : '低')
      : '中';

    const event: Omit<CalendarEvent, 'id'> = {
      title: `[タスク] ${task.subject}`,
      description: `メールから抽出されたタスク\n\n${task.snippet}\n\n優先度: ${priorityText}\n締切: ${task.deadline?.originalText || 'デフォルト設定（24時間後）'}`,
      startTime,
      endTime,
      isAllDay: false
    };

    return await this.createEvent(primaryCalendar.url, event);
  }
}
