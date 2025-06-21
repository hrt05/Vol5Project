'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { Calendar, Clock, MapPin, Eye, EyeOff, Users } from 'lucide-react';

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
        return <EyeOff className="w-3 h-3 text-red-500" />;
      case 'title_only':
        return <Eye className="w-3 h-3 text-yellow-500" />;
      default:
        return <Eye className="w-3 h-3 text-green-500" />;
    }
  };

  const getUserAvatarColor = (userId: string) => {
    const colors = ['bg-blue-500', 'bg-green-500', 'bg-purple-500', 'bg-pink-500', 'bg-indigo-500', 'bg-red-500'];
    const index = parseInt(userId.slice(-1), 16) % colors.length;
    return colors[index];
  };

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
      <div className="flex items-center justify-center p-8">
        <div className="text-gray-500">認証確認中...</div>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-gray-500">ログインが必要です</div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-gray-500">カレンダーを読み込み中...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
        {error}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <Calendar className="w-5 h-5" />
          グループカレンダー
        </h2>
        <button
          onClick={fetchGroupEvents}
          className="px-4 py-2 text-sm bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
        >
          更新
        </button>
      </div>

      {/* User Filter */}
      {uniqueUsers.length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-medium text-gray-700 mb-3 flex items-center gap-2">
            <Users className="w-4 h-4" />
            メンバーフィルター
          </h3>
          <div className="flex flex-wrap gap-2">
            {uniqueUsers.map(user => (
              <button
                key={user.id}
                onClick={() => toggleUserFilter(user.id)}
                className={`flex items-center gap-2 px-3 py-2 rounded-full text-sm transition-colors ${
                  userFilters.has(user.id)
                    ? 'bg-blue-100 text-blue-800 border border-blue-300'
                    : 'bg-gray-100 text-gray-600 border border-gray-300'
                }`}
              >
                <div className={`w-4 h-4 rounded-full ${getUserAvatarColor(user.id)} flex items-center justify-center text-white text-xs`}>
                  {user.name?.charAt(0) || 'U'}
                </div>
                {user.name || user.email}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Events List */}
      <div className="space-y-4">
        {filteredEvents.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <Calendar className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>表示するイベントがありません</p>
            {userFilters.size === 0 && (
              <p className="text-sm">メンバーフィルターでユーザーを選択してください</p>
            )}
          </div>
        ) : (
          filteredEvents.map(event => (
            <div key={event.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-medium text-gray-900">{event.title}</h3>
                    {getVisibilityIcon(event.visibility)}
                  </div>
                  
                  {event.description && (
                    <p className="text-sm text-gray-600 mb-2">{event.description}</p>
                  )}
                  
                  <div className="flex items-center gap-4 text-xs text-gray-500">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDateTime(event.startTime, event.isAllDay)}
                      {!event.isAllDay && ` - ${formatDateTime(event.endTime, false)}`}
                    </span>
                    
                    {event.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {event.location}
                      </span>
                    )}
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <div className={`w-6 h-6 rounded-full ${getUserAvatarColor(event.user.id)} flex items-center justify-center text-white text-xs`}>
                    {event.user.name?.charAt(0) || 'U'}
                  </div>
                  <span className="text-xs text-gray-500">{event.user.name}</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default GroupCalendarView;