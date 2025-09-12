'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Mail, Users, Calendar, MessageCircle, ArrowLeft } from 'lucide-react';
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
  const [showMailSyncDialog, setShowMailSyncDialog] = useState<boolean>(false);
  const [syncGroups, setSyncGroups] = useState<Array<{id: string; name: string}>>([]);
  const [selectedSyncGroup, setSelectedSyncGroup] = useState<string>('');
  const [analysisCount, setAnalysisCount] = useState<number>(10);
  const [fetchCount, setFetchCount] = useState<number>(10);

  // プロバイダー判定
  const provider = (session as any)?.provider;
  const isAppleAuth = provider === 'apple-caldav';
  const mailProviderName = isAppleAuth ? 'iCloud Mail' : 'Gmail';
  
  // 認証チェック
  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/?error=authentication_required');
    } else if (status === 'authenticated' && session) {
      // Google認証の場合はaccessTokenをチェック
      // Apple認証の場合はApple CalDAV認証情報をチェック
      const hasGoogleAccess = session.accessToken;
      const hasAppleAccess = (session as any).appleCalDavEmail && (session as any).appleCalDavPassword;
      
      if (!hasGoogleAccess && !hasAppleAccess) {
        router.push('/?error=token_expired');
      }
    }
  }, [status, router, session]);
  
  // カスタムフックを使用
  const mailData = useMailData();
  const auth = useMailAuth(mailData.setError);
  
  const mailCalendar = useMailCalendar(mailData.setError);
  
  const handleBackToHome = () => {
    router.push('/');
  };

  const quickActions = [
    {
      icon: <Calendar className={styles.actionIcon} />,
      title: 'カレンダー',
      href: '/calendar',
    },
    {
      icon: <Users className={styles.actionIcon} />,
      title: 'グループ',
      href: '/groups',
    },
    {
      icon: <MessageCircle className={styles.actionIcon} />,
      title: 'Sage AI',
      href: '/sage',
    }
  ];
  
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

  // グループ取得
  const fetchGroups = async () => {
    try {
      const response = await fetch('/api/groups');
      if (response.ok) {
        const data = await response.json();
        setSyncGroups(data.groups);
      }
    } catch (error) {
      console.error('グループ取得エラー:', error);
    }
  };

  // メール同期
  const handleSyncToGroups = async () => {
    if (!selectedSyncGroup || mailData.emails.length === 0) return;

    try {
      const response = await fetch('/api/mail/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          emails: mailData.emails,
          groupId: selectedSyncGroup
        }),
      });

      if (response.ok) {
        const data = await response.json();
        alert(`${data.successCount}/${data.totalEmails} メールが同期されました`);
        setShowMailSyncDialog(false);
      } else {
        mailData.setError('グループへの同期に失敗しました');
      }
    } catch (error) {
      console.error('同期エラー:', error);
      mailData.setError('同期中にエラーが発生しました');
    }
  };

  // 認証が成功した時のコールバック
  const handleAuthSuccess = useCallback((token: string) => {
    mailCalendar.checkCalendarAccess(token);
  }, [mailCalendar]);

  // 認証を初期化
  useEffect(() => {
    auth.initialize(handleAuthSuccess);
  }, [auth, handleAuthSuccess]);

  // 認証成功後に自動でメールを取得
  useEffect(() => {
    if (auth.isAuthenticated && auth.accessToken) {
      mailData.fetchEmails(auth.accessToken, fetchCount);
    }
  }, [auth.isAuthenticated, auth.accessToken, mailData.fetchEmails, fetchCount]);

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
      {/* ヘッダー */}
      <div className={styles.header}>
        <div className={styles.headerContent}>
          <button onClick={handleBackToHome} className={styles.backButton}>
            <ArrowLeft style={{ width: '16px', height: '16px' }} />
            ダッシュボード
          </button>
          <div className={styles.headerTitle}>
            <Mail className={styles.titleIcon} />
            <div>
              <h1 className={styles.title}>{mailProviderName}</h1>
              <p className={styles.subtitle}>メール確認とAI分析</p>
            </div>
          </div>
        </div>
      </div>

      {/* ナビゲーションバー */}
      <div className={styles.navigationBar}>
        <div className={styles.activeNavItem}>
          <Mail className={styles.navIcon} />
          <span className={styles.navText}>{mailProviderName}</span>
        </div>
        {quickActions.map((action, index) => (
          <button
            key={index}
            className={styles.navButton}
            onClick={() => router.push(action.href)}
          >
            {action.icon}
            <span className={styles.navButtonText}>{action.title}</span>
          </button>
        ))}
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
          onFetchEmails={() => mailData.fetchEmails(auth.accessToken, fetchCount)}
          fetchCount={fetchCount}
          onFetchCountChange={setFetchCount}
          onAnalyzeEmails={() => mailData.analyzeEmails(analysisCount)}
          onScheduleAllTasks={handleScheduleAllTasks}
          onGroupSync={() => {
            setShowMailSyncDialog(true);
            fetchGroups();
          }}
          loading={mailData.loading}
          isAnalyzing={mailData.isAnalyzing}
          isScheduling={mailCalendar.isScheduling}
          geminiEnabled={geminiEnabled}
          calendarEnabled={mailCalendar.calendarEnabled}
          tasks={mailData.tasks}
          analysisCount={analysisCount}
          onAnalysisCountChange={setAnalysisCount}
          hasEmails={mailData.emails.length > 0}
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


      {showMailSyncDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">グループにメールを同期</h3>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                同期先グループを選択
              </label>
              <select
                value={selectedSyncGroup}
                onChange={(e) => setSelectedSyncGroup(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">グループを選択してください</option>
                {syncGroups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setShowMailSyncDialog(false)}
                className="px-4 py-2 text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50"
              >
                キャンセル
              </button>
              <button
                onClick={handleSyncToGroups}
                disabled={!selectedSyncGroup}
                className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 disabled:opacity-50"
              >
                同期実行
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Gmail;