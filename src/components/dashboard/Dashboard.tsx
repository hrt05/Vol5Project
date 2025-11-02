'use client';

import { useSession } from 'next-auth/react';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Header from '@/components/common/Header';
import NavigationBar from '@/components/common/NavigationBar';
import LoadingOverlay from '@/components/ui/LoadingOverlay';
import PageActionCard from '@/components/ui/PageActionCard';
import { useCachedData } from '@/hooks/useCachedData';
import { TodayTasksSection } from './TodayTasksSection';
import { SageAdviceCard } from './SageAdviceCard';
import { RecentEventsSection } from './RecentEventsSection';
import { RecentEmailsSection } from './RecentEmailsSection';
import styles from './Dashboard.module.css';

export default function Dashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const {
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
    generateAdvice
  } = useCachedData();

  const [completedTasksCount, setCompletedTasksCount] = useState(0);

  // 初回データ取得
  useEffect(() => {
    if (status === 'authenticated' && session) {
      fetchCachedData();
    }
  }, [status, session, fetchCachedData]);

  // アドバイス自動生成（初回のみ）
  useEffect(() => {
    if (tasks.length > 0 && events.length > 0 && !advice && !isGeneratingAdvice) {
      generateAdvice();
    }
  }, [tasks.length, events.length, advice, isGeneratingAdvice, generateAdvice]);

  // 完了タスク数をlocalStorageから読み込み
  useEffect(() => {
    try {
      const saved = localStorage.getItem('completedTasksCount');
      if (saved) {
        setCompletedTasksCount(parseInt(saved, 10) || 0);
      }
    } catch (error) {
      console.error('Error loading completed tasks count:', error);
    }
  }, []);

  // 自動同期設定
  const handleIntervalChange = async (interval: number) => {
    try {
      const response = await fetch('/api/user/sync-settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          autoSyncInterval: interval,
          autoSyncEnabled: interval > 0
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        console.error('Failed to update sync settings:', errorData);
        return;
      }

      const data = await response.json();
      console.log('Sync settings updated:', data);

      // キャッシュデータを再取得してsyncMetadataを更新
      await fetchCachedData();
    } catch (error) {
      console.error('Error updating sync interval:', error);
    }
  };

  // 手動同期
  const handleManualSync = async () => {
    await triggerSync({
      syncEmail: true,
      syncCalendar: true,
      runAIAnalysis: false
    });
  };

  // タスク完了切り替え
  const handleToggleTask = async (taskId: string) => {
    try {
      // 現在の完了状態を取得
      const currentTask = tasks.find(t => t.gmailMessageId === taskId);
      if (!currentTask) {
        console.error('Task not found:', taskId);
        return;
      }

      const newCompletedState = !currentTask.isCompleted;

      // API呼び出し
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          isCompleted: newCompletedState
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        console.error('Failed to toggle task:', errorData);
        return;
      }

      console.log('Task toggled successfully:', taskId);

      // 完了数を更新（ローカルストレージ）
      const newCount = newCompletedState
        ? completedTasksCount + 1
        : Math.max(0, completedTasksCount - 1);
      setCompletedTasksCount(newCount);
      localStorage.setItem('completedTasksCount', String(newCount));

      // キャッシュデータを再取得してタスクリストを更新
      await fetchCachedData();
    } catch (error) {
      console.error('Error toggling task:', error);
    }
  };

  // アドバイス再生成
  const handleRegenerateAdvice = async () => {
    await generateAdvice();
  };

  // 未認証
  if (!session) {
    return null;
  }

  // 最終更新時刻のフォーマット
  const formatRelativeTime = (dateString: string | null): string => {
    if (!dateString) return '未同期';

    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'たった今';
    if (diffMins < 60) return `${diffMins}分前`;

    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}時間前`;

    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}日前`;
  };

  const lastSyncTime = syncMetadata?.lastEmailSync || syncMetadata?.lastCalendarSync || null;

  return (
    <div className={styles.dashboard}>
      <Header
        onGlobalSync={handleManualSync}
        isSyncing={isSyncing}
      />
      <NavigationBar currentPage="home" />

      {/* メインコンテンツエリア */}
      <div className={styles.mainContent}>
        <LoadingOverlay
          isVisible={status !== 'authenticated' || isLoading || isSyncing}
          message={isSyncing ? '同期中...' : isLoading ? '読み込み中...' : '認証情報を確認中...'}
        />

        {/* ページアクションカード */}
        <PageActionCard>
        <div className={styles.syncInfo}>
          <span className={styles.syncLabel}>最終更新:</span>
          <span className={styles.syncTime}>{formatRelativeTime(lastSyncTime)}</span>
        </div>
        <div className={styles.syncSettings}>
          <label className={styles.syncLabel}>自動同期:</label>
          <select
            value={syncMetadata?.autoSyncInterval || 600}
            onChange={(e) => handleIntervalChange(Number(e.target.value))}
            className={styles.syncSelect}
            disabled={isSyncing}
          >
            <option value={600}>10分ごと</option>
            <option value={1800}>30分ごと</option>
            <option value={3600}>1時間ごと</option>
            <option value={10800}>3時間ごと</option>
            <option value={0}>オフ</option>
          </select>
        </div>
      </PageActionCard>

      {/* エラー表示 */}
      {error && (
        <div className={styles.errorBanner}>
          {error}
        </div>
      )}

      {/* コンテンツセクション */}
      <div className={styles.contentSections}>
        {/* 1. 今日のタスク */}
        <TodayTasksSection
          tasks={tasks}
          completedTasksCount={completedTasksCount}
          onToggleTask={handleToggleTask}
          onViewAll={() => router.push('/mail')}
        />

        {/* 2. 賢者からの提案 */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>賢者からの提案</h2>
          </div>
          <SageAdviceCard
            taskAdvice={advice?.taskAdvice || null}
            lifeSupportAdvice={advice?.lifeSupportAdvice || null}
            isGenerating={isGeneratingAdvice}
            onRegenerate={handleRegenerateAdvice}
          />
        </div>

        {/* 3. 最近の予定 */}
        <RecentEventsSection
          events={events}
          onViewAll={() => router.push('/calendar')}
        />

        {/* 4. 最近のメール */}
        <RecentEmailsSection
          emails={emails}
          onViewAll={() => router.push('/mail')}
        />
      </div>
      </div>
    </div>
  );
}
