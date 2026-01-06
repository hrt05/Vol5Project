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
  const [userFilters, setUserFilters] = useState<Set<string>>(new Set());

  const fetchGroupEmails = useCallback(async () => {
    setLoading(true);
    setError('');
    
    try {
      const response = await fetch(`/api/groups/${groupId}/emails`);
      if (response.ok) {
        const data = await response.json();
        setEmails(data.emails || []);

        // Initialize user filters to show all users
        const userIds = new Set<string>(
          (data.emails || [])
            .filter((email: GroupEmail) => email.user)
            .map((email: GroupEmail) => email.user.id)
        );
        setUserFilters(userIds);
      } else {
        const errorData = await response.json().catch(() => ({}));
        console.error('メール取得エラー:', errorData);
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
    return date.toLocaleString('ja-JP', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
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

  // Get unique users for filter
  const uniqueUsers = emails.reduce((acc, email) => {
    if (email.user && !acc.find(user => user.id === email.user.id)) {
      acc.push(email.user);
    }
    return acc;
  }, [] as GroupEmail['user'][]);

  // Filter emails based on user selection
  const filteredEmails = emails.filter(email => email.user && userFilters.has(email.user.id));

  if (loading) {
    return (
      <div className={styles.loadingContainer}>
        <RefreshCw className={styles.loadingIcon} />
        <span>メールを読み込み中...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.errorContainer}>
        <AlertCircle className={styles.errorIcon} />
        <span>{error}</span>
        <button onClick={fetchGroupEmails} className={styles.retryButton}>
          再試行
        </button>
      </div>
    );
  }

  if (emails.length === 0) {
    return (
      <div className={styles.emptyContainer}>
        <Mail className={styles.emptyIcon} />
        <h3>共有メールがありません</h3>
        <p>このグループではまだメールが共有されていません。</p>
      </div>
    );
  }

  return (
    <div className={styles.emailViewContainer}>
      {/* Header with filters */}
      <div className={styles.header}>
        <div className={styles.headerTitle}>
          <div className={styles.titleIcon}>
            <Mail />
          </div>
          <div>
            <h2>共有メール</h2>
            <p className={styles.subtitle}>{filteredEmails.length}件のメール</p>
          </div>
        </div>
        <div className={styles.headerActions}>
          <button onClick={fetchGroupEmails} className={styles.refreshButton}>
            <RefreshCw className={styles.refreshIcon} />
            更新
          </button>
        </div>
      </div>

      {/* User filters */}
      {uniqueUsers.length > 1 && (
        <div className={styles.filterSection}>
          <h3 className={styles.filterTitle}>メンバー別フィルター:</h3>
          <div className={styles.filterButtons}>
            {uniqueUsers.map(user => (
              <button
                key={user.id}
                onClick={() => toggleUserFilter(user.id)}
                className={`${styles.filterButton} ${
                  userFilters.has(user.id) ? styles.filterActive : ''
                }`}
              >
                <User className={styles.filterIcon} />
                {user.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Email list */}
      <div className={styles.emailList}>
        {filteredEmails.map(email => (
          <div key={email.id} className={styles.emailCard}>
            <div className={styles.emailHeader}>
              <div className={styles.emailFrom}>
                <span className={styles.fromName}>
                  {email.fromName || email.fromEmail}
                </span>
                <span className={styles.fromEmail}>{email.fromEmail}</span>
              </div>
              <div className={styles.emailMeta}>
                <div className={styles.sharedBy}>
                  <User className={styles.metaIcon} />
                  {email.user.name}
                </div>
                <div className={styles.receivedDate}>
                  <Calendar className={styles.metaIcon} />
                  {formatDate(email.receivedAt)}
                </div>
              </div>
            </div>
            
            <div className={styles.emailContent}>
              <h4 className={styles.emailSubject}>{email.subject}</h4>
              <p className={styles.emailSnippet}>{email.snippet}</p>
            </div>
            
            <div className={styles.emailFooter}>
              <span className={`${styles.visibilityBadge} ${styles[email.visibility]}`}>
                {email.visibility === 'public' ? '公開' : 
                 email.visibility === 'private' ? 'プライベート' : 'グループ'}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default GroupEmailView;