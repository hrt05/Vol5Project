'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import ChatContainer from '@/components/chat/ChatContainer';
import { getProviderIcon } from '@/hooks/useProviderAuth';

interface Member {
  id: string;
  role: string;
  provider?: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
}

interface GroupInfo {
  id: string;
  name: string;
  description?: string;
  members: Member[];
}

export default function GroupChatPage() {
  const { groupId } = useParams();
  const { data: session, status } = useSession();
  const [groupInfo, setGroupInfo] = useState<GroupInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showMemberModal, setShowMemberModal] = useState(false);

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
            <button
              onClick={() => setShowMemberModal(true)}
              className="p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
              title="メンバー一覧"
            >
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

      {/* メンバーモーダル */}
      {showMemberModal && groupInfo && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
          onClick={() => setShowMemberModal(false)}
        >
          <div
            className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 max-h-[80vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* モーダルヘッダー */}
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-gray-900">
                メンバー一覧
              </h2>
              <button
                onClick={() => setShowMemberModal(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                ✕
              </button>
            </div>

            {/* メンバーリスト */}
            <div className="overflow-y-auto max-h-[60vh]">
              {groupInfo.members.map((member) => {
                const provider = member.provider || 'google';
                const providerIcon = getProviderIcon(provider as any);

                return (
                  <div
                    key={member.id}
                    className="px-6 py-4 border-b border-gray-100 hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-semibold">
                          {member.user.name?.charAt(0).toUpperCase() || 'U'}
                        </div>
                        <div>
                          <div className="flex items-center space-x-2">
                            <p className="font-medium text-gray-900">
                              {member.user.name || 'Unknown User'}
                            </p>
                            <span className="text-lg" title={provider === 'google' ? 'Google' : 'Apple iCloud'}>
                              {providerIcon}
                            </span>
                          </div>
                          <p className="text-sm text-gray-500">{member.user.email}</p>
                        </div>
                      </div>
                      <div>
                        <span className={`px-2 py-1 text-xs rounded-full ${
                          member.role === 'admin' || member.role === 'owner'
                            ? 'bg-purple-100 text-purple-700'
                            : 'bg-gray-100 text-gray-700'
                        }`}>
                          {member.role === 'admin' ? '管理者' : member.role === 'owner' ? 'オーナー' : 'メンバー'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* モーダルフッター */}
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-200">
              <p className="text-sm text-gray-600 text-center">
                合計 {groupInfo.members.length} 人のメンバー
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}