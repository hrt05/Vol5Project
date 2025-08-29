'use client';

import React from 'react';
import { Mail, CheckSquare } from 'lucide-react';
import styles from '../Gmail.module.css';

interface TabSectionProps {
  activeTab: 'emails' | 'tasks';
  onTabChange: (tab: 'emails' | 'tasks') => void;
  emailCount: number;
  taskCount: number;
}

const TabSection: React.FC<TabSectionProps> = ({
  activeTab,
  onTabChange,
  emailCount,
  taskCount
}) => {
  return (
    <div className={styles.tabSection}>
      <div className={styles.tabButtons}>
        <button
          onClick={() => onTabChange('emails')}
          className={`${styles.tabButton} ${activeTab === 'emails' ? styles.tabButtonActive : ''}`}
        >
          <Mail className={styles.tabIcon} size={20} />
          全メール ({emailCount})
        </button>
        <button
          onClick={() => onTabChange('tasks')}
          className={`${styles.tabButton} ${activeTab === 'tasks' ? styles.tabButtonActive : ''}`}
        >
          <CheckSquare className={styles.tabIcon} size={20} />
          タスク ({taskCount})
        </button>
      </div>
    </div>
  );
};

export default TabSection;