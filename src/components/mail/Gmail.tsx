'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Mail } from 'lucide-react';
import styles from './Gmail.module.css';
import type { TaskData } from '../../types/email';
import { useMailData } from '../../hooks/useMailData';
import { useMailCalendar } from '../../hooks/useMailCalendar';
import { useMailAuth } from '../../hooks/useMailAuth';
import {
  SearchAndFilterSection,
  EmailListSection,
  TaskListSection,
  TabSection,
  ErrorMessage
} from './sections';

const Gmail: React.FC = () => {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'emails' | 'tasks'>('emails');
  
  // 認証チェック
  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/?error=authentication_required');
    } else if (status === 'authenticated' && session && !session.accessToken) {
      router.push('/?error=token_expired');
    }
  }, [status, router, session]);
  
  // カスタムフックを使用
  const mailData = useMailData();
  const auth = useMailAuth(mailData.setError);
  
  const mailCalendar = useMailCalendar(mailData.setError);
  
  const handleBackToHome = () => {
    router.push('/');
  };
  
  const geminiEnabled = !!process.env.NEXT_PUBLIC_GEMINI_API_KEY;

  // 検索クリア
  const clearSearch = (): void => {
    mailData.setSearchQuery('');
  };

  // タスクスケジューリング
  const handleScheduleTask = async (task: TaskData): Promise<void> => {
    await mailCalendar.scheduleTask(task, auth.accessToken);
  };

  const handleScheduleAllTasks = async (): Promise<void> => {
    await mailCalendar.scheduleAllTasks(mailData.tasks, auth.accessToken);
  };

  // 認証が成功した時のコールバック
  const handleAuthSuccess = useCallback((token: string) => {
    mailCalendar.checkCalendarAccess(token);
  }, [mailCalendar]);

  // 認証を初期化
  useEffect(() => {
    auth.initialize(handleAuthSuccess);
  }, [auth, handleAuthSuccess]);

  // ローディング中の表示
  if (status === 'loading') {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.spinner}></div>
        <p>認証情報を確認中...</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <button onClick={handleBackToHome} className={styles.backButton}>
          ← ホームに戻る
        </button>
        <h1 className={styles.title}>
          <Mail className={styles.titleIcon} />
          Gmail取得システム
        </h1>
        <p className={styles.subtitle}>Gmail APIを使用してメールを取得・表示します</p>
      </div>

      <ErrorMessage 
        error={mailData.error} 
        isSuccess={mailData.error.includes('✅')} 
      />

      {auth.isAuthenticated && (
        <SearchAndFilterSection
          searchQuery={mailData.searchQuery}
          onSearchChange={mailData.setSearchQuery}
          onClearSearch={clearSearch}
          searchResults={{
            emails: mailData.filteredEmails.length,
            tasks: mailData.filteredTasks.length
          }}
          activeTab={activeTab}
          priorityFilter={mailData.priorityFilter}
          onPriorityFilterChange={mailData.setPriorityFilter}
          showCompleted={mailData.showCompleted}
          onShowCompletedChange={mailData.setShowCompleted}
          stats={{
            total: mailData.tasks.length,
            completed: mailData.completedTasks.size,
            scheduled: mailCalendar.scheduledTasks.size
          }}
          onFetchEmails={() => mailData.fetchEmails(auth.accessToken)}
          onScheduleAllTasks={handleScheduleAllTasks}
          loading={mailData.loading}
          isAnalyzing={mailData.isAnalyzing}
          isScheduling={mailCalendar.isScheduling}
          geminiEnabled={geminiEnabled}
          calendarEnabled={mailCalendar.calendarEnabled}
          tasks={mailData.tasks}
        />
      )}

      {(mailData.emails.length > 0 || mailData.tasks.length > 0) && (
        <TabSection
          activeTab={activeTab}
          onTabChange={setActiveTab}
          emailCount={mailData.searchQuery ? mailData.filteredEmails.length : mailData.emails.length}
          taskCount={mailData.searchQuery ? mailData.filteredTasks.length : mailData.tasks.length}
        />
      )}

      {activeTab === 'emails' ? (
        <EmailListSection
          emails={mailData.filteredEmails}
          loading={mailData.loading}
          searchQuery={mailData.searchQuery}
          onHighlightText={mailData.highlightText}
        />
      ) : (
        <TaskListSection
          tasks={mailData.filteredTasks}
          loading={mailData.loading}
          searchQuery={mailData.searchQuery}
          completedTasks={mailData.completedTasks}
          onToggleTaskCompletion={mailData.toggleTaskCompletion}
          onHighlightText={mailData.highlightText}
          calendarEnabled={mailCalendar.calendarEnabled}
          isScheduling={mailCalendar.isScheduling}
          onScheduleTask={handleScheduleTask}
        />
      )}
    </div>
  );
};

export default Gmail;