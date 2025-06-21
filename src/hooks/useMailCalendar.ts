'use client';

import { useState, useCallback } from 'react';
import type { TaskData } from '../types/email';
import { CalendarService } from '../services/calendarService';

export interface UseMailCalendarReturn {
  // 状態
  calendarEnabled: boolean;
  isScheduling: boolean;
  scheduledTasks: Set<string>;
  
  // アクション
  checkCalendarAccess: (token: string) => Promise<void>;
  scheduleTask: (task: TaskData, accessToken: string) => Promise<void>;
  scheduleAllTasks: (tasks: TaskData[], accessToken: string) => Promise<TaskData[]>;
  
  // セッター
  setCalendarEnabled: (enabled: boolean) => void;
  setScheduledTasks: (tasks: Set<string>) => void;
}

export const useMailCalendar = (
  onError: (error: string) => void
): UseMailCalendarReturn => {
  const [calendarEnabled, setCalendarEnabled] = useState<boolean>(false);
  const [isScheduling, setIsScheduling] = useState<boolean>(false);
  const [scheduledTasks, setScheduledTasks] = useState<Set<string>>(new Set());

  // Calendar APIアクセス確認
  const checkCalendarAccess = useCallback(async (token: string): Promise<void> => {
    try {
      const calendarService = new CalendarService(token);
      const hasAccess = await calendarService.checkCalendarAccess();
      setCalendarEnabled(hasAccess);
      if (hasAccess) {
        console.log('Google Calendar APIアクセス確認完了');
      }
    } catch (error) {
      console.error('Calendar APIアクセスチェックエラー:', error);
      setCalendarEnabled(false);
    }
  }, []);

  // 単一タスクをカレンダーに登録
  const scheduleTask = useCallback(async (task: TaskData, accessToken: string): Promise<void> => {
    if (!accessToken || !calendarEnabled) {
      onError('Calendarアクセスが有効になっていません');
      return;
    }

    if (task.isScheduled) {
      onError('このタスクは既にスケジュール済みです');
      return;
    }

    try {
      const calendarService = new CalendarService(accessToken);
      await calendarService.scheduleTask(task);
      
      setScheduledTasks(prev => new Set([...prev, task.id]));
      onError(`✅ タスク「${task.subject}」をカレンダーに登録しました`);
    } catch (error) {
      console.error('タスクスケジューリングエラー:', error);
      onError(`カレンダー登録に失敗しました: ${(error as Error).message}`);
    }
  }, [calendarEnabled, onError]);

  // 複数タスクを一括スケジュール
  const scheduleAllTasks = useCallback(async (tasks: TaskData[], accessToken: string): Promise<TaskData[]> => {
    if (!accessToken || !calendarEnabled) {
      onError('Calendarアクセスが有効になっていません');
      return tasks;
    }

    const schedulableTasks = tasks.filter(task => 
      task.deadline?.hasDeadline && 
      !task.isScheduled && 
      task.deadline.extractedDate
    );

    if (schedulableTasks.length === 0) {
      onError('スケジュール可能なタスクがありません');
      return tasks;
    }

    setIsScheduling(true);
    try {
      const calendarService = new CalendarService(accessToken);
      const updatedTasks = await calendarService.batchScheduleTasks(tasks);
      
      const newScheduledTasks = updatedTasks.filter(task => task.isScheduled).map(task => task.id);
      setScheduledTasks(new Set(newScheduledTasks));
      
      const successCount = updatedTasks.filter(task => task.isScheduled).length;
      onError(`✅ ${successCount}件のタスクをカレンダーに登録しました`);
      
      return updatedTasks;
    } catch (error) {
      console.error('一括スケジューリングエラー:', error);
      onError(`一括スケジュール登録に失敗しました: ${(error as Error).message}`);
      return tasks;
    } finally {
      setIsScheduling(false);
    }
  }, [calendarEnabled, onError]);

  return {
    // 状態
    calendarEnabled,
    isScheduling,
    scheduledTasks,
    
    // アクション
    checkCalendarAccess,
    scheduleTask,
    scheduleAllTasks,
    
    // セッター
    setCalendarEnabled,
    setScheduledTasks
  };
};