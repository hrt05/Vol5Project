'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Mail, User, Calendar } from 'lucide-react';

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

  const fetchGroupEmails = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/groups/${groupId}/emails`);
      if (response.ok) {
        const data = await response.json();
        setEmails(data.emails);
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
    const date = new Date(dateString);
    return date.toLocaleDateString('ja-JP', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-4"></div>
            <p className="text-gray-500">グループメールを読み込み中...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="text-center text-red-500">
          <p>{error}</p>
          <button
            onClick={fetchGroupEmails}
            className="mt-4 px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600"
          >
            再試行
          </button>
        </div>
      </div>
    );
  }

  if (emails.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="text-center py-12">
          <Mail className="w-12 h-12 mx-auto mb-4 text-gray-400" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            共有されたメールがありません
          </h3>
          <p className="text-gray-500">
            メールページでメールを取得し、このグループに同期してください。
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-md">
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-medium text-gray-900">
            グループメール ({emails.length}件)
          </h3>
          <button
            onClick={fetchGroupEmails}
            className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200"
          >
            更新
          </button>
        </div>
      </div>
      
      <div className="divide-y divide-gray-200 max-h-96 overflow-y-auto">
        {emails.map((email) => (
          <div key={email.id} className="p-6 hover:bg-gray-50">
            <div className="flex items-start space-x-4">
              <div className="flex-shrink-0">
                <Mail className="w-5 h-5 text-blue-500 mt-1" />
              </div>
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-medium text-gray-900 truncate">
                    {email.subject}
                  </h4>
                  <span className="text-xs text-gray-500">
                    {formatDate(email.receivedAt)}
                  </span>
                </div>
                
                <div className="flex items-center space-x-4 mb-2">
                  <div className="flex items-center text-sm text-gray-500">
                    <User className="w-4 h-4 mr-1" />
                    <span>
                      {email.fromName || email.fromEmail}
                    </span>
                  </div>
                  
                  <div className="flex items-center text-xs text-gray-400">
                    <Calendar className="w-3 h-3 mr-1" />
                    <span>共有者: {email.user.name}</span>
                  </div>
                </div>
                
                <p className="text-sm text-gray-600 line-clamp-2">
                  {email.snippet}
                </p>
                
                {email.visibility === 'title_only' && (
                  <div className="mt-2">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                      タイトルのみ表示
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default GroupEmailView;