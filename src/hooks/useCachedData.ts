'use client';

import { useState, useCallback } from 'react';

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
   * データが古いかチェック（1時間以上経過）
   */
  const isDataStale = useCallback((lastSync: string | null): boolean => {
    if (!lastSync) return true;

    const lastSyncTime = new Date(lastSync).getTime();
    const now = Date.now();
    const oneHour = 60 * 60 * 1000;

    return (now - lastSyncTime) > oneHour;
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
        const errorText = await response.text();
        console.error('Sync failed:', response.status, errorText);
        throw new Error(`Sync failed! status: ${response.status}`);
      }

      const result = await response.json();

      if (!result.success && result.errors) {
        throw new Error(result.errors.join(', '));
      }

    } catch (err) {
      console.error('Error triggering sync:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
      throw err; // 再スロー
    } finally {
      setIsSyncing(false);
    }
  }, []);

  /**
   * DBからキャッシュデータを取得（高速）+ スマート同期
   */
  const fetchCachedData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/data/cached', {
        credentials: 'include'
      });

      // データがない場合は自動同期を実行
      if (!response.ok) {
        console.warn('Cached data not available (status:', response.status, '), triggering auto-sync');
        setIsLoading(false);
        await triggerSync({ syncEmail: true, syncCalendar: true, runAIAnalysis: false });

        // 同期後に再度キャッシュを取得
        const retryResponse = await fetch('/api/data/cached', { credentials: 'include' });
        if (!retryResponse.ok) {
          throw new Error('Failed to fetch data even after sync');
        }
        const retryData = await retryResponse.json();
        setEmails(retryData.emails || []);
        setEvents(retryData.events || []);
        setTasks(retryData.tasks || []);
        setSyncMetadata(retryData.syncMetadata || null);
        setAdvice(retryData.advice || null);
        setCounts(retryData.counts || {
          emails: 0,
          events: 0,
          tasks: 0,
          completedTasks: 0,
          taskifiedEmails: 0,
          sharedEmails: 0,
          sharedEvents: 0
        });
        return;
      }

      const data = await response.json();

      // データが存在しない、またはデータが古い（1時間以上）場合は自動同期
      const hasNoData = (!data.emails || data.emails.length === 0) &&
                        (!data.events || data.events.length === 0);
      const emailStale = isDataStale(data.syncMetadata?.lastEmailSync);
      const calendarStale = isDataStale(data.syncMetadata?.lastCalendarSync);

      if (hasNoData || (emailStale && calendarStale)) {
        console.log('Data is stale or missing (email stale:', emailStale, ', calendar stale:', calendarStale, '), triggering auto-sync');
        setIsLoading(false);
        await triggerSync({ syncEmail: true, syncCalendar: true, runAIAnalysis: false });

        // 同期後に再度キャッシュを取得
        const retryResponse = await fetch('/api/data/cached', { credentials: 'include' });
        if (retryResponse.ok) {
          const retryData = await retryResponse.json();
          setEmails(retryData.emails || []);
          setEvents(retryData.events || []);
          setTasks(retryData.tasks || []);
          setSyncMetadata(retryData.syncMetadata || null);
          setAdvice(retryData.advice || null);
          setCounts(retryData.counts || {
            emails: 0,
            events: 0,
            tasks: 0,
            completedTasks: 0,
            taskifiedEmails: 0,
            sharedEmails: 0,
            sharedEvents: 0
          });
        }
        return;
      }

      // データをセット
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
  }, [isDataStale, triggerSync]);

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
        const retryResponse = await fetch('/api/data/cached', { credentials: 'include' });
        if (retryResponse.ok) {
          const retryData = await retryResponse.json();
          setAdvice(retryData.advice || null);
        }
      } else {
        throw new Error('Advice generation failed');
      }

    } catch (err) {
      console.error('Error generating advice:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsGeneratingAdvice(false);
    }
  }, []);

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
