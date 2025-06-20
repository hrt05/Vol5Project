'use client';

import React, { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { Calendar, Settings } from 'lucide-react';
import { useGoogleCalendar } from '../../hooks/useGoogleCalendar';
import { useUserPreferences } from '../../hooks/useUserPreferences';
import { useAIAdvice } from '../../hooks/useAIAdvice';
import EventList from './EventList';
import FreeTimeSlots from './FreeTimeSlots';
import CalendarActions from './CalendarActions';
import AIAdvicePanel from '../ai/AIAdvicePanel';
import UserPreferences from '../ai/UserPreferences';
import LoadingSpinner from '../common/LoadingSpinner';
import ErrorMessage from '../common/ErrorMessage';
import DebugSession from '../DebugSession';
import styles from './Calendar.module.css';

const CalendarView: React.FC = () => {
  const { data: session, status } = useSession();
  const [showPreferences, setShowPreferences] = useState<boolean>(false);

  console.log('Session status:', status);
  console.log('Session data:', session);

  const {
    events,
    freeTimeSlots,
    loading,
    error: calendarError,
    isApiReady,
    fetchMonthEvents,
    addEventToCalendar,
    isAuthenticated,
    initializeGapi, // 手動初期化用
  } = useGoogleCalendar();

  const {
    userPreferences,
    handleSuggestionFeedback,
    getPreferredCategories,
  } = useUserPreferences();

  const {
    geminiAdvice,
    loadingAdvice,
    error: aiError,
    getAdviceFromGemini,
    clearAdvice,
    getTimeOfDay,
  } = useAIAdvice();

  useEffect(() => {
    if (isApiReady && isAuthenticated) {
      fetchMonthEvents();
    }
  }, [isApiReady, isAuthenticated, fetchMonthEvents]);

  const handleGetAdvice = () => {
    if (freeTimeSlots.length > 0) {
      getAdviceFromGemini(freeTimeSlots, userPreferences);
    }
  };

  const today = new Date().toLocaleDateString('ja-JP', { 
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long'
  });

  const error = calendarError || aiError;

  // ローディング中
  if (status === 'loading') {
    return (
      <div className={styles.container}>
        <div className={styles.card}>
          <LoadingSpinner message="セッションを確認中..." />
        </div>
      </div>
    );
  }

  // 未認証
  if (status === 'unauthenticated' || !session) {
    return (
      <div className={styles.container}>
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <Calendar className={styles.emptyStateIcon} size={64} />
            <h3 className={styles.emptyStateTitle}>ログインが必要です</h3>
            <p className={styles.emptyStateText}>
              Googleカレンダーにアクセスするにはログインしてください
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <DebugSession />
      <div className={styles.grid}>
        {/* カレンダー部分 */}
        <div className={styles.card}>
          <div className={styles.header}>
            <div className={styles.headerLeft}>
              <Calendar size={32} color="#2563eb" />
              <div>
                <h1 className={styles.title}>今月の予定</h1>
                <p className={styles.subtitle}>{today}</p>
              </div>
            </div>
            
            <div className={styles.buttonGroup}>
              <button
                onClick={() => setShowPreferences(!showPreferences)}
                className={`${styles.button} ${styles.settingsButton}`}
              >
                <Settings size={16} />
              </button>
              
              <CalendarActions 
                loading={loading}
                onRefresh={fetchMonthEvents}
                isApiReady={isApiReady}
                onInitializeApi={initializeGapi}
              />
            </div>
          </div>

          {/* ユーザー設定パネル */}
          {showPreferences && (
            <UserPreferences 
              userPreferences={userPreferences}
              getPreferredCategories={getPreferredCategories}
            />
          )}

          {error && <ErrorMessage message={error} />}

          {loading && <LoadingSpinner message="予定を読み込んでいます..." />}

          {!loading && events.length > 0 && (
            <EventList events={events} />
          )}

          {!loading && events.length === 0 && isAuthenticated && !error && (
            <div className={styles.emptyState}>
              <Calendar className={styles.emptyStateIcon} size={64} />
              <h3 className={styles.emptyStateTitle}>予定がありません</h3>
              <p className={styles.emptyStateText}>
                今月の予定は見つかりませんでした
              </p>
            </div>
          )}
        </div>

        {/* AIアドバイス部分 */}
        <AIAdvicePanel
          freeTimeSlots={freeTimeSlots}
          geminiAdvice={geminiAdvice}
          loadingAdvice={loadingAdvice}
          userPreferences={userPreferences}
          isAuthenticated={isAuthenticated}
          onGetAdvice={handleGetAdvice}
          onFeedback={handleSuggestionFeedback}
          onAddToCalendar={addEventToCalendar}
          getTimeOfDay={getTimeOfDay}
        />
      </div>
    </div>
  );
};

export default CalendarView;