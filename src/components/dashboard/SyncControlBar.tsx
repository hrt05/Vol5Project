'use client';

import React from 'react';
import { RefreshCw } from 'lucide-react';
import styles from './Dashboard.module.css';

interface SyncControlBarProps {
  autoSyncInterval: number;
  autoSyncEnabled: boolean;
  lastEmailSync: string | null;
  lastCalendarSync: string | null;
  isSyncing: boolean;
  onIntervalChange: (interval: number) => void;
  onManualSync: () => void;
}

export const SyncControlBar: React.FC<SyncControlBarProps> = ({
  autoSyncInterval,
  autoSyncEnabled,
  lastEmailSync,
  lastCalendarSync,
  isSyncing,
  onIntervalChange,
  onManualSync
}) => {
  const formatRelativeTime = (dateString: string | null): string => {
    if (!dateString) return '未同期';

    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'たった今';
    if (diffMins < 60) return `${diffMins}分前`;

    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}時間前`;

    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}日前`;
  };

  const lastSyncTime = lastEmailSync || lastCalendarSync;

  return (
    <div className={styles.syncControlBar}>
      <div className={styles.syncSettings}>
        <label className={styles.syncLabel}>自動同期:</label>
        <select
          value={autoSyncInterval}
          onChange={(e) => onIntervalChange(Number(e.target.value))}
          className={styles.syncSelect}
          disabled={isSyncing}
        >
          <option value={600}>10分ごと</option>
          <option value={1800}>30分ごと</option>
          <option value={3600}>1時間ごと</option>
          <option value={10800}>3時間ごと</option>
          <option value={0}>オフ</option>
        </select>
      </div>

      <div className={styles.syncStatus}>
        <span className={styles.lastSyncTime}>
          最終更新: {formatRelativeTime(lastSyncTime)}
        </span>
      </div>

      <button
        onClick={onManualSync}
        className={`${styles.manualSyncButton} ${isSyncing ? styles.syncing : ''}`}
        disabled={isSyncing}
      >
        <RefreshCw className={isSyncing ? styles.spinning : ''} size={16} />
        <span>{isSyncing ? '同期中...' : '手動更新'}</span>
      </button>
    </div>
  );
};

export default SyncControlBar;
