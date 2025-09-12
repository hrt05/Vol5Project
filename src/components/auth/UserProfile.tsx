"use client";

import { signOut } from "next-auth/react";
import type { Session } from "next-auth";
import Image from "next/image";
import styles from "@/app/page.module.css";

type UserProfileProps = {
  session: Session;
};

export default function UserProfile({ session }: UserProfileProps) {
  // 画像URLを変数に入れておくと、コードが読みやすくなります
  const userImage = session.user?.image;

  return (
    <>
      <h1 className={styles.title}>ようこそ!</h1>
      <div className={styles.userInfo}>
        {/* userImageが存在する場合にのみ<img>タグを描画する */}
        {userImage ? (
          <Image
            src={userImage}
            alt="プロフィール画像"
            width={80}
            height={80}
            className={styles.avatar}
          />
        ) : (
          // 画像がない場合のプレースホルダー（任意）
          <div className={styles.avatarPlaceholder}>
            <span>{session.user?.name?.charAt(0)}</span>
          </div>
        )}
        <div className={styles.userDetails}>
          <p className={styles.userName}>{session.user?.name}</p>
          <p className={styles.userEmail}>{session.user?.email}</p>
        </div>
      </div>
      <div className={styles.actionButtons}>
        <a href="/calendar" className={styles.serviceButton}>
          📅 カレンダー
        </a>
        <a href="/mail" className={styles.serviceButton}>
          📧 メール
        </a>
        <a href="/groups" className={styles.serviceButton}>
          👥 グループ
        </a>
        <a href="/sage" className={styles.serviceButton}>
          🧙‍♂️ 賢者
        </a>
      </div>
      <button onClick={() => {
        // ローカルストレージとセッションストレージをクリア
        localStorage.clear();
        sessionStorage.clear();
        
        // タスク関連のキャッシュをクリア
        const keysToRemove = [
          'completedTasks',
          'scheduledTasks',
          'userPreferences',
          'dashboardData',
          'mailData',
          'calendarData'
        ];
        
        keysToRemove.forEach(key => {
          localStorage.removeItem(key);
          sessionStorage.removeItem(key);
        });
        
        console.log('✅ ローカルデータをクリアしました');
        signOut();
      }} className={styles.logoutButton}>
        ログアウト
      </button>
    </>
  );
}