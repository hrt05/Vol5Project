'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import ChatContainer from '@/components/chat/ChatContainer';

export default function GroupChatPage() {
  const { groupId } = useParams();
  const { data: session, status } = useSession();
  const [groupInfo, setGroupInfo] = useState<{ id: string; name: string; description?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'loading') return;
    if (!session) {
      setError('認証が必要です');
      setLoading(false);
      return;
    }

    const fetchGroupInfo = async () => {
      try {
        const response = await fetch(`/api/groups/${groupId}`);
        if (!response.ok) {
          if (response.status === 403) {
            setError('このグループにアクセスする権限がありません');
          } else if (response.status === 404) {
            setError('グループが見つかりません');
          } else {
            setError('グループ情報の取得に失敗しました');
          }
          return;
        }
        
        const data = await response.json();
        setGroupInfo(data.group);
      } catch (error) {
        console.error('Group info fetch error:', error);
        setError('グループ情報の取得中にエラーが発生しました');
      } finally {
        setLoading(false);
      }
    };

    if (groupId) {
      fetchGroupInfo();
    }
  }, [groupId, session, status]);

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="text-gray-600">読み込み中...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-600 text-xl mb-4">⚠️ エラー</div>
          <p className="text-gray-700 mb-4">{error}</p>
          <button
            onClick={() => window.history.back()}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            戻る
          </button>
        </div>
      </div>
    );
  }

  if (!groupInfo) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-700">グループ情報が見つかりません</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* ヘッダー */}
      <div className="bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <button
              onClick={() => window.history.back()}
              className="text-gray-600 hover:text-gray-800 transition-colors"
            >
              ← 戻る
            </button>
            <div>
              <h1 className="text-xl font-semibold text-gray-900">
                {groupInfo.name} - チャット
              </h1>
              {groupInfo.description && (
                <p className="text-sm text-gray-600 mt-1">{groupInfo.description}</p>
              )}
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <button className="p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors">
              👥
            </button>
            <button className="p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors">
              ⚙️
            </button>
          </div>
        </div>
      </div>

      {/* チャットコンテナ */}
      <div className="max-w-4xl mx-auto">
        <ChatContainer groupId={groupId as string} groupName={groupInfo.name} />
      </div>
    </div>
  );
}