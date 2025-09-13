'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Search, X, ArrowLeft, Mail, Calendar, Users, MessageSquare } from 'lucide-react';
import Header from '@/components/common/Header';
import NavigationBar from '@/components/common/NavigationBar';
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

  // ダッシュボードに戻る
  const handleBackToHome = () => {
    router.push('/');
  };

  // クイックアクション定義
  const quickActions = [
    {
      title: 'カレンダー',
      icon: <Calendar className={styles.navIcon} />,
      href: '/calendar'
    },
    {
      title: 'グループ',
      icon: <Users className={styles.navIcon} />,
      href: '/groups'
    },
    {
      title: 'Sage',
      icon: <MessageSquare className={styles.navIcon} />,
      href: '/sage'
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

  // Apple認証時のカレンダーアクセスチェック
  useEffect(() => {
    if (status === 'authenticated' && session && isAppleAuth) {
      // Apple認証の場合、独自にカレンダーアクセスチェックを実行
      console.log('🍎 Apple認証時のカレンダーアクセスチェック実行');
      mailCalendar.checkCalendarAccess('apple-token'); // Apple認証時はダミートークン
    }
  }, [status, session, isAppleAuth, mailCalendar]);

  // 認証成功後に自動でメールを取得
  useEffect(() => {
    if (auth.isAuthenticated && auth.accessToken && !mailData.loading && mailData.emails.length === 0) {
      mailData.fetchEmails(auth.accessToken, fetchCount);
    }
  }, [auth.isAuthenticated, auth.accessToken, mailData, fetchCount]);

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
          showMailSyncDialog={showMailSyncDialog}
          syncGroups={syncGroups}
          selectedSyncGroup={selectedSyncGroup}
          onSelectedSyncGroupChange={setSelectedSyncGroup}
          onCloseSyncDialog={() => setShowMailSyncDialog(false)}
          onSyncToGroups={handleSyncToGroups}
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

      {auth.isAuthenticated && (mailData.emails.length > 0 || mailData.tasks.length > 0) && (
        <div className={styles.controlsSection}>
          <div className={styles.searchSection}>
            <div className={styles.searchInputWrapper}>
              <div className={styles.searchIcon}>
                <Search className={styles.searchIconSvg} />
              </div>
              <input
                type="text"
                placeholder="メールとタスクを検索... (件名、送信者、内容)"
                value={mailData.searchQuery}
                onChange={(e) => mailData.setSearchQuery(e.target.value)}
                className={styles.searchInput}
              />
              {mailData.searchQuery && (
                <button
                  onClick={clearSearch}
                  className={styles.clearButton}
                >
                  <X className={styles.clearIcon} />
                </button>
              )}
            </div>
            {mailData.searchQuery && (
              <div className={styles.searchResults}>
                検索結果: メール {mailData.filteredEmails.length}件, タスク {mailData.filteredTasks.length}件
                {activeTab === 'tasks' && (mailData.priorityFilter !== 'all' || !mailData.showCompleted) && (
                  <span className={styles.filterApplied}>
                    (フィルター適用中)
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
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