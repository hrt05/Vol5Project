'use client';

import React from 'react';
import { User } from 'lucide-react';
import styles from '../Gmail.module.css';

interface AuthSectionProps {
  isAuthenticated: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  providerName?: string;
}

const AuthSection: React.FC<AuthSectionProps> = ({
  isAuthenticated,
  onSignIn,
  onSignOut,
  providerName = 'Google'
}) => {
  return (
    <div className={styles.authSection}>
      <h2 className={styles.authTitle}>認証</h2>
      {!isAuthenticated ? (
        <button onClick={onSignIn} className={styles.signInButton}>
          {providerName}でサインイン
        </button>
      ) : (
        <div className={styles.authSuccess}>
          <div className={styles.authStatus}>
            <User className={styles.authIcon} size={20} />
            認証済み
          </div>
          <button onClick={onSignOut} className={styles.signOutButton}>
            サインアウト
          </button>
        </div>
      )}
    </div>
  );
};

export default AuthSection;