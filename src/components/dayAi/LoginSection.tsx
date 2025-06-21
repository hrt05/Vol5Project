// src/components/LoginSection.tsx
import { signIn } from 'next-auth/react';
import styles from '../../app/schedule/Schedule.module.css';

export default function LoginSection() {
  return (
    <div className={styles.container}>
      <div className={styles.loginSection}>
        <h1 className={styles.title}>一日のスケジュール音声案内</h1>
        <p className={styles.description}>
          Googleカレンダーと連携して、AIがあなたの一日をまとめて音声で教えます
        </p>
        <button 
          onClick={() => signIn('google')} 
          className={`${styles.button} ${styles.primaryButton}`}
        >
          Googleでログイン
        </button>
      </div>
    </div>
  );
}