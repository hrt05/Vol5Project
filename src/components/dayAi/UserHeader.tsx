// src/components/UserHeader.tsx
import { signOut } from 'next-auth/react';
import { Session } from 'next-auth';
import styles from '../../app/schedule/Schedule.module.css';

interface UserHeaderProps {
  session: Session;
}

export default function UserHeader({ session }: UserHeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.userInfo}>
        <img 
          src={session.user?.image || ''} 
          alt="Profile" 
          className={styles.userImage}
        />
        <div>
          <h1 className={styles.title}>おはようございます、{session.user?.name}さん</h1>
          <p className={styles.description}>今日のスケジュールをお聞かせします</p>
        </div>
        <button 
          onClick={() => signOut()} 
          className={`${styles.button} ${styles.secondaryButton}`}
        >
          ログアウト
        </button>
      </div>
    </header>
  );
}