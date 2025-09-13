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
    console.log('=== CalDAV接続 (フロントエンド・スタブモード) ===');
    console.log('🔒 CORS制限によりフロントエンドでの直接接続は不可能');
    console.log('📡 実際のCalDAV操作はサーバーサイドAPIで実行されます');
    console.log('認証情報:', { 
      email: this.email, 
      passwordLength: this.password.length,
      hasCredentials: !!(this.email && this.password)
    });

    // フロントエンドでは認証情報の存在確認のみ実行
    if (!this.email || !this.password) {
      console.error('❌ 認証情報が不足しています');
      return false;
    }

    // ダミークライアントとして空のオブジェクトを設定
    this.client = {} as DAVClient;
    
    console.log('✅ フロントエンド認証情報確認完了 - サーバーサイド処理に移行');
    return true;
  }

  async getCalendars(): Promise<DAVCalendar[]> {
    // CalDAV接続を確認・実行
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
    // CalDAV接続を確認・実行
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
    // CalDAV接続を確認・実行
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

  async createTaskEvent(task: TaskData): Promise<string> {
    console.log('📡 createTaskEvent: サーバーサイドAPI経由でタスクを作成します');
    
    // フロントエンドでは認証情報確認のみ
    if (!this.email || !this.password) {
      throw new Error('Apple認証情報が不足しています');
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

    // サーバーサイドAPIでタスクイベントを作成
    try {
      const response = await fetch('/api/debug/caldav-calendar-test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          taskTitle: task.subject,
          taskDescription: `メールから抽出されたタスク\n\n${task.snippet}\n\n優先度: ${task.priority === 'high' ? '高' : task.priority === 'medium' ? '中' : '低'}`,
          deadlineDate: deadlineDate.toISOString()
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`サーバーサイドでのタスク作成に失敗: ${errorData.error || response.statusText}`);
      }

      const result = await response.json();
      console.log('✅ サーバーサイドでタスク作成成功:', result);
      
      return result.eventId || `task-${Date.now()}`;
    } catch (error) {
      console.error('❌ サーバーサイドタスク作成エラー:', error);
      throw new Error(`タスクのカレンダー登録に失敗しました: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}