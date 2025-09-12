// src/services/calendarService.ts
import type { TaskData } from '../types/email';
import { CalDAVService } from './caldav';

export interface CalendarEvent {
  id?: string;
  summary: string;
  description?: string;
  start: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  end: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  reminders?: {
    useDefault: boolean;
    overrides?: Array<{
      method: string;
      minutes: number;
    }>;
  };
}

export class CalendarService {
  private accessToken: string;
  private baseUrl = 'https://www.googleapis.com/calendar/v3';

  constructor(accessToken: string) {
    this.accessToken = accessToken;
  }

  /**
   * Calendar APIへのアクセス権限をチェック
   */
  async checkCalendarAccess(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/calendars/primary`, {
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
      });
      return response.ok;
    } catch (error) {
      console.error('Calendar access check failed:', error);
      return false;
    }
  }

  /**
   * プライマリカレンダー情報を取得
   */
  async getPrimaryCalendar(): Promise<{ id: string; summary: string; timeZone: string }> {
    const response = await fetch(`${this.baseUrl}/calendars/primary`, {
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Calendar API error: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * タスクの期限から適切な開始時刻と終了時刻を計算
   */
  private calculateEventTimes(task: TaskData): { start: { dateTime: string; timeZone: string }; end: { dateTime: string; timeZone: string } } {
    const now = new Date();
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

    // 期限がある場合
    if (task.deadline?.extractedDate) {
      const deadlineDate = new Date(task.deadline.extractedDate);
      
      // 期限が今日以降の場合
      if (deadlineDate >= now) {
        // 期限の1時間前から30分間のイベントとして作成
        const eventStart = new Date(deadlineDate.getTime() - 60 * 60 * 1000); // 1時間前
        const eventEnd = new Date(eventStart.getTime() + 30 * 60 * 1000); // 30分間

        return {
          start: {
            dateTime: eventStart.toISOString(),
            timeZone: timeZone,
          },
          end: {
            dateTime: eventEnd.toISOString(),
            timeZone: timeZone,
          },
        };
      }
      // 期限が過去の場合は今日の適切な時間に設定
      else {
        const today = new Date();
        const workStartHour = task.priority.level === 'high' ? 9 : 10; // 緊急タスクは早い時間
        today.setHours(workStartHour, 0, 0, 0);
        
        const eventEnd = new Date(today);
        eventEnd.setHours(today.getHours() + 1); // 1時間のタスク

        return {
          start: {
            dateTime: today.toISOString(),
            timeZone: timeZone,
          },
          end: {
            dateTime: eventEnd.toISOString(),
            timeZone: timeZone,
          },
        };
      }
    }

    // 期限がない場合は優先度に応じて明日以降に配置
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    let startHour = 10; // デフォルト
    switch (task.priority.level) {
      case 'high':
        startHour = 9;
        break;
      case 'medium':
        startHour = 10;
        break;
      case 'low':
        startHour = 14;
        break;
    }

    tomorrow.setHours(startHour, 0, 0, 0);
    const eventEnd = new Date(tomorrow);
    eventEnd.setHours(startHour + 1); // 1時間のタスク

    return {
      start: {
        dateTime: tomorrow.toISOString(),
        timeZone: timeZone,
      },
      end: {
        dateTime: eventEnd.toISOString(),
        timeZone: timeZone,
      },
    };
  }

  /**
   * タスクからカレンダーイベントを作成
   */
  private createEventFromTask(task: TaskData): CalendarEvent {
    const { start, end } = this.calculateEventTimes(task);
    
    // イベントの説明を構築
    let description = `【タスク】\n${task.snippet}\n\n`;
    description += `送信者: ${task.from}\n`;
    description += `受信日時: ${task.date}\n`;
    description += `優先度: ${task.priority.label}\n`;
    
    if (task.deadline?.hasDeadline) {
      description += `期限: ${task.deadline.extractedDate}\n`;
      if (task.deadline.confidenceScore) {
        description += `期限信頼度: ${Math.round(task.deadline.confidenceScore * 100)}%\n`;
      }
    }

    if (task.geminiAnalysis) {
      description += `\n【AI分析結果】\n`;
      if (task.geminiAnalysis.description) {
        description += `内容: ${task.geminiAnalysis.description}\n`;
      }
      if (task.geminiAnalysis.suggestedAction) {
        description += `推奨アクション: ${task.geminiAnalysis.suggestedAction}\n`;
      }
      if (task.geminiAnalysis.urgencyLevel) {
        description += `緊急度: ${task.geminiAnalysis.urgencyLevel}\n`;
      }
    }

    description += `\nGmail ID: ${task.id}`;

    // リマインダー設定（優先度に応じて）
    const reminders = {
      useDefault: false,
      overrides: [
        { method: 'popup', minutes: task.priority.level === 'high' ? 15 : 30 },
      ],
    };

    // 緊急タスクには追加のリマインダー
    if (task.priority.level === 'high') {
      reminders.overrides.push({ method: 'email', minutes: 60 });
    }

    return {
      summary: `[${task.priority.label}] ${task.subject}`,
      description: description,
      start: start,
      end: end,
      reminders: reminders,
    };
  }

  /**
   * 単一のタスクをカレンダーに登録
   */
  async scheduleTask(task: TaskData): Promise<{ eventId: string; event: CalendarEvent }> {
    const event = this.createEventFromTask(task);

    const response = await fetch(`${this.baseUrl}/calendars/primary/events`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(event),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`Calendar event creation failed: ${errorData.error?.message || response.statusText}`);
    }

    const createdEvent = await response.json();
    return {
      eventId: createdEvent.id,
      event: createdEvent,
    };
  }

  /**
   * 複数のタスクを一括でカレンダーに登録
   */
  async batchScheduleTasks(tasks: TaskData[]): Promise<TaskData[]> {
    const schedulableTasks = tasks.filter(task => 
      !task.isScheduled && 
      (task.deadline?.hasDeadline || task.priority.level === 'high')
    );

    const updatedTasks = [...tasks];
    const results = await Promise.allSettled(
      schedulableTasks.map(async (task, index) => {
        try {
          // API呼び出しの間隔を空ける（レート制限対応）
          if (index > 0) {
            await new Promise(resolve => setTimeout(resolve, 500));
          }

          const { eventId, event } = await this.scheduleTask(task);
          
          // タスクリストを更新
          const taskIndex = updatedTasks.findIndex(t => t.id === task.id);
          if (taskIndex !== -1) {
            updatedTasks[taskIndex] = {
              ...updatedTasks[taskIndex],
              calendarEventId: eventId,
              calendarEvent: event,
              isScheduled: true,
              scheduledAt: new Date().toISOString(),
            };
          }

          return { success: true, task, eventId };
        } catch (error) {
          console.error(`Task scheduling failed for ${task.subject}:`, error);
          return { success: false, task, error: error as Error };
        }
      })
    );

    // 結果をログ出力
    const successful = results.filter(result => 
      result.status === 'fulfilled' && result.value.success
    ).length;
    
    const failed = results.filter(result => 
      result.status === 'rejected' || 
      (result.status === 'fulfilled' && !result.value.success)
    ).length;

    console.log(`Calendar scheduling completed: ${successful} successful, ${failed} failed`);

    return updatedTasks;
  }

  /**
   * カレンダーイベントを更新
   */
  async updateEvent(eventId: string, updates: Partial<CalendarEvent>): Promise<CalendarEvent> {
    const response = await fetch(`${this.baseUrl}/calendars/primary/events/${eventId}`, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(updates),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`Calendar event update failed: ${errorData.error?.message || response.statusText}`);
    }

    return response.json();
  }

  /**
   * カレンダーイベントを削除
   */
  async deleteEvent(eventId: string): Promise<void> {
    const response = await fetch(`${this.baseUrl}/calendars/primary/events/${eventId}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
      },
    });

    if (!response.ok && response.status !== 404) {
      const errorData = await response.json();
      throw new Error(`Calendar event deletion failed: ${errorData.error?.message || response.statusText}`);
    }
  }

  /**
   * 特定期間のイベントを取得
   */
  async getEvents(timeMin?: Date, timeMax?: Date): Promise<CalendarEvent[]> {
    const params = new URLSearchParams();
    if (timeMin) params.append('timeMin', timeMin.toISOString());
    if (timeMax) params.append('timeMax', timeMax.toISOString());
    params.append('singleEvents', 'true');
    params.append('orderBy', 'startTime');

    const response = await fetch(`${this.baseUrl}/calendars/primary/events?${params}`, {
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
      },
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`Calendar events fetch failed: ${errorData.error?.message || response.statusText}`);
    }

    const data = await response.json();
    return data.items || [];
  }
}