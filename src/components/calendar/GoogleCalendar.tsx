'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { CalendarEvent, FreeTimeSlot, CalendarEventResource } from '@/types/calendar';
import { CATEGORY_COLORS } from '@/constants/calendar';
import { useGoogleAuth } from '@/hooks/useGoogleAuth';
import { useGeminiAdvice } from '@/hooks/useGeminiAdvice';
import { useUserPreferences } from '@/hooks/useUserPreferences';
import { useCalendarLogic } from '@/hooks/useCalendarLogic';
import CalendarSection from './CalendarSection';
import AIAdviceSection from './AIAdviceSection';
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

  // 認証チェック
  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/?error=authentication_required');
    } else if (status === 'authenticated' && session && !session.accessToken) {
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
    setError: setGeminiError,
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

  const handleFetchEvents = async () => {
    try {
      console.log('アクセストークン確認:', session?.accessToken ? 'あり' : 'なし');
      const fetchedEvents = await fetchMonthEvents();
      setEvents(fetchedEvents);
      
      const freeSlots = calculateFreeTimeSlots(fetchedEvents);
      setFreeTimeSlots(freeSlots);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'エラーが発生しました');
    }
  };

  const handleGetAdvice = () => {
    getAdviceFromGemini(freeTimeSlots, userPreferences);
  };

  const handleBackToHome = () => {
    router.push('/');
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
        <h1>Google Calendar</h1>
      </div>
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
          onGetAdvice={handleGetAdvice}
          onSuggestionFeedback={handleSuggestionFeedback}
          onAddToCalendar={addSuggestionToCalendar}
          getTimeOfDay={getTimeOfDay}
        />
      </div>

      {isSignedIn && events.length > 0 && (
        <div className="mt-6 text-center">
          <button
            onClick={() => {
              setShowSyncDialog(true);
              fetchGroups();
            }}
            className="px-6 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
          >
            グループに同期
          </button>
        </div>
      )}

      {showSyncDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">グループにカレンダーを同期</h3>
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
                onClick={() => setShowSyncDialog(false)}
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

export default GoogleCalendar;