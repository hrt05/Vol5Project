// CalendarSection.tsx
'use client';

import React, { useState } from 'react';
import { Calendar, Clock, MapPin, AlertCircle, Loader2, Settings, ChevronLeft, ChevronRight } from 'lucide-react';
import { CalendarEvent, UserPreferences } from '@/types/calendar';
import { SUGGESTION_CATEGORIES } from '@/constants/calendar';
import styles from './GoogleCalendar.module.css';

interface CalendarSectionProps {
  events: CalendarEvent[];
  loading: boolean;
  error: string;
  isSignedIn: boolean;
  userPreferences: UserPreferences;
  showPreferences: boolean;
  onTogglePreferences: () => void;
  onRefreshEvents: () => void;
  formatTime: (dateTimeString?: string) => string;
  formatDate: (dateString?: string) => string;
}

const CalendarSection: React.FC<CalendarSectionProps> = ({
  events,
  loading,
  error,
  isSignedIn,
  userPreferences,
  showPreferences,
  onTogglePreferences,
  onRefreshEvents,
  formatTime,
  formatDate,
}) => {
  const [currentPage, setCurrentPage] = useState(0);
  const eventsPerPage = 5;

  // ページネーション用のヘルパー関数
  const totalPages = Math.ceil(events.length / eventsPerPage);
  const startIndex = currentPage * eventsPerPage;
  const endIndex = startIndex + eventsPerPage;
  const currentEvents = events.slice(startIndex, endIndex);
  
  const handlePreviousPage = () => {
    setCurrentPage(prev => Math.max(0, prev - 1));
  };

  const handleNextPage = () => {
    setCurrentPage(prev => Math.min(totalPages - 1, prev + 1));
  };

  const now = new Date();
  const today = now.toLocaleDateString('ja-JP', { 
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long'
  });

  // 月末の最後の7日間かどうかをチェック
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const endOfMonth = new Date(currentYear, currentMonth + 1, 0);
  const daysInMonth = endOfMonth.getDate();
  const currentDay = now.getDate();
  const isLastWeek = (daysInMonth - currentDay) < 7;

  // タイトルを動的に変更
  const calendarTitle = isLastWeek ? "今月・来月の予定" : "今月の予定";

  const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const GEMINI_API_KEY = process.env.NEXT_PUBLIC_GEMINI_API_KEY;

  if (!CLIENT_ID || !GEMINI_API_KEY) {
    return (
      <div className={styles.card}>
        <div className={styles.emptyState}>
          <AlertCircle className={styles.emptyStateIcon} size={64} />
          <h3 className={styles.emptyStateTitle}>設定エラー</h3>
          <p className={styles.errorText}>
            必要なAPIキーが設定されていません。
          </p>
          <div className={styles.configPanel}>
            <p className={styles.configTitle}>設定手順:</p>
            <ol className={styles.configList}>
              <li className={styles.configItem}>プロジェクトルートに<code className={styles.configCode}>.env.local</code>ファイルを作成</li>
              <li className={styles.configItem}>
                以下を追加:
                <br />
                <code className={styles.configCodeBlock}>
                  NEXT_PUBLIC_GOOGLE_CLIENT_ID=your_client_id_here<br />
                  NEXT_PUBLIC_GEMINI_API_KEY=your_gemini_api_key_here
                </code>
              </li>
              <li className={styles.configItem}>アプリケーションを再起動</li>
            </ol>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <Calendar size={32} color="#2563eb" />
          <div>
            <h1 className={styles.title}>{calendarTitle}</h1>
            <p className={styles.subtitle}>{today}</p>
          </div>
        </div>
        
        <div className={styles.buttonGroup}>
          <button
            onClick={onTogglePreferences}
            className={`${styles.button} ${styles.settingsButton}`}
          >
            <Settings size={16} />
          </button>
          
          {isSignedIn && (
            <button
              onClick={onRefreshEvents}
              disabled={loading}
              className={`${styles.button} ${styles.buttonSuccess} ${loading ? styles.buttonDisabled : ''}`}
            >
              {loading ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <Calendar size={16} />}
              <span>カレンダーを更新</span>
            </button>
          )}
        </div>
      </div>

      {/* ユーザー設定パネル */}
      {showPreferences && (
        <div className={styles.preferencesPanel}>
          <h3 className={styles.preferencesTitle}>学習済みの好み</h3>
          <div className={styles.preferencesGrid}>
            {SUGGESTION_CATEGORIES.map(category => {
              const pref = userPreferences.categories[category.id];
              const IconComponent = category.icon;
              return (
                <div key={category.id} className={styles.preferenceItem}>
                  <IconComponent size={16} />
                  <span>{category.name}</span>
                  <div className={styles.preferenceBar}>
                    <div 
                      className={styles.preferenceProgress}
                      style={{ 
                        width: `${Math.max(0, ((pref?.score || 0) + 1) * 50)}%`
                      }}
                    />
                  </div>
                  <span className={styles.preferenceScore}>
                    {pref ? `${(pref.score * 100).toFixed(0)}%` : '0%'}
                  </span>
                </div>
              );
            })}
          </div>
          <p className={styles.preferenceNote}>
            フィードバックに基づいて自動学習されます
          </p>
        </div>
      )}

      {error && (
        <div className={styles.error}>
          <AlertCircle size={20} />
          <span className={styles.errorText}>{error}</span>
        </div>
      )}

      {!isSignedIn && !error && (
        <div className={styles.emptyState}>
          <Calendar className={styles.emptyStateIcon} size={64} />
          <h3 className={styles.emptyStateTitle}>Googleカレンダーに接続</h3>
          <p className={styles.emptyStateText}>
            ログインして今月の予定を表示
          </p>
        </div>
      )}

      {loading && (
        <div className={styles.emptyState}>
          <Loader2 size={32} color="#2563eb" style={{ animation: 'spin 1s linear infinite' }} />
          <p className={styles.emptyStateText}>予定を読み込んでいます...</p>
        </div>
      )}

      {events.length > 0 && (
        <div className={styles.eventsContainer}>
          <div className={styles.eventsHeader}>
            <h2 className={styles.eventsTitle}>
              今月の予定 ({events.length}件)
            </h2>
            {totalPages > 1 && (
              <div className={styles.paginationControls}>
                <button
                  onClick={handlePreviousPage}
                  disabled={currentPage === 0}
                  className={`${styles.paginationButton} ${currentPage === 0 ? styles.paginationButtonDisabled : ''}`}
                >
                  <ChevronLeft size={16} />
                </button>
                <span className={styles.paginationInfo}>
                  {currentPage + 1} / {totalPages}
                </span>
                <button
                  onClick={handleNextPage}
                  disabled={currentPage >= totalPages - 1}
                  className={`${styles.paginationButton} ${currentPage >= totalPages - 1 ? styles.paginationButtonDisabled : ''}`}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>
          {currentEvents.map((event, index) => (
            <div
              key={event.id || `${startIndex + index}`}
              className={styles.eventCard}
            >
              <div className={styles.eventHeader}>
                <div className={styles.eventContent}>
                  <h3 className={styles.eventTitle}>
                    {event.summary || '無題の予定'}
                  </h3>
                  
                  <div className={styles.eventDetails}>
                    <div className={styles.eventDetail}>
                      <Clock size={16} />
                      <span>
                        {event.start?.dateTime ? (
                          `${formatDate(event.start.dateTime)} ${formatTime(event.start.dateTime)} - ${formatTime(event.end?.dateTime)}`
                        ) : event.start?.date ? (
                          `${formatDate(event.start.date)} (終日)`
                        ) : (
                          '日時未定'
                        )}
                      </span>
                    </div>
                    
                    {event.location && (
                      <div className={styles.eventDetail}>
                        <MapPin size={16} />
                        <span className={styles.eventLocation}>{event.location}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
          {totalPages > 1 && (
            <p className={styles.eventsPageInfo}>
              {startIndex + 1} - {Math.min(endIndex, events.length)} 件目を表示 (全 {events.length} 件)
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default CalendarSection;