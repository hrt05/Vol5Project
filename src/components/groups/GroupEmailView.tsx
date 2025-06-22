'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Mail, Users, Calendar } from 'lucide-react';

interface GroupEmail {
  id: string;
  subject: string;
  fromEmail: string;
  fromName?: string;
  snippet: string;
  receivedAt: string;
  visibility: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
}

interface GroupEmailViewProps {
  groupId: string;
}

const GroupEmailView: React.FC<GroupEmailViewProps> = ({ groupId }) => {
  const [emails, setEmails] = useState<GroupEmail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [userFilters, setUserFilters] = useState<Set<string>>(new Set());

  const fetchGroupEmails = useCallback(async () => {
    setLoading(true);
    setError('');
    
    try {
      const response = await fetch(`/api/groups/${groupId}/emails`);
      if (response.ok) {
        const data = await response.json();
        setEmails(data.emails);
        
        // Initialize user filters to show all users
        const userIds = new Set<string>(data.emails.map((email: GroupEmail) => email.user.id));
        setUserFilters(userIds);
      } else {
        setError('メールの取得に失敗しました');
      }
    } catch (err) {
      setError('エラーが発生しました');
      console.error('グループメール取得エラー:', err);
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    if (groupId) {
      fetchGroupEmails();
    }
  }, [groupId, fetchGroupEmails]);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('ja-JP');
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

  // Get unique users from emails
  const uniqueUsers = emails.reduce((acc, email) => {
    if (!acc.find(u => u.id === email.user.id)) {
      acc.push(email.user);
    }
    return acc;
  }, [] as GroupEmail['user'][]);

  // Filter emails based on user selection
  const filteredEmails = emails.filter(email => userFilters.has(email.user.id));

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-gray-500">メールを読み込み中...</div>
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
          <Mail className="w-5 h-5" />
          グループメール
        </h2>
        <button
          onClick={fetchGroupEmails}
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

      {/* Emails List */}
      <div className="space-y-4">
        {filteredEmails.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <Mail className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>表示するメールがありません</p>
            {userFilters.size === 0 && (
              <p className="text-sm">メンバーフィルターでユーザーを選択してください</p>
            )}
          </div>
        ) : (
          filteredEmails.map(email => (
            <div key={email.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-medium text-gray-900">{email.subject}</h3>
                  </div>
                  
                  <div className="text-sm text-gray-600 mb-2">
                    <span className="font-medium">送信者:</span> {email.fromName || email.fromEmail}
                  </div>
                  
                  <p className="text-sm text-gray-600 mb-2 line-clamp-2">{email.snippet}</p>
                  
                  <div className="flex items-center gap-4 text-xs text-gray-500">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {formatDate(email.receivedAt)}
                    </span>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <div className={`w-6 h-6 rounded-full ${getUserAvatarColor(email.user.id)} flex items-center justify-center text-white text-xs`}>
                    {email.user.name?.charAt(0) || 'U'}
                  </div>
                  <span className="text-xs text-gray-500">{email.user.name}</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default GroupEmailView;