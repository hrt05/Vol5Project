'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Mail, User, Calendar, RefreshCw, AlertCircle } from 'lucide-react';
import styles from './GroupEmailView.module.css';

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
      <div className={styles.container}>
        <div className={styles.loading}>
          <div className={styles.loadingSpinner}></div>
          <p className={styles.loadingText}>グループメールを読み込み中...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.container}>
        <div className={styles.error}>
          <div className={styles.errorMessage}>
            <AlertCircle size={20} style={{ marginRight: 'var(--space-sm)' }} />
            {error}
          </div>
          <button
            onClick={fetchGroupEmails}
            className={styles.retryButton}
          >
            <RefreshCw size={16} />
            再試行
          </button>
        </div>
      </div>
    );
  }

  if (emails.length === 0) {
    return (
      <div className={styles.container}>
        <div className={styles.emptyState}>
          <Mail className={styles.emptyIcon} />
          <h3 className={styles.emptyTitle}>
            共有メールはまだありません
          </h3>
          <p className={styles.emptyDescription}>
            メールページでメールを取得し、このグループに同期してください。
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.headerTitle}>
          <div className={styles.titleIcon}>
            <Mail />
          </div>
          <h3 className={styles.titleText}>グループメール</h3>
          <div className={styles.emailCount}>{emails.length}件</div>
        </div>
        <button
          onClick={fetchGroupEmails}
          className={styles.refreshButton}
        >
          <RefreshCw size={16} />
          更新
        </button>
      </div>
      
      <div className={styles.content}>
        {emails.map((email) => (
          <div key={email.id} className={styles.emailItem}>
            <div className={styles.emailHeader}>
              <div className={styles.emailIcon}>
                <Mail />
              </div>
              
              <div className={styles.emailContent}>
                <div className={styles.emailTitleRow}>
                  <h4 className={styles.emailSubject}>
                    {email.subject}
                  </h4>
                  <span className={styles.emailDate}>
                    {formatDate(email.receivedAt)}
                  </span>
                </div>
                
                <div className={styles.emailMeta}>
                  <div className={styles.metaItem}>
                    <User className={styles.metaIcon} />
                    <span>
                      {email.fromName || email.fromEmail}
                    </span>
                  </div>
                  
                  <div className={styles.metaItem}>
                    <Calendar className={styles.metaIcon} />
                    <span>共有者: {email.user.name}</span>
                  </div>
                </div>
                
                <p className={styles.emailSnippet}>
                  {email.snippet}
                </p>
                
                {email.visibility === 'title_only' && (
                  <div className={styles.visibilityBadge}>
                    <AlertCircle size={12} />
                    タイトルのみ表示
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