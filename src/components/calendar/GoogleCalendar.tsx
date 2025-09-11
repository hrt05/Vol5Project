// GoogleCalendar.tsx
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';

// Session型を拡張してaccessTokenを含める
interface ExtendedSession {
  accessToken?: string;
  user?: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
  expires: string;
}
import { useRouter } from 'next/navigation';
import { CalendarEvent, FreeTimeSlot, CalendarEventResource } from '@/types/calendar';
import { CATEGORY_COLORS } from '@/constants/calendar';
import { useGoogleAuth } from '@/hooks/useGoogleAuth';
import { useGeminiAdvice } from '@/hooks/useGeminiAdvice';
import { useUserPreferences } from '@/hooks/useUserPreferences';
import { useCalendarLogic } from '@/hooks/useCalendarLogic';
import CalendarSection from './CalendarSection';
import AIAdviceSection from './AIAdviceSection';
import { ArrowLeft, Share2, X, Mail, Users, MessageCircle, Calendar } from 'lucide-react';
import styles from './GoogleCalendar.module.css';

const GoogleCalendar: React.FC = () => {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [freeTimeSlots, setFreeTimeSlots] = useState<FreeTimeSlot[]>([]);
  const [showPreferences, setShowPreferences] = useState<boolean>(false);
  const [addingToCalendar, setAddingToCalendar] = useState<string | null>(null);
  const [showSyncDialog, setShowSyncDialog] = useState<boolean>(false);
  const [syncGroups, setSyncGroups] = useState<Array<{id: string; name: string}>>([]);
  const [selectedSyncGroup, setSelectedSyncGroup] = useState<string>('');

  // プロバイダー情報を取得
  const provider = (session as any)?.provider || 'google';

  // 認証チェック
  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/?error=authentication_required');
    } else if (status === 'authenticated' && session && !(session as ExtendedSession).accessToken) {
      router.push('/?error=token_expired');
    }
  }, [status, router, session]);

  const {
    isSignedIn,
    loading,
    error: authError,
    setError: setAuthError,
    initializeGapi,
    fetchMonthEvents,
  } = useGoogleAuth();

  const {
    geminiAdvice,
    loadingAdvice,
    error: geminiError,
    diversityMode,
    setError: setGeminiError,
    setDiversityMode,
    getAdviceFromGemini,
  } = useGeminiAdvice();

  const {
    userPreferences,
    loadUserPreferences,
    handleSuggestionFeedback,
  } = useUserPreferences();

  const {
    calculateFreeTimeSlots,
    getTimeOfDay,
    formatTime,
    formatDate,
  } = useCalendarLogic();

  const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const GEMINI_API_KEY = process.env.NEXT_PUBLIC_GEMINI_API_KEY;

  useEffect(() => {
    const initialize = async () => {
      if (!CLIENT_ID) {
        setAuthError('CLIENT_IDが設定されていません。');
        return;
      }
      if (!GEMINI_API_KEY) {
        setGeminiError('GEMINI_API_KEYが設定されていません。');
        return;
      }
      await initializeGapi();
      loadUserPreferences();
    };
    initialize();
  }, [CLIENT_ID, GEMINI_API_KEY, initializeGapi, loadUserPreferences, setAuthError, setGeminiError]);

  // セッションのaccessTokenを分離して依存関係を明確にする
  const sessionAccessToken = (session as ExtendedSession)?.accessToken;

  const handleFetchEvents = useCallback(async () => {
    try {
      console.log('統合カレンダーイベント取得開始...');
      
      // 統合カレンダーAPIを使用
      const response = await fetch('/api/calendar/events');
      if (!response.ok) {
        throw new Error(`カレンダーAPI error: ${response.statusText}`);
      }
      
      const data = await response.json();
      console.log('統合カレンダーイベント取得成功:', { count: data.events?.length || 0 });
      
      // 統合カレンダーイベントを既存形式に変換
      const unifiedEvents = data.events || [];
      const convertedEvents = unifiedEvents.map((event: any) => ({
        id: event.id,
        summary: event.title,
        description: event.description,
        start: {
          dateTime: event.isAllDay ? undefined : new Date(event.startTime).toISOString(),
          date: event.isAllDay ? new Date(event.startTime).toISOString().split('T')[0] : undefined,
        },
        end: {
          dateTime: event.isAllDay ? undefined : new Date(event.endTime).toISOString(),
          date: event.isAllDay ? new Date(event.endTime).toISOString().split('T')[0] : undefined,
        },
        location: event.location,
        source: event.source, // 'google' または 'apple'
      }));
      
      setEvents(convertedEvents);
      
      const freeSlots = calculateFreeTimeSlots(convertedEvents);
      setFreeTimeSlots(freeSlots);
    } catch (error) {
      console.error('統合カレンダー取得エラー:', error);
      setAuthError(error instanceof Error ? error.message : 'エラーが発生しました');
    }
  }, [calculateFreeTimeSlots, setAuthError]);

  // ログイン後に自動でカレンダーイベントを取得
  useEffect(() => {
    if (status === 'authenticated' && session) {
      console.log('認証済み - 統合カレンダーイベント取得開始');
      handleFetchEvents();
    }
  }, [status, session, handleFetchEvents]);

  const handleGetAdvice = () => {
    setDiversityMode(false);
    getAdviceFromGemini(freeTimeSlots, userPreferences, false);
  };

  const handleGetDiverseAdvice = () => {
    setDiversityMode(true);
    getAdviceFromGemini(freeTimeSlots, userPreferences, true);
  };

  const handleBackToHome = () => {
    router.push('/');
  };

  const quickActions = [
    {
      icon: <Mail className={styles.actionIcon} />,
      title: 'Gmail',
      href: '/mail',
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

  const getCategoryColor = (category: string): string => {
    return CATEGORY_COLORS[category] || '7';
  };

  const addSuggestionToCalendar = async (
    suggestion: { title: string; description: string; category: string; estimatedTime: string }, 
    slot: FreeTimeSlot
  ) => {
    if (!window.gapi || !window.gapi.client || !window.gapi.client.calendar) {
      setAuthError('Calendar APIが初期化されていません');
      return;
    }

    const suggestionId = `${suggestion.title}-${Date.now()}`;
    setAddingToCalendar(suggestionId);

    try {
      // 提案の時間を計算（デフォルトは30分）
      const duration = parseInt(suggestion.estimatedTime) || 30;
      const endTime = new Date(slot.start.getTime() + duration * 60000);
      
      // 空き時間を超えないように調整
      const actualEndTime = endTime > slot.end ? slot.end : endTime;

      const event: CalendarEventResource = {
        summary: `💡 ${suggestion.title}`,
        description: `${suggestion.description}\n\nカテゴリー: ${suggestion.category}\nAIによる提案`,
        start: {
          dateTime: slot.start.toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        end: {
          dateTime: actualEndTime.toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        colorId: getCategoryColor(suggestion.category),
      };

      const response = await window.gapi.client.calendar.events.insert({
        calendarId: 'primary',
        resource: event,
      });

      if (response.status === 200) {
        // 成功フィードバックを自動的に記録
        handleSuggestionFeedback(suggestionId, 'positive', suggestion.category, getTimeOfDay(slot.start));
        
        // カレンダーを更新
        handleFetchEvents();
        
        alert('カレンダーに追加されました！');
      }
    } catch (error) {
      console.error('カレンダー追加エラー:', error);
      setAuthError('カレンダーへの追加に失敗しました');
    } finally {
      setAddingToCalendar(null);
    }
  };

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

  const handleSyncToGroups = async () => {
    if (!selectedSyncGroup || events.length === 0) return;

    try {
      const response = await fetch('/api/calendar/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          events,
          groupId: selectedSyncGroup
        }),
      });

      if (response.ok) {
        const data = await response.json();
        alert(`${data.successCount}/${data.totalEvents} イベントが同期されました`);
        setShowSyncDialog(false);
      } else {
        setAuthError('グループへの同期に失敗しました');
      }
    } catch (error) {
      console.error('同期エラー:', error);
      setAuthError('同期中にエラーが発生しました');
    }
  };

  const combinedError = authError || geminiError;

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
      <div className={styles.pageHeader}>
        <div className={styles.headerContent}>
          <button onClick={handleBackToHome} className={styles.backButton}>
            <ArrowLeft style={{ width: '16px', height: '16px' }} />
            ダッシュボード
          </button>
          <div className={styles.headerTitle}>
            <Calendar className={styles.titleIcon} />
            <div>
              <h1 className={styles.pageTitle}>カレンダー</h1>
              <p className={styles.subtitle}>スケジュール管理</p>
            </div>
          </div>
        </div>
      </div>

      {/* ナビゲーションバー */}
      <div className={styles.navigationBar}>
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
        <div className={styles.activeNavItem}>
          <Calendar className={styles.navIcon} />
          <span className={styles.navText}>カレンダー</span>
        </div>
      </div>
      
      {/* グループ同期ボタンを上部に移動 */}
      {isSignedIn && events.length > 0 && (
        <div className={styles.syncSection}>
          <button
            onClick={() => {
              setShowSyncDialog(true);
              fetchGroups();
            }}
            className={styles.syncButton}
          >
            <Share2 size={18} />
            <span>グループに同期</span>
          </button>
        </div>
      )}
      
      <div className={styles.grid}>
        <CalendarSection
          events={events}
          loading={loading}
          error={combinedError}
          isSignedIn={isSignedIn}
          userPreferences={userPreferences}
          showPreferences={showPreferences}
          onTogglePreferences={() => setShowPreferences(!showPreferences)}
          onRefreshEvents={handleFetchEvents}
          formatTime={formatTime}
          formatDate={formatDate}
          provider={provider}
        />

        <AIAdviceSection
          freeTimeSlots={freeTimeSlots}
          geminiAdvice={geminiAdvice}
          loadingAdvice={loadingAdvice}
          isSignedIn={isSignedIn}
          userPreferences={userPreferences}
          addingToCalendar={addingToCalendar}
          diversityMode={diversityMode}
          onGetAdvice={handleGetAdvice}
          onGetDiverseAdvice={handleGetDiverseAdvice}
          onSuggestionFeedback={handleSuggestionFeedback}
          onAddToCalendar={addSuggestionToCalendar}
          getTimeOfDay={getTimeOfDay}
        />
      </div>

      {showSyncDialog && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>グループにカレンダーを同期</h3>
              <button
                onClick={() => setShowSyncDialog(false)}
                className={styles.modalCloseButton}
              >
                <X size={20} />
              </button>
            </div>
            
            <div className={styles.modalBody}>
              <div className={styles.selectGroup}>
                <label className={styles.selectLabel}>
                  同期先グループを選択
                </label>
                <select
                  value={selectedSyncGroup}
                  onChange={(e) => setSelectedSyncGroup(e.target.value)}
                  className={styles.selectInput}
                >
                  <option value="">グループを選択してください</option>
                  {syncGroups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
              </div>
              
              <div className={styles.syncInfo}>
                <p className={styles.syncInfoText}>
                  {events.length}件のイベントが同期されます
                </p>
              </div>
            </div>
            
            <div className={styles.modalFooter}>
              <button
                onClick={() => setShowSyncDialog(false)}
                className={styles.modalCancelButton}
              >
                キャンセル
              </button>
              <button
                onClick={handleSyncToGroups}
                disabled={!selectedSyncGroup}
                className={styles.modalSyncButton}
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

export default GoogleCalendar;