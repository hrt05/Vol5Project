'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { Users } from 'lucide-react';
import { GroupList, CreateGroupForm } from './groups';
import styles from './GroupManager.module.css';

interface Group {
  id: string;
  name: string;
  description?: string;
  owner: {
    id: string;
    name: string;
    email: string;
  };
  members: Array<{
    id: string;
    role: string;
    provider?: string; // クロスプラットフォーム対応
    user: {
      id: string;
      name: string;
      email: string;
    };
  }>;
  _count?: {
    events: number;
  };
}

interface GroupManagerProps {
  onGroupSelect?: (group: Group | null) => void;
  selectedGroupId?: string;
  onCreateGroup?: () => void;
  onShowSettings?: (group: Group) => void;
  onAddMember?: (groupId: string) => void;
}

const GroupManager: React.FC<GroupManagerProps> = ({ onGroupSelect, selectedGroupId, onShowSettings, onAddMember }) => {
  const { status } = useSession();
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);

  useEffect(() => {
    if (status === 'authenticated') {
      fetchGroups();
    }
  }, [status]);

  const fetchGroups = async () => {
    try {
      const response = await fetch('/api/groups');
      if (response.ok) {
        const data = await response.json();
        setGroups(data.groups);
      } else {
        setError('グループの取得に失敗しました');
      }
    } catch {
      setError('グループの取得中にエラーが発生しました');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateGroup = async (data: {
    name: string;
    description: string;
    memberEmails: string[];
  }) => {
    setLoading(true);

    try {
      const memberEmails = data.memberEmails.filter(email => email.trim() !== '');
      
      const response = await fetch('/api/groups', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: data.name,
          description: data.description,
          memberEmails
        }),
      });

      if (response.ok) {
        const responseData = await response.json();
        setGroups([...groups, responseData.group]);
        
        // 招待結果を表示
        if (responseData.invites && responseData.invites.length > 0) {
          const successInvites = responseData.invites.filter((inv: {status: string}) => inv.status === 'invited');
          const mailSentCount = responseData.invites.filter((inv: {mailSent?: boolean}) => inv.mailSent === true).length;
          const mailFailedCount = responseData.invites.filter((inv: {mailSent?: boolean}) => inv.mailSent === false).length;
          const gmailSentCount = responseData.invites.filter((inv: {mailMethod?: string}) => inv.mailMethod === 'gmail').length;
          const smtpSentCount = responseData.invites.filter((inv: {mailMethod?: string}) => inv.mailMethod === 'smtp').length;
          
          if (successInvites.length > 0) {
            let message = `グループを作成し、${successInvites.length}人に招待を送信しました`;
            if (mailSentCount > 0) {
              message += `\n✅ メール送信成功: ${mailSentCount}人`;
              if (gmailSentCount > 0) {
                message += ` (Gmail経由: ${gmailSentCount}人`;
                if (smtpSentCount > 0) {
                  message += `, SMTP経由: ${smtpSentCount}人)`;
                } else {
                  message += ')';
                }
              } else if (smtpSentCount > 0) {
                message += ` (SMTP経由: ${smtpSentCount}人)`;
              }
            }
            if (mailFailedCount > 0) {
              message += `\n⚠️ メール送信失敗: ${mailFailedCount}人 (招待URLは手動で共有してください)`;
            }
            alert(message);
          } else {
            alert('グループを作成しました');
          }
        } else {
          alert('グループを作成しました');
        }
        
        setShowCreateForm(false);
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'グループの作成に失敗しました');
      }
    } catch {
      setError('グループの作成中にエラーが発生しました');
    } finally {
      setLoading(false);
    }
  };




  if (status === 'loading') {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>
          <div className={styles.loadingSpinner}></div>
          読み込み中...
        </div>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return (
      <div className={styles.container}>
        <div className={styles.authMessage}>
          ログインが必要です
        </div>
      </div>
    );
  }

  if (loading && groups.length === 0) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>
          <div className={styles.loadingSpinner}></div>
          グループを読み込み中...
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.headerTitle}>
          <div className={styles.titleIcon}>
            <Users />
          </div>
          <div className={styles.titleContent}>
            <h2 className={styles.titleText}>チーム管理</h2>
            <p className={styles.titleSubtitle}>プロジェクトとメンバー</p>
          </div>
        </div>
      </div>

      {error && (
        <div className={styles.errorMessage}>
          <span className={styles.errorIcon}>⚠️</span>
          <span className={styles.errorText}>{error}</span>
        </div>
      )}

      <CreateGroupForm
        isOpen={showCreateForm}
        onClose={() => setShowCreateForm(false)}
        onSubmit={handleCreateGroup}
        loading={loading}
      />

      <GroupList
        groups={groups}
        loading={loading}
        selectedGroupId={selectedGroupId}
        onGroupSelect={(groupId) => {
          const group = groups.find(g => g.id === groupId);
          onGroupSelect?.(group || null);
        }}
        onAddMember={onAddMember}
        onShowSettings={onShowSettings}
      />


    </div>
  );
};

export default GroupManager;