// GoogleCalendar.tsx
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { CalendarEvent, FreeTimeSlot, CalendarEventResource } from '@/types/calendar';
import { CATEGORY_COLORS } from '@/constants/calendar';
import { useCalendarAuth } from '@/hooks/useCalendarAuth';
import { useGeminiAdvice } from '@/hooks/useGeminiAdvice';
import { useUserPreferences } from '@/hooks/useUserPreferences';
import { useCalendarLogic } from '@/hooks/useCalendarLogic';
import { useProviderAuth } from '@/hooks/useProviderAuth';
import CalendarSection from './CalendarSection';
import AIAdviceSection from './AIAdviceSection';
import { CalendarPageActions } from './CalendarPageActions';
import LoadingOverlay from '@/components/ui/LoadingOverlay';
import { ArrowLeft, Share2, X, Mail, Users, MessageCircle, Calendar } from 'lucide-react';
import Header from '@/components/common/Header';
import NavigationBar from '@/components/common/NavigationBar';
import styles from './GoogleCalendar.module.css';

const GoogleCalendar: React.FC = () => {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [freeTimeSlots, setFreeTimeSlots] = useState<FreeTimeSlot[]>([]);
  const [showPreferences, setShowPreferences] = useState<boolean>(false);
  const [addingToCalendar, setAddingToCalendar] = useState<string | null>(null);
  const [showSyncDialog, setShowSyncDialog] = useState<boolean>(false);
  const [syncGroups, setSyncGroups] = useState<Array<{id: string; name: string}>>([]);
  const [selectedSyncGroup, setSelectedSyncGroup] = useState<string>('');

  // プロバイダー認証統合hook使用
  const providerAuth = useProviderAuth({
    requireAuth: true,
    onError: (error) => console.error('Provider auth error:', error)
  });

  const {
    isSignedIn,
    loading,
    error: authError,
    setError: setAuthError,
    initializeGapi,
    fetchMonthEvents,
    provider,
  } = useCalendarAuth();

  // セッション情報を取得
  const { session, status } = providerAuth;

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

  // DBからイベントを取得する関数
  const fetchEventsFromDB = useCallback(async () => {
    try {
      const now = new Date();
      const startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      const endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

      const response = await fetch(`/api/calendar/user-sync?startDate=${startDate.toISOString()}&endDate=${endDate.toISOString()}`);

      if (response.ok) {
        const data = await response.json();
        const dbEvents: CalendarEvent[] = data.events.map((event: any) => ({
          id: event.googleEventId || event.caldavEventId || event.id,
          summary: event.title,
          description: event.description || '',
          start: {
            dateTime: event.isAllDay ? undefined : event.startTime,
            date: event.isAllDay ? new Date(event.startTime).toISOString().split('T')[0] : undefined,
          },
          end: {
            dateTime: event.isAllDay ? undefined : event.endTime,
            date: event.isAllDay ? new Date(event.endTime).toISOString().split('T')[0] : undefined,
          },
          location: event.location || '',
        }));

        setEvents(dbEvents);
        const freeSlots = calculateFreeTimeSlots(dbEvents);
        setFreeTimeSlots(freeSlots);
      }
    } catch (error) {
      console.error('DB取得エラー:', error);
    }
  }, [calculateFreeTimeSlots]);

  // 手動更新: APIから取得してDBに保存後、DBから再取得
  const handleFetchEvents = useCallback(async () => {
    try {
      console.log('カレンダー同期開始:', provider);

      if (provider === 'apple-caldav') {
        // Apple CalDAV: 既存APIを使用
        const now = new Date();
        const startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        const endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

        const response = await fetch(`/api/calendar/caldav-events?startDate=${startDate.toISOString()}&endDate=${endDate.toISOString()}`);

        if (response.ok) {
          // CalDAV APIはDB保存も行うので、その後DBから取得
          await fetchEventsFromDB();
        } else {
          setAuthError('Apple CalDAVイベントの取得に失敗しました');
        }
      } else {
        // Google: 個人カレンダー同期APIを使用
        const now = new Date();
        const startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        const endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

        const response = await fetch('/api/calendar/user-sync', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            startDate: startDate.toISOString(),
            endDate: endDate.toISOString(),
            maxResults: 50
          }),
        });

        if (response.ok) {
          // 同期成功後、DBから取得
          await fetchEventsFromDB();
        } else {
          setAuthError('Googleカレンダーの同期に失敗しました');
        }
      }
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'エラーが発生しました');
    }
  }, [provider, fetchEventsFromDB, setAuthError]);

  // 初回ロード時: DBからイベントを取得
  useEffect(() => {
    if (isSignedIn && status === 'authenticated') {
      fetchEventsFromDB();
    }
  }, [isSignedIn, status, fetchEventsFromDB]);

  const handleGetAdvice = () => {
    setDiversityMode(false);
    getAdviceFromGemini(freeTimeSlots, userPreferences, false);
  };

  const handleGetDiverseAdvice = () => {
    setDiversityMode(true);
    getAdviceFromGemini(freeTimeSlots, userPreferences, true);
  };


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

  return (
    <div className={styles.container}>
      <Header
        title="カレンダー"
        onGlobalSync={handleFetchEvents}
        isSyncing={loading}
      />
      <NavigationBar currentPage="calendar" />

      {/* メインコンテンツエリア */}
      <div className={styles.mainContent}>
        <LoadingOverlay
          isVisible={status === 'loading' || loading || loadingAdvice}
          message={status === 'loading' ? '認証情報を確認中...' : loadingAdvice ? 'AI提案生成中...' : 'カレンダー取得中...'}
        />

        {/* ページアクションカード */}
        {isSignedIn && (
          <CalendarPageActions
            onSync={() => {
              setShowSyncDialog(true);
              fetchGroups();
            }}
            onGetAdvice={handleGetAdvice}
            onGetDiverseAdvice={handleGetDiverseAdvice}
            hasEvents={events.length > 0}
            loadingAdvice={loadingAdvice}
          />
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
    </div>
  );
};

export default GoogleCalendar;