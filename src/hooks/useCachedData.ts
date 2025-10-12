'use client';

import { useState, useEffect, useCallback } from 'react';

// 型定義
export interface CachedEmail {
  id: string;
  gmailMessageId: string;
  subject: string;
  fromEmail: string;
  fromName: string | null;
  snippet: string;
  receivedAt: string;
  priority: string;
  isTaskified: boolean;
  isSharedToGroup: boolean;
  isArchived: boolean;
}

export interface CachedEvent {
  id: string;
  googleEventId: string;
  title: string;
  description: string | null;
  startTime: string;
  endTime: string;
  location: string | null;
  isAllDay: boolean;
  color: string | null;
  isSharedToGroup: boolean;
}

export interface CachedTask {
  id: string;
  gmailMessageId: string;
  subject: string;
  fromEmail: string;
  fromName: string | null;
  snippet: string;
  receivedAt: string;
  priorityLevel: string;
  priorityLabel: string;
  hasDeadline: boolean;
  deadline: string | null;
  deadlineText: string | null;
  isOverdue: boolean;
  urgencyStatus: string;
  isScheduled: boolean;
  isCompleted: boolean;
  completedAt: string | null;
}

export interface SyncMetadata {
  lastEmailSync: string | null;
  lastCalendarSync: string | null;
  autoSyncInterval: number;
  autoSyncEnabled: boolean;
  totalEmails: number;
  totalEvents: number;
  totalTasks: number;
  sharedEmails: number;
  sharedEvents: number;
}

export interface UserAdvice {
  taskAdvice: string | null;
  lifeSupportAdvice: string | null;
  taskAdviceUpdatedAt: string | null;
  lifeSupportUpdatedAt: string | null;
  lastGeneratedAt: string | null;
  generationCount: number;
}

export interface SyncOptions {
  syncEmail?: boolean;
  syncCalendar?: boolean;
  runAIAnalysis?: boolean;
  emailCount?: number;
  analysisCount?: number;
}

export interface UseCachedDataReturn {
  // データ
  emails: CachedEmail[];
  events: CachedEvent[];
  tasks: CachedTask[];
  syncMetadata: SyncMetadata | null;
  advice: UserAdvice | null;

  // 統計
  counts: {
    emails: number;
    events: number;
    tasks: number;
    completedTasks: number;
    taskifiedEmails: number;
    sharedEmails: number;
    sharedEvents: number;
  };

  // 状態
  isLoading: boolean;
  isSyncing: boolean;
  isGeneratingAdvice: boolean;
  error: string | null;

  // アクション
  fetchCachedData: () => Promise<void>;
  triggerSync: (options?: SyncOptions) => Promise<void>;
  generateAdvice: (generateTask?: boolean, generateLife?: boolean) => Promise<void>;
  refreshData: () => Promise<void>;
}

/**
 * 共通データ取得フック
 * DBにキャッシュされたメール・カレンダー・タスクデータを取得
 */
export const useCachedData = (): UseCachedDataReturn => {
  const [emails, setEmails] = useState<CachedEmail[]>([]);
  const [events, setEvents] = useState<CachedEvent[]>([]);
  const [tasks, setTasks] = useState<CachedTask[]>([]);
  const [syncMetadata, setSyncMetadata] = useState<SyncMetadata | null>(null);
  const [advice, setAdvice] = useState<UserAdvice | null>(null);
  const [counts, setCounts] = useState({
    emails: 0,
    events: 0,
    tasks: 0,
    completedTasks: 0,
    taskifiedEmails: 0,
    sharedEmails: 0,
    sharedEvents: 0
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isGeneratingAdvice, setIsGeneratingAdvice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * DBからキャッシュデータを取得（高速）
   */
  const fetchCachedData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/data/cached', {
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();

      setEmails(data.emails || []);
      setEvents(data.events || []);
      setTasks(data.tasks || []);
      setSyncMetadata(data.syncMetadata || null);
      setAdvice(data.advice || null);
      setCounts(data.counts || {
        emails: 0,
        events: 0,
        tasks: 0,
        completedTasks: 0,
        taskifiedEmails: 0,
        sharedEmails: 0,
        sharedEvents: 0
      });

    } catch (err) {
      console.error('Error fetching cached data:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * 手動同期を実行
   */
  const triggerSync = useCallback(async (options: SyncOptions = {}) => {
    setIsSyncing(true);
    setError(null);

    try {
      const response = await fetch('/api/sync/unified', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({
          syncEmail: options.syncEmail !== false,
          syncCalendar: options.syncCalendar !== false,
          runAIAnalysis: options.runAIAnalysis || false,
          emailCount: options.emailCount || 50,
          analysisCount: options.analysisCount || 10
        })
      });

      if (!response.ok) {
        throw new Error(`Sync failed! status: ${response.status}`);
      }

      const result = await response.json();

      if (result.success) {
        // 同期成功後、キャッシュデータを再取得
        await fetchCachedData();
      } else {
        throw new Error(result.errors?.join(', ') || 'Sync failed');
      }

    } catch (err) {
      console.error('Error triggering sync:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsSyncing(false);
    }
  }, [fetchCachedData]);

  /**
   * AIアドバイス生成
   */
  const generateAdvice = useCallback(async (generateTask = true, generateLife = true) => {
    setIsGeneratingAdvice(true);
    setError(null);

    try {
      const response = await fetch('/api/advice/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({
          generateTaskAdvice: generateTask,
          generateLifeSupport: generateLife
        })
      });

      if (!response.ok) {
        throw new Error(`Advice generation failed! status: ${response.status}`);
      }

      const result = await response.json();

      if (result.success) {
        // アドバイス生成成功後、キャッシュデータを再取得
        await fetchCachedData();
      } else {
        throw new Error('Advice generation failed');
      }

    } catch (err) {
      console.error('Error generating advice:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsGeneratingAdvice(false);
    }
  }, [fetchCachedData]);

  /**
   * データ更新（fetchCachedData のエイリアス）
   */
  const refreshData = useCallback(async () => {
    await fetchCachedData();
  }, [fetchCachedData]);

  return {
    emails,
    events,
    tasks,
    syncMetadata,
    advice,
    counts,
    isLoading,
    isSyncing,
    isGeneratingAdvice,
    error,
    fetchCachedData,
    triggerSync,
    generateAdvice,
    refreshData
  };
};

export default useCachedData;
