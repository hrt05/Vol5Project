'use client';

import { useSession } from 'next-auth/react';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Header from '@/components/common/Header';
import NavigationBar from '@/components/common/NavigationBar';
import { useCachedData } from '@/hooks/useCachedData';
import { SyncControlBar } from './SyncControlBar';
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
    // TODO: SyncMetadata更新API呼び出し
    console.log('Auto sync interval changed:', interval);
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
  const handleToggleTask = (taskId: string) => {
    // TODO: タスク完了状態をDBに保存
    console.log('Toggle task:', taskId);
  };

  // アドバイス再生成
  const handleRegenerateAdvice = async () => {
    await generateAdvice();
  };

  // ローディング中
  if (status === 'loading' || isLoading) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.spinner}></div>
        <p>読み込み中...</p>
      </div>
    );
  }

  // 未認証
  if (!session) {
    return null;
  }

  return (
    <div className={styles.dashboard}>
      <Header />
      <NavigationBar currentPage="home" />

      {/* 同期コントロールバー */}
      <SyncControlBar
        autoSyncInterval={syncMetadata?.autoSyncInterval || 600}
        autoSyncEnabled={syncMetadata?.autoSyncEnabled || true}
        lastEmailSync={syncMetadata?.lastEmailSync || null}
        lastCalendarSync={syncMetadata?.lastCalendarSync || null}
        isSyncing={isSyncing}
        onIntervalChange={handleIntervalChange}
        onManualSync={handleManualSync}
      />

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
  );
}
