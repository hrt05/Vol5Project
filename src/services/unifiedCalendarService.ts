// src/services/unifiedCalendarService.ts
import type { TaskData } from '../types/email';
import { CalendarService } from './calendarService';
import { CalDAVService } from './caldav';

export interface UnifiedCalendarService {
  checkCalendarAccess(): Promise<boolean>;
  scheduleTask(task: TaskData): Promise<void>;
  batchScheduleTasks(tasks: TaskData[]): Promise<TaskData[]>;
}

export class UnifiedCalendarServiceImpl implements UnifiedCalendarService {
  private provider: 'google' | 'apple';
  private googleService?: CalendarService;
  private appleService?: CalDAVService;

  constructor(provider: 'google' | 'apple', credentials: string | { email: string; password: string }) {
    this.provider = provider;
    
    if (provider === 'google' && typeof credentials === 'string') {
      this.googleService = new CalendarService(credentials);
    } else if (provider === 'apple' && typeof credentials === 'object') {
      this.appleService = new CalDAVService(credentials.email, credentials.password);
    }
  }

  async checkCalendarAccess(): Promise<boolean> {
    try {
      if (this.provider === 'google' && this.googleService) {
        return await this.googleService.checkCalendarAccess();
      } else if (this.provider === 'apple' && this.appleService) {
        return await this.appleService.connect();
      }
      return false;
    } catch (error) {
      console.error('カレンダーアクセスチェックエラー:', error);
      return false;
    }
  }

  async scheduleTask(task: TaskData): Promise<void> {
    if (this.provider === 'google' && this.googleService) {
      await this.googleService.scheduleTask(task);
    } else if (this.provider === 'apple' && this.appleService) {
      await this.appleService.createTaskEvent(task);
    } else {
      throw new Error('カレンダーサービスが初期化されていません');
    }
  }

  async batchScheduleTasks(tasks: TaskData[]): Promise<TaskData[]> {
    if (this.provider === 'google' && this.googleService) {
      return await this.googleService.batchScheduleTasks(tasks);
    } else if (this.provider === 'apple' && this.appleService) {
      // Apple CalDAV用のバッチスケジューリング実装
      const updatedTasks = [...tasks];
      
      for (const task of updatedTasks) {
        if (task.deadline?.hasDeadline && !task.isScheduled && task.deadline.extractedDate) {
          try {
            await this.appleService.createTaskEvent(task);
            task.isScheduled = true;
          } catch (error) {
            console.error(`タスク "${task.subject}" のスケジューリングに失敗:`, error);
          }
        }
      }
      
      return updatedTasks;
    } else {
      throw new Error('カレンダーサービスが初期化されていません');
    }
  }
}

// ファクトリ関数
export function createUnifiedCalendarService(
  provider: 'google' | 'apple',
  credentials: string | { email: string; password: string }
): UnifiedCalendarService {
  return new UnifiedCalendarServiceImpl(provider, credentials);
}