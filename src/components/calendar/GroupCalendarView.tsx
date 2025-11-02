'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { Calendar, Clock, MapPin, Eye, EyeOff, Users, RefreshCw } from 'lucide-react';
import { getProviderIcon } from '@/hooks/useProviderAuth';
import styles from './GroupCalendarView.module.css';

interface GroupEvent {
  id: string;
  title: string;
  description?: string;
  startTime: string;
  endTime: string;
  location?: string;
  isAllDay: boolean;
  visibility: string;
  color?: string;
  provider?: string; // クロスプラットフォーム対応
  user: {
    id: string;
    name: string;
    email: string;
    image?: string;
  };
}

interface GroupCalendarViewProps {
  groupId: string;
  startTime?: string;
  endTime?: string;
}

const GroupCalendarView: React.FC<GroupCalendarViewProps> = ({ groupId }) => {
  const { status } = useSession();
  const [events, setEvents] = useState<GroupEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [userFilters, setUserFilters] = useState<Set<string>>(new Set());

  const fetchGroupEvents = useCallback(async () => {
    try {
      setLoading(true);
      const url = `/api/calendar/group/${groupId}`;
      
      // 時間範囲フィルターを一時的に無効化（デバッグ用）
      // if (startTime && endTime) {
      //   const params = new URLSearchParams({
      //     startTime,
      //     endTime
      //   });
      //   url += `?${params.toString()}`;
      // }

      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        setEvents(data.events);
        
        // Initialize user filters to show all users
        const userIds = new Set<string>(data.events.map((event: GroupEvent) => event.user.id));
        setUserFilters(userIds);
      } else {
        setError('グループカレンダーの取得に失敗しました');
      }
    } catch {
      setError('グループカレンダーの取得中にエラーが発生しました');
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    if (groupId && status === 'authenticated') {
      fetchGroupEvents();
    }
  }, [groupId, status, fetchGroupEvents]);

  // スケジュール作成イベントを監視
  useEffect(() => {
    const handleScheduleCreated = () => {
      fetchGroupEvents();
    };

    window.addEventListener('schedule-created', handleScheduleCreated);
    return () => {
      window.removeEventListener('schedule-created', handleScheduleCreated);
    };
  }, [fetchGroupEvents]);

  const formatDateTime = (dateString: string, isAllDay: boolean) => {
    const date = new Date(dateString);
    if (isAllDay) {
      return date.toLocaleDateString('ja-JP');
    }
    return date.toLocaleString('ja-JP');
  };

  const getVisibilityIcon = (visibility: string) => {
    switch (visibility) {
      case 'private':
        return <EyeOff className={styles.visibilityIconPrivate} />;
      case 'title_only':
        return <Eye className={styles.visibilityIconTitleOnly} />;
      default:
        return <Eye className={styles.visibilityIconPublic} />;
    }
  };

  // プロバイダー別の色を取得
  const getProviderColor = (provider?: string) => {
    switch (provider) {
      case 'google':
        return '#3b82f6'; // 青系（Google）
      case 'apple-caldav':
        return '#6b7280'; // グレー系（Apple）
      default:
        return '#3b82f6'; // デフォルトはGoogle色
    }
  };

  // プロバイダー別の背景色を取得（薄い色）
  const getProviderBackgroundColor = (provider?: string) => {
    switch (provider) {
      case 'google':
        return '#dbeafe'; // 薄い青
      case 'apple-caldav':
        return '#e5e7eb'; // 薄いグレー
      default:
        return '#dbeafe';
    }
  };

  // Avatar color logic moved to CSS classes

  const toggleUserFilter = (userId: string) => {
    const newFilters = new Set(userFilters);
    if (newFilters.has(userId)) {
      newFilters.delete(userId);
    } else {
      newFilters.add(userId);
    }
    setUserFilters(newFilters);
  };

  // Get unique users from events
  const uniqueUsers = events.reduce((acc, event) => {
    if (!acc.find(u => u.id === event.user.id)) {
      acc.push(event.user);
    }
    return acc;
  }, [] as GroupEvent['user'][]);

  // Filter events based on user selection
  const filteredEvents = events.filter(event => userFilters.has(event.user.id));

  if (status === 'loading') {
    return (
      <div className={styles.container}>
        <div className={styles.authMessage}>
          認証確認中...
        </div>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return (
      <div className={styles.container}>
        <div className={styles.authMessage}>
          ログインが必要です
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>
          <div className={styles.loadingSpinner}></div>
          カレンダーを読み込み中...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.container}>
        <div className={styles.error}>
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.headerTitle}>
          <div className={styles.titleIcon}>
            <Calendar />
          </div>
          <div>
            <h2>グループカレンダー</h2>
            <p className={styles.subtitle}>{filteredEvents.length}件のイベント</p>
          </div>
        </div>
        <div className={styles.headerActions}>
          <button
            onClick={fetchGroupEvents}
            className={styles.refreshButton}
            aria-label="カレンダーを更新"
          >
            <RefreshCw className={styles.refreshIcon} />
            更新
          </button>
        </div>
      </div>

      {/* User Filter */}
      {uniqueUsers.length > 0 && (
        <div className={styles.filterSection}>
          <div className={styles.filterHeader}>
            <Users className={styles.filterIcon} />
            メンバーフィルター
          </div>
          <div className={styles.filterList}>
            {uniqueUsers.map(user => {
              const isActive = userFilters.has(user.id);
              const avatarClass = `avatar${parseInt(user.id.slice(-1), 16) % 6}`;
              return (
                <button
                  key={user.id}
                  onClick={() => toggleUserFilter(user.id)}
                  className={`${styles.filterButton} ${isActive ? styles.active : styles.inactive}`}
                >
                  <div className={`${styles.userAvatar} ${styles[avatarClass]}`}>
                    {user.name?.charAt(0) || 'U'}
                  </div>
                  {user.name || user.email}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Events List */}
      <div className={styles.eventsList}>
        {filteredEvents.length === 0 ? (
          <div className={styles.emptyState}>
            <Calendar className={styles.emptyIcon} />
            <h3 className={styles.emptyTitle}>表示するイベントがありません</h3>
            {userFilters.size === 0 ? (
              <p className={styles.emptyDescription}>メンバーフィルターでユーザーを選択してください</p>
            ) : (
              <p className={styles.emptyDescription}>選択したメンバーのイベントがありません</p>
            )}
          </div>
        ) : (
          filteredEvents.map(event => {
            const avatarClass = `avatar${parseInt(event.user.id.slice(-1), 16) % 6}`;
            const providerColor = getProviderColor(event.provider);
            const providerBgColor = getProviderBackgroundColor(event.provider);

            return (
              <div
                key={event.id}
                className={styles.eventCard}
                style={{
                  borderLeftColor: providerColor,
                  borderLeftWidth: '4px',
                  borderLeftStyle: 'solid',
                  backgroundColor: providerBgColor
                }}
              >
                <div className={styles.eventHeader}>
                  <div style={{ flex: 1 }}>
                    <div className={styles.eventTitleRow}>
                      <h3 className={styles.eventTitle}>
                        {event.title}
                        <span
                          style={{ marginLeft: '8px', fontSize: '1rem' }}
                          title={event.provider === 'google' ? 'Google Calendar' : 'Apple iCloud Calendar'}
                        >
                          {getProviderIcon(event.provider as any)}
                        </span>
                      </h3>
                      <div className={`${styles.visibilityIcon} ${styles[event.visibility] || styles.public}`}>
                        {getVisibilityIcon(event.visibility)}
                      </div>
                    </div>
                    
                    {event.description && (
                      <p className={styles.eventDescription}>{event.description}</p>
                    )}
                    
                    <div className={styles.eventDetails}>
                      <div className={styles.eventDetail}>
                        <Clock className={styles.detailIcon} />
                        {formatDateTime(event.startTime, event.isAllDay)}
                        {!event.isAllDay && ` - ${formatDateTime(event.endTime, false)}`}
                      </div>
                      
                      {event.location && (
                        <div className={styles.eventDetail}>
                          <MapPin className={styles.detailIcon} />
                          {event.location}
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <div className={styles.eventAuthor}>
                    <div className={`${styles.authorAvatar} ${styles[avatarClass]}`}>
                      {event.user.name?.charAt(0) || 'U'}
                    </div>
                    <span className={styles.authorName}>{event.user.name}</span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default GroupCalendarView;