'use client';

import React, { useState } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Settings, User, LogOut } from 'lucide-react';
import Image from 'next/image';
import styles from './Header.module.css';

interface HeaderProps {
  title?: string;
  showBackButton?: boolean;
  backButtonText?: string;
  backPath?: string;
}

export default function Header({
  title = 'ダッシュボード',
  showBackButton = false,
  backButtonText = 'ダッシュボード',
  backPath = '/'
}: HeaderProps) {
  const { data: session } = useSession();
  const router = useRouter();
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleBackClick = () => {
    router.push(backPath);
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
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
      
      await signOut({ redirect: true, callbackUrl: '/' });
    } catch (error) {
      console.error('Logout error:', error);
      setIsLoggingOut(false);
    }
  };

  const handleSettingsClick = () => {
    setShowSettingsModal(true);
  };

  const handleModalClose = () => {
    setShowSettingsModal(false);
  };

  const handleSageSettingsClick = () => {
    router.push('/sage');
    setShowSettingsModal(false);
  };

  if (!session) {
    return null;
  }

  return (
    <>
      <div className={styles.header}>
        <div className={styles.headerContent}>
          
          <div className={styles.userInfo}>
            <div className={styles.avatar}>
              {session.user?.image ? (
                <Image 
                  src={session.user.image} 
                  alt="プロフィール" 
                  className={styles.avatarImage} 
                  width={40} 
                  height={40} 
                />
              ) : (
                <User className={styles.avatarIcon} />
              )}
            </div>
            <div className={styles.userText}>
              <h1 className={styles.welcomeText}>
                {title || 'おかえりなさい'}
              </h1>
              <p className={styles.userName}>{session.user?.name}</p>
            </div>
          </div>
          
          <button 
            className={styles.settingsButton}
            onClick={handleSettingsClick}
          >
            <Settings className={styles.settingsIcon} />
          </button>
        </div>
      </div>

      {/* 設定モーダル */}
      <div 
        className={`${styles.modalOverlay} ${showSettingsModal ? styles.visible : ''}`} 
        onClick={handleModalClose}
      >
        <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
          <div className={styles.modalHeader}>
            <div className={styles.modalIcon}>
              {session.user?.image ? (
                <Image 
                  src={session.user.image} 
                  alt="プロフィール" 
                  width={48} 
                  height={48} 
                />
              ) : (
                <User />
              )}
            </div>
            <div className={styles.modalUserInfo}>
              <h3>{session.user?.name}</h3>
              <p>{session.user?.email}</p>
            </div>
          </div>
          
          <div className={styles.modalMenu}>
            <button 
              className={styles.menuItem}
              onClick={handleSageSettingsClick}
            >
              <Settings className={styles.menuIcon} />
              Sage AI設定
            </button>
            
            <div className={styles.menuDivider} />
            
            <button 
              className={`${styles.menuItem} ${styles.logoutItem}`}
              onClick={handleLogout}
              disabled={isLoggingOut}
            >
              {isLoggingOut ? (
                <>
                  <div className={styles.spinner}></div>
                  ログアウト中...
                </>
              ) : (
                <>
                  <LogOut className={styles.menuIcon} />
                  ログアウト
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}