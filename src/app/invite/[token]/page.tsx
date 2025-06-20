'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Users, Calendar, Check, X, Clock } from 'lucide-react';

interface InviteData {
  id: string;
  groupId: string;
  email: string;
  role: string;
  expiresAt: string;
  group: {
    name: string;
    description?: string;
    owner: {
      name: string;
      email: string;
    };
  };
}

export default function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [inviteData, setInviteData] = useState<InviteData | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [token, setToken] = useState<string>('');

  const fetchInviteData = useCallback(async () => {
    if (!token) return;
    
    try {
      const response = await fetch(`/api/invites/${token}`);
      if (response.ok) {
        const data = await response.json();
        setInviteData(data.invite);
      } else {
        const errorData = await response.json();
        setError(errorData.error || '招待情報の取得に失敗しました');
      }
    } catch {
      setError('招待情報の取得中にエラーが発生しました');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const getToken = async () => {
      const resolvedParams = await params;
      setToken(resolvedParams.token);
    };
    getToken();
  }, [params]);

  useEffect(() => {
    if (status === 'authenticated' && token) {
      fetchInviteData();
    }
  }, [status, token, fetchInviteData]);

  const handleAcceptInvite = async () => {
    if (!inviteData) return;

    setProcessing(true);
    try {
      const response = await fetch('/api/groups/invites', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ token: token }),
      });

      if (response.ok) {
        setSuccess(true);
        setTimeout(() => {
          router.push('/groups');
        }, 2000);
      } else {
        const errorData = await response.json();
        setError(errorData.error || '招待の受諾に失敗しました');
      }
    } catch {
      setError('招待の受諾中にエラーが発生しました');
    } finally {
      setProcessing(false);
    }
  };

  const handleRejectInvite = () => {
    router.push('/');
  };

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-500">読み込み中...</div>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white rounded-lg shadow-md p-8 max-w-md w-full text-center">
          <h1 className="text-xl font-semibold mb-4">ログインが必要です</h1>
          <p className="text-gray-600 mb-6">
            グループ招待を確認するにはログインしてください。
          </p>
          <button
            onClick={() => router.push('/api/auth/signin')}
            className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
          >
            ログイン
          </button>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white rounded-lg shadow-md p-8 max-w-md w-full text-center">
          <X className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-xl font-semibold mb-4 text-red-600">エラー</h1>
          <p className="text-gray-600 mb-6">{error}</p>
          <button
            onClick={() => router.push('/')}
            className="px-6 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors"
          >
            ホームに戻る
          </button>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white rounded-lg shadow-md p-8 max-w-md w-full text-center">
          <Check className="w-16 h-16 text-green-500 mx-auto mb-4" />
          <h1 className="text-xl font-semibold mb-4 text-green-600">参加完了</h1>
          <p className="text-gray-600 mb-6">
            グループに参加しました。グループページに移動します...
          </p>
        </div>
      </div>
    );
  }

  if (!inviteData) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-500">招待情報が見つかりません</div>
      </div>
    );
  }

  const isExpired = new Date(inviteData.expiresAt) < new Date();
  const isWrongEmail = session?.user?.email !== inviteData.email;

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-md p-8 max-w-md w-full">
        <div className="text-center mb-6">
          <Users className="w-16 h-16 text-blue-500 mx-auto mb-4" />
          <h1 className="text-2xl font-semibold mb-2">グループ招待</h1>
          <p className="text-gray-600">
            以下のグループに招待されています
          </p>
        </div>

        <div className="border border-gray-200 rounded-lg p-4 mb-6">
          <h2 className="font-semibold text-lg mb-2">{inviteData.group.name}</h2>
          {inviteData.group.description && (
            <p className="text-gray-600 mb-3">{inviteData.group.description}</p>
          )}
          
          <div className="text-sm text-gray-500 space-y-1">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4" />
              作成者: {inviteData.group.owner.name}
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              役割: {inviteData.role === 'admin' ? '管理者' : 'メンバー'}
            </div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4" />
              有効期限: {new Date(inviteData.expiresAt).toLocaleDateString('ja-JP')}
            </div>
          </div>
        </div>

        {isExpired && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-6">
            この招待は期限切れです。
          </div>
        )}

        {isWrongEmail && (
          <div className="bg-yellow-100 border border-yellow-400 text-yellow-700 px-4 py-3 rounded mb-6">
            この招待は {inviteData.email} 宛てです。現在のアカウント ({session?.user?.email}) では受諾できません。
          </div>
        )}

        <div className="flex gap-3">
          <button
            onClick={handleRejectInvite}
            className="flex-1 px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            辞退
          </button>
          <button
            onClick={handleAcceptInvite}
            disabled={processing || isExpired || isWrongEmail}
            className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {processing ? '処理中...' : '参加する'}
          </button>
        </div>

        <div className="mt-4 text-xs text-gray-500 text-center">
          招待者: {inviteData.group.owner.email}
        </div>
      </div>
    </div>
  );
}