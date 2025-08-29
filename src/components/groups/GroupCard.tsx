'use client';

import React from 'react';
import { Users, Calendar, Mail, Settings, UserPlus } from 'lucide-react';
import styles from './GroupCard.module.css';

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

interface GroupCardProps {
  group: Group;
  isSelected?: boolean;
  onSelect?: (groupId: string) => void;
  onAddMember?: (groupId: string) => void;
  onShowSettings?: (group: Group) => void;
}

const GroupCard: React.FC<GroupCardProps> = ({
  group,
  isSelected = false,
  onSelect,
  onAddMember,
  onShowSettings
}) => {
  return (
    <div
      className={`${styles.card} ${isSelected ? styles.selected : ''}`}
      onClick={() => onSelect?.(group.id)}
    >
      <div className={styles.cardHeader}>
        <div className={styles.groupInfo}>
          <h3 className={styles.groupName}>{group.name}</h3>
          {group.description && (
            <p className={styles.groupDescription}>{group.description}</p>
          )}
          <div className={styles.groupMeta}>
            <span className={styles.metaItem}>
              <Users className={styles.metaIcon} />
              {group.members.length} メンバー
            </span>
            <span className={styles.metaItem}>
              <Calendar className={styles.metaIcon} />
              {group._count?.events || 0} イベント
            </span>
            <span className={styles.metaItem}>
              <Mail className={styles.metaIcon} />
              作成者: {group.owner.name}
            </span>
          </div>
        </div>
        <div className={styles.cardActions}>
          <button 
            onClick={(e) => {
              e.stopPropagation();
              onAddMember?.(group.id);
            }}
            className={`${styles.actionButton} ${styles.primary}`}
            title="メンバーを追加"
            aria-label="メンバーを追加"
          >
            <UserPlus className={styles.actionButtonIcon} />
            招待
          </button>
          <button 
            className={styles.settingsButton}
            title="グループ設定"
            aria-label="グループ設定"
            onClick={(e) => {
              e.stopPropagation();
              onShowSettings?.(group);
            }}
          >
            <Settings className={styles.actionButtonIcon} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default GroupCard;