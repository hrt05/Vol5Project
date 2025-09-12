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
import { createUnifiedCalendarService } from '@/services/unifiedCalendarService';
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
  const isAppleAuth = provider === 'apple-caldav';

  // 認証チェック
  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/?error=authentication_required');
    } else if (status === 'authenticated' && session) {
      // Google認証またはApple認証のどちらかがあれば認証済みとみなす
      const hasGoogleAuth = !!(session as ExtendedSession).accessToken;
      const hasAppleAuth = !!((session as any)?.appleCalDavEmail && (session as any)?.appleCalDavPassword);
      
      if (!hasGoogleAuth && !hasAppleAuth) {
        router.push('/?error=token_expired');
      }
    }
  }, [status, router, session]);

  const {
    isSignedIn: isGoogleSignedIn,
    loading,
    error: authError,
    setError: setAuthError,
    initializeGapi,
    fetchMonthEvents,
  } = useGoogleAuth();

  // 統合認証状態チェック（Google または Apple）
  const hasAppleAuth = provider === 'apple-caldav' && 
    !!(session as any)?.appleCalDavEmail && 
    !!(session as any)?.appleCalDavPassword;
  
  const isSignedIn = isGoogleSignedIn || hasAppleAuth;

  console.log('統合認証状態:', {
    provider,
    isGoogleSignedIn,
    hasAppleAuth,
    isSignedIn,
    appleEmailExists: !!(session as any)?.appleCalDavEmail,
    applePasswordExists: !!(session as any)?.appleCalDavPassword
  });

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
      title: isAppleAuth ? 'iCloud Mail' : 'Gmail',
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
    const suggestionId = `${suggestion.title}-${Date.now()}`;
    setAddingToCalendar(suggestionId);

    try {
      // 提案の時間を計算（デフォルトは30分）
      const duration = parseInt(suggestion.estimatedTime) || 30;
      const endTime = new Date(slot.start.getTime() + duration * 60000);
      
      // 空き時間を超えないように調整
      const actualEndTime = endTime > slot.end ? slot.end : endTime;

      const isGoogle = provider === 'google' && session?.accessToken;
      const isApple = provider === 'apple-caldav' && (session as any)?.appleCalDavEmail && (session as any)?.appleCalDavPassword;
      
      console.log('AI提案カレンダー追加 - 認証情報確認:', {
        provider,
        isGoogle,
        isApple,
        hasAccessToken: !!(session as any)?.accessToken,
        hasAppleEmail: !!(session as any)?.appleCalDavEmail,
        hasApplePassword: !!(session as any)?.appleCalDavPassword,
        sessionKeys: session ? Object.keys(session) : [],
      });
      
      if (isGoogle) {
        // Google Calendar APIを使用
        if (!window.gapi || !window.gapi.client || !window.gapi.client.calendar) {
          setAuthError('Calendar APIが初期化されていません');
          return;
        }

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
          // 成功処理
          handleSuggestionFeedback(suggestionId, 'positive', suggestion.category, getTimeOfDay(slot.start));
          handleFetchEvents();
          alert('カレンダーに追加されました！');
        }
        
      } else if (isApple) {
        // Apple CalDAV - APIエンドポイント使用
        console.log('Apple CalDAV API経由でイベント作成開始...');
        
        const caldavEvent = {
          title: `💡 ${suggestion.title}`,
          description: `${suggestion.description}\n\nカテゴリー: ${suggestion.category}\nAIによる提案`,
          startTime: slot.start.toISOString(),
          endTime: actualEndTime.toISOString(),
          isAllDay: false
        };

        console.log('CalDAV API呼び出し - イベントデータ:', caldavEvent);

        try {
          const response = await fetch('/api/calendar/caldav-event', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(caldavEvent),
          });

          console.log('CalDAV API応答ステータス:', response.status);

          if (!response.ok) {
            const errorData = await response.json();
            console.error('CalDAV API エラーレスポンス:', errorData);
            throw new Error(errorData.details || errorData.error || 'CalDAV API呼び出し失敗');
          }

          const result = await response.json();
          console.log('CalDAV API成功レスポンス:', result);

          // 成功処理
          handleSuggestionFeedback(suggestionId, 'positive', suggestion.category, getTimeOfDay(slot.start));
          handleFetchEvents();
          alert(`iCloudカレンダー「${result.calendarName || 'カレンダー'}」に追加されました！`);

        } catch (apiError) {
          console.error('CalDAV API呼び出しエラー:', apiError);
          setAuthError(`iCloudカレンダー追加に失敗しました: ${(apiError as Error).message}`);
          return;
        }
        
      } else {
        setAuthError('有効な認証情報がありません');
        return;
      }
      
    } catch (error) {
      console.error('カレンダー追加エラー:', error);
      setAuthError(`カレンダー追加に失敗しました: ${(error as Error).message}`);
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