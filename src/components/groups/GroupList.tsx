'use client';

import React from 'react';
import { Sparkles } from 'lucide-react';
import GroupCard from './GroupCard';
import styles from './GroupList.module.css';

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

interface GroupListProps {
  groups: Group[];
  loading: boolean;
  selectedGroupId?: string;
  onGroupSelect?: (groupId: string) => void;
  onAddMember?: (groupId: string) => void;
  onShowSettings?: (group: Group) => void;
}

const GroupList: React.FC<GroupListProps> = ({
  groups,
  loading,
  selectedGroupId,
  onGroupSelect,
  onAddMember,
  onShowSettings
}) => {
  if (loading && groups.length === 0) {
    return (
      <div className={styles.loading}>
        <div className={styles.loadingSpinner}></div>
        グループを読み込み中...
      </div>
    );
  }

  if (groups.length === 0 && !loading) {
    return (
      <div className={styles.emptyState}>
        <Sparkles className={styles.emptyIcon} />
        <h3 className={styles.emptyTitle}>新しいスタートを切りましょう</h3>
        <p className={styles.emptyDescription}>
          グループを作成してチームメンバーとコラボレーションを始めましょう
        </p>
        <div className={styles.emptyHint}>
          🚀 「新規作成」ボタンで最初のプロジェクトを作成してください
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {groups.map((group) => (
        <GroupCard
          key={group.id}
          group={group}
          isSelected={selectedGroupId === group.id}
          onSelect={onGroupSelect}
          onAddMember={onAddMember}
          onShowSettings={onShowSettings}
        />
      ))}
    </div>
  );
};

export default GroupList;