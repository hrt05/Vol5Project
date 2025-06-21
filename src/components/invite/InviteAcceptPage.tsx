'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { Users, CheckCircle } from 'lucide-react';

interface InviteData {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
  group: {
    id: string;
    name: string;
    description?: string;
    owner: {
      name: string;
      email: string;
    };
    _count?: {
      members: number;
    };
  };
}

interface InviteAcceptPageProps {
  token: string;
}

const InviteAcceptPage: React.FC<InviteAcceptPageProps> = ({ token }) => {
  const { status } = useSession();
  const [invite, setInvite] = useState<InviteData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [accepting, setAccepting] = useState(false);
  const [accepted, setAccepted] = useState(false);

  const fetchInvite = useCallback(async () => {
    try {
      const response = await fetch(`/api/invites/${token}`);
      if (response.ok) {
        const data = await response.json();
        setInvite(data.invite);
      } else {
        setError('招待が見つからないか、期限切れです');
      }
    } catch {
      setError('招待の取得中にエラーが発生しました');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      fetchInvite();
    }
  }, [token, fetchInvite]);

  const acceptInvite = async () => {
    if (!invite) return;

    setAccepting(true);
    try {
      const response = await fetch(`/api/invites/${token}`, {
        method: 'POST'
      });

      if (response.ok) {
        setAccepted(true);
      } else {
        const errorData = await response.json();
        setError(errorData.error || '招待の承認に失敗しました');
      }
    } catch {
      setError('招待の承認中にエラーが発生しました');
    } finally {
      setAccepting(false);
    }
  };

  const isExpired = invite && new Date(invite.expiresAt) < new Date();

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-gray-500">読み込み中...</div>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="bg-white p-8 rounded-lg shadow-md max-w-md w-full">
          <h1 className="text-xl font-semibold mb-4">ログインが必要です</h1>
          <p className="text-gray-600 mb-4">
            グループ招待を承認するには、まずログインしてください。
          </p>
        </div>
      </div>
    );
  }

  if (error || !invite) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="bg-white p-8 rounded-lg shadow-md max-w-md w-full">
          <h1 className="text-xl font-semibold mb-4 text-red-600">エラー</h1>
          <p className="text-gray-600">{error || '招待が見つかりません'}</p>
        </div>
      </div>
    );
  }

  if (accepted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="bg-white p-8 rounded-lg shadow-md max-w-md w-full text-center">
          <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
          <h1 className="text-xl font-semibold mb-4">招待を承認しました！</h1>
          <p className="text-gray-600 mb-4">
            グループ「{invite.group.name}」のメンバーになりました。
          </p>
          <a
            href="/groups"
            className="inline-block px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
          >
            グループページへ
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="bg-white p-8 rounded-lg shadow-md max-w-md w-full">
        <div className="text-center mb-6">
          <Users className="w-16 h-16 text-blue-500 mx-auto mb-4" />
          <h1 className="text-xl font-semibold mb-2">グループ招待</h1>
          <p className="text-gray-600">
            あなたがグループに招待されました
          </p>
        </div>

        <div className="bg-gray-50 p-4 rounded-lg mb-6">
          <h3 className="font-medium text-gray-900 mb-2">{invite.group.name}</h3>
          {invite.group.description && (
            <p className="text-sm text-gray-600 mb-2">{invite.group.description}</p>
          )}
          <div className="flex items-center gap-4 text-xs text-gray-500">
            <span className="flex items-center gap-1">
              <Users className="w-3 h-3" />
              {invite.group._count?.members || 0} メンバー
            </span>
            <span>作成者: {invite.group.owner.name}</span>
          </div>
        </div>

        <div className="mb-6">
          <p className="text-sm text-gray-600 mb-2">
            招待メール: {invite.email}
          </p>
          <p className="text-sm text-gray-600 mb-2">
            権限: {invite.role === 'admin' ? '管理者' : 'メンバー'}
          </p>
          <p className="text-sm text-gray-600">
            有効期限: {new Date(invite.expiresAt).toLocaleDateString('ja-JP')}
          </p>
        </div>

        {isExpired ? (
          <div className="text-center">
            <p className="text-red-600 mb-4">この招待は期限切れです</p>
          </div>
        ) : (
          <div className="text-center">
            <button
              onClick={acceptInvite}
              disabled={accepting}
              className="w-full px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50 transition-colors"
            >
              {accepting ? '承認中...' : 'グループに参加する'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default InviteAcceptPage;