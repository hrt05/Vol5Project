'use client';

import React from 'react';
import { signIn, signOut, useSession } from 'next-auth/react';
import { Calendar, Loader2, LogOut } from 'lucide-react';
import styles from './Calendar.module.css';

interface CalendarActionsProps {
  loading: boolean;
  onRefresh: () => void;
}

const CalendarActions: React.FC<CalendarActionsProps> = ({
  loading,
  onRefresh,
}) => {
  const { data: session, status } = useSession();

  const handleSignIn = () => {
    signIn('google');
  };

  const handleSignOut = () => {
    signOut();
  };

  // NextAuthのセッションがない場合
  if (status === 'loading') {
    return (
      <button disabled className={`${styles.button} ${styles.buttonDisabled}`}>
        <Loader2 size={16} className={styles.spinner} />
        <span>確認中...</span>
      </button>
    );
  }

  if (status === 'unauthenticated' || !session) {
    return (
      <button
        onClick={handleSignIn}
        className={`${styles.button} ${styles.buttonPrimary}`}
      >
        Googleアカウントでログイン
      </button>
    );
  }

  return (
    <div className={styles.buttonGroup}>
      <button
        onClick={onRefresh}
        disabled={loading}
        className={`${styles.button} ${styles.buttonSuccess} ${loading ? styles.buttonDisabled : ''}`}
      >
        {loading ? (
          <Loader2 size={16} className={styles.spinner} />
        ) : (
          <Calendar size={16} />
        )}
        <span>更新</span>
      </button>
      
      <button
        onClick={handleSignOut}
        className={`${styles.button} ${styles.buttonGray}`}
      >
        <LogOut size={16} />
        <span>ログアウト</span>
      </button>
    </div>
  );
};

export default CalendarActions;