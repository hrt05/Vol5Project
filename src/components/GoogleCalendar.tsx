'use client';

import React, { useState, useEffect } from 'react';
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
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [freeTimeSlots, setFreeTimeSlots] = useState<FreeTimeSlot[]>([]);
  const [showPreferences, setShowPreferences] = useState<boolean>(false);
  const [addingToCalendar, setAddingToCalendar] = useState<string | null>(null);

  const {
    isSignedIn,
    loading,
    error: authError,
    setError: setAuthError,
    initializeGapi,
    handleAuthClick,
    handleSignoutClick,
    fetchMonthEvents,
  } = useGoogleAuth();

  const {
    geminiAdvice,
    loadingAdvice,
    error: geminiError,
    setError: setGeminiError,
    getAdviceFromGemini,
    setGeminiAdvice,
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

  const handleSignout = () => {
    handleSignoutClick();
    setEvents([]);
    setFreeTimeSlots([]);
    setGeminiAdvice(null);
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

  const combinedError = authError || geminiError;

  return (
    <div className={styles.container}>
      <div className={styles.grid}>
        <CalendarSection
          events={events}
          loading={loading}
          error={combinedError}
          isSignedIn={isSignedIn}
          userPreferences={userPreferences}
          showPreferences={showPreferences}
          onTogglePreferences={() => setShowPreferences(!showPreferences)}
          onAuthClick={handleAuthClick}
          onSignoutClick={handleSignout}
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
    </div>
  );
};

export default GoogleCalendar;