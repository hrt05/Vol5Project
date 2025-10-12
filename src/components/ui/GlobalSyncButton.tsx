'use client';

import React from 'react';
import { RefreshCw } from 'lucide-react';
import styles from './GlobalSyncButton.module.css';

interface GlobalSyncButtonProps {
  onSync: () => void;
  isSyncing: boolean;
}

export default function GlobalSyncButton({ onSync, isSyncing }: GlobalSyncButtonProps) {
  return (
    <button
      className={`${styles.syncButton} ${isSyncing ? styles.syncing : ''}`}
      onClick={onSync}
      disabled={isSyncing}
      title="データを再取得"
    >
      <RefreshCw
        className={`${styles.icon} ${isSyncing ? styles.spinning : ''}`}
        size={20}
      />
    </button>
  );
}
