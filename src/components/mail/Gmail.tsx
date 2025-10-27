'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Search, X } from 'lucide-react';
import Header from '@/components/common/Header';
import NavigationBar from '@/components/common/NavigationBar';
import LoadingOverlay from '@/components/ui/LoadingOverlay';
import { MailPageActions } from './MailPageActions';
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
  const [hasLoadedTasks, setHasLoadedTasks] = useState<boolean>(false);

  // 認証チェック（プロバイダー別）
  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/?error=authentication_required');
    } else if (status === 'authenticated' && session) {
      const provider = (session as any).provider;
      // Googleプロバイダーの場合のみaccessTokenをチェック
      if (provider === 'google' && !session.accessToken) {
        router.push('/?error=token_expired');
      }
      // Apple CalDAVプロバイダーの場合はメール機能が使えないため表示のみ
    }
  }, [status, router, session]);
  
  // カスタムフックを使用
  const mailData = useMailData();
  const auth = useMailAuth(mailData.setError);
  
  const mailCalendar = useMailCalendar(mailData.setError);
  

  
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

  // 認証成功後に自動でメールを取得（プロバイダー別）
  useEffect(() => {
    if (auth.isAuthenticated && !mailData.loading && mailData.emails.length === 0) {
      // Googleユーザーの場合はaccessTokenをチェック
      if (auth.isGoogleProvider && auth.accessToken) {
        mailData.fetchEmails(auth.accessToken, fetchCount, auth.provider);
      }
      // Apple CalDAVユーザーの場合はaccessTokenなしでメール取得
      else if (!auth.isGoogleProvider) {
        mailData.fetchEmails('', fetchCount, auth.provider);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.isAuthenticated, auth.accessToken, auth.provider, fetchCount]);

  // 認証成功後にDBからタスクを読み込み
  useEffect(() => {
    if (auth.isAuthenticated && !hasLoadedTasks && mailData.tasks.length === 0) {
      setHasLoadedTasks(true);
      mailData.loadTasksFromDB();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.isAuthenticated, hasLoadedTasks]);

  // メール再取得ハンドラー（プロバイダー別）
  const handleRefreshMail = () => {
    if (auth.isGoogleProvider && auth.accessToken) {
      mailData.fetchEmails(auth.accessToken, fetchCount, auth.provider);
    } else if (!auth.isGoogleProvider) {
      mailData.fetchEmails('', fetchCount, auth.provider);
    }
  };

  return (
    <div className={styles.container}>
      <Header
        title="メール"
        onGlobalSync={handleRefreshMail}
        isSyncing={mailData.loading}
      />

      <NavigationBar currentPage="mail" />

      {/* メインコンテンツエリア */}
      <div className={styles.mainContent}>
        <LoadingOverlay
          isVisible={status === 'loading' || mailData.loading || mailData.isAnalyzing}
          message={status === 'loading' ? '認証情報を確認中...' : mailData.isAnalyzing ? 'AI分析中...' : 'メール取得中...'}
        />

      <ErrorMessage
        error={mailData.error}
        isSuccess={mailData.error.includes('✅')}
      />

      {auth.isAuthenticated && (
        <MailPageActions
          onFetchEmails={handleRefreshMail}
          fetchCount={fetchCount}
          onFetchCountChange={setFetchCount}
          onAnalyzeEmails={() => mailData.analyzeEmails(analysisCount)}
          analysisCount={analysisCount}
          onAnalysisCountChange={setAnalysisCount}
          onGroupSync={() => {
            setShowMailSyncDialog(true);
            fetchGroups();
          }}
          onLoadSavedTasks={() => {
            mailData.loadTasksFromDB();
            mailData.setError('✅ 保存済みタスクを読み込みました');
          }}
          loading={mailData.loading}
          isAnalyzing={mailData.isAnalyzing}
          geminiEnabled={geminiEnabled}
          hasEmails={mailData.emails.length > 0}
        />
      )}

      {/* グループ同期ダイアログ */}
      {showMailSyncDialog && (
        <div className={styles.groupSyncDialogOverlay} onClick={() => setShowMailSyncDialog(false)}>
          <div className={styles.groupSyncDialog} onClick={(e) => e.stopPropagation()}>
            <div className={styles.groupSyncDialogContent}>
              <h3 className={styles.groupSyncDialogTitle}>グループに同期</h3>
              <div className={styles.groupSyncDialogBody}>
                <label className={styles.groupSyncLabel}>同期先グループ</label>
                <select
                  value={selectedSyncGroup}
                  onChange={(e) => setSelectedSyncGroup(e.target.value)}
                  className={styles.groupSyncSelect}
                >
                  <option value="">グループを選択</option>
                  {syncGroups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.groupSyncDialogActions}>
                <button onClick={() => setShowMailSyncDialog(false)} className={styles.groupSyncCancelButton}>
                  キャンセル
                </button>
                <button
                  onClick={handleSyncToGroups}
                  disabled={!selectedSyncGroup}
                  className={styles.groupSyncExecuteButton}
                >
                  同期
                </button>
              </div>
            </div>
          </div>
        </div>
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
    </div>
  );
};

export default Gmail;