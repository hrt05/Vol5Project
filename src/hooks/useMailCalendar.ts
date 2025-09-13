'use client';

import { useState, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import type { TaskData } from '../types/email';
import { CalendarService } from '../services/calendarService';
import { createUnifiedCalendarService } from '../services/unifiedCalendarService';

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
  const { data: session } = useSession();
  const [calendarEnabled, setCalendarEnabled] = useState<boolean>(false);
  const [isScheduling, setIsScheduling] = useState<boolean>(false);
  const [scheduledTasks, setScheduledTasks] = useState<Set<string>>(new Set());

  // Calendar APIアクセス確認
  const checkCalendarAccess = useCallback(async (token: string): Promise<void> => {
    try {
      // プロバイダー判定
      const provider = (session as any)?.provider || 'google';
      const isGoogle = provider === 'google' && token && token !== '';
      
      // Apple認証情報をセッションとローカルから取得
      const sessionAppleEmail = (session as any)?.appleCalDavEmail;
      const sessionApplePassword = (session as any)?.appleCalDavPassword;
      
      const isApple = provider === 'apple-caldav' && sessionAppleEmail && sessionApplePassword;
      
      console.log('カレンダーアクセスチェック:', { 
        provider, 
        isGoogle, 
        isApple,
        hasAppleEmail: !!sessionAppleEmail,
        hasApplePassword: !!sessionApplePassword,
        tokenLength: token?.length
      });
      
      if (isGoogle) {
        const calendarService = new CalendarService(token);
        const hasAccess = await calendarService.checkCalendarAccess();
        setCalendarEnabled(hasAccess);
        if (hasAccess) {
          console.log('✅ Google Calendar APIアクセス確認完了');
        } else {
          console.log('❌ Google Calendar APIアクセス失敗');
        }
      } else if (isApple) {
        console.log('🍎 Apple CalDAVアクセスチェック - CORS回避のためサーバーサイドで検証');
        
        // CORS回避：フロントエンドでCalDAV接続テストは行わず、
        // Apple認証情報が存在する場合は楽観的にカレンダーを有効化
        // 実際の接続テストは各API内部で実行される
        if (sessionAppleEmail && sessionApplePassword) {
          setCalendarEnabled(true);
          console.log('✅ Apple認証情報確認完了 - カレンダー機能を有効化');
        } else {
          setCalendarEnabled(false);
          console.log('❌ Apple認証情報が不足');
        }
      } else {
        console.log('⚠️ 有効な認証情報がありません:', {
          provider,
          hasToken: !!token,
          hasAppleEmail: !!sessionAppleEmail,
          hasApplePassword: !!sessionApplePassword
        });
        setCalendarEnabled(false);
      }
    } catch (error) {
      console.error('❌ Calendar APIアクセスチェックエラー:', {
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        provider: (session as any)?.provider
      });
      setCalendarEnabled(false);
    }
  }, [session]);

  // 単一タスクをカレンダーに登録
  const scheduleTask = useCallback(async (task: TaskData, accessToken: string): Promise<void> => {
    if (!calendarEnabled) {
      onError('Calendarアクセスが有効になっていません');
      return;
    }

    if (task.isScheduled) {
      onError('このタスクは既にスケジュール済みです');
      return;
    }

    try {
      const provider = (session as any)?.provider || 'google';
      
      if (provider === 'google' && accessToken) {
        const calendarService = new CalendarService(accessToken);
        await calendarService.scheduleTask(task);
      } else if (provider === 'apple-caldav') {
        const unifiedService = createUnifiedCalendarService('apple', {
          email: (session as any).appleCalDavEmail,
          password: (session as any).appleCalDavPassword
        });
        await unifiedService.scheduleTask(task);
      } else {
        throw new Error('有効な認証情報がありません');
      }
      
      setScheduledTasks(prev => new Set([...prev, task.id]));
      onError(`✅ タスク「${task.subject}」をカレンダーに登録しました`);
    } catch (error) {
      console.error('タスクスケジューリングエラー:', error);
      onError(`カレンダー登録に失敗しました: ${(error as Error).message}`);
    }
  }, [calendarEnabled, onError, session]);

  // 複数タスクを一括スケジュール
  const scheduleAllTasks = useCallback(async (tasks: TaskData[], accessToken: string): Promise<TaskData[]> => {
    if (!calendarEnabled) {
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
      const provider = (session as any)?.provider || 'google';
      let updatedTasks: TaskData[];
      
      if (provider === 'google' && accessToken) {
        const calendarService = new CalendarService(accessToken);
        updatedTasks = await calendarService.batchScheduleTasks(tasks);
      } else if (provider === 'apple-caldav') {
        const unifiedService = createUnifiedCalendarService('apple', {
          email: (session as any).appleCalDavEmail,
          password: (session as any).appleCalDavPassword
        });
        updatedTasks = await unifiedService.batchScheduleTasks(tasks);
      } else {
        throw new Error('有効な認証情報がありません');
      }
      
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
  }, [calendarEnabled, onError, session]);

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