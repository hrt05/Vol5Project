'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useSession, signIn } from 'next-auth/react';
import { Users, CheckCircle, AlertCircle } from 'lucide-react';
import styles from './InviteAcceptPage.module.css';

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
      <div className={styles.container}>
        <div className={styles.loadingContainer}>
          <div className={styles.loadingSpinner}></div>
          <div className={styles.loadingText}>読み込み中...</div>
        </div>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return (
      <div className={styles.container}>
        <div className={styles.card}>
          <div className={styles.header}>
            <div className={styles.iconContainer}>
              <AlertCircle className={styles.mainIcon} />
            </div>
            <h1 className={styles.authTitle}>ログインが必要です</h1>
            <p className={styles.authMessage}>
              グループ招待を承認するには、まずログインしてください。
            </p>
            <button
              onClick={() => signIn('google', { callbackUrl: `/invite/${token}` })}
              className={styles.loginButton}
            >
              Googleでログイン
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (error || !invite) {
    return (
      <div className={styles.container}>
        <div className={styles.card}>
          <div className={styles.errorContainer}>
            <AlertCircle className={styles.errorIcon} />
            <h1 className={styles.errorTitle}>エラー</h1>
            <p className={styles.errorMessage}>{error || '招待が見つかりません'}</p>
          </div>
        </div>
      </div>
    );
  }

  if (accepted) {
    return (
      <div className={styles.container}>
        <div className={styles.card}>
          <div className={styles.successContainer}>
            <div className={styles.successIconContainer}>
              <CheckCircle className={styles.successIcon} />
            </div>
            <h1 className={styles.successTitle}>招待を承認しました！</h1>
            <p className={styles.successMessage}>
              グループ「{invite.group.name}」のメンバーになりました。
            </p>
            <a href="/groups" className={styles.groupsLink}>
              グループページへ
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.header}>
          <div className={styles.iconContainer}>
            <Users className={styles.mainIcon} />
          </div>
          <h1 className={styles.title}>グループ招待</h1>
          <p className={styles.subtitle}>
            あなたがグループに招待されました
          </p>
        </div>

        <div className={styles.groupInfo}>
          <h3 className={styles.groupName}>{invite.group.name}</h3>
          {invite.group.description && (
            <p className={styles.groupDescription}>{invite.group.description}</p>
          )}
          <div className={styles.groupStats}>
            <span className={styles.stat}>
              <Users className={styles.statIcon} />
              {invite.group._count?.members || 0} メンバー
            </span>
            <span className={styles.stat}>
              作成者: {invite.group.owner.name}
            </span>
          </div>
        </div>

        <div className={styles.inviteDetails}>
          <div className={styles.detailRow}>
            <span className={styles.detailLabel}>招待メール:</span>
            <span className={styles.detailValue}>{invite.email}</span>
          </div>
          <div className={styles.detailRow}>
            <span className={styles.detailLabel}>権限:</span>
            <span className={invite.role === 'admin' ? styles.roleAdmin : styles.roleMember}>
              {invite.role === 'admin' ? '管理者' : 'メンバー'}
            </span>
          </div>
          <div className={styles.detailRow}>
            <span className={styles.detailLabel}>有効期限:</span>
            <span className={styles.detailValue}>
              {new Date(invite.expiresAt).toLocaleDateString('ja-JP')}
            </span>
          </div>
        </div>

        <div className={styles.actionSection}>
          {isExpired ? (
            <div className={styles.expiredWarning}>
              この招待は期限切れです
            </div>
          ) : (
            <button
              onClick={acceptInvite}
              disabled={accepting}
              className={styles.acceptButton}
            >
              {accepting ? '承認中...' : 'グループに参加する'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default InviteAcceptPage;