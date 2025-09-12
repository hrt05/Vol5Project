'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { Calendar, Mail, Users, Home } from 'lucide-react';
import styles from './NavigationBar.module.css';

interface NavigationBarProps {
  currentPage?: 'home' | 'mail' | 'calendar' | 'groups';
}

export default function NavigationBar({ currentPage }: NavigationBarProps) {
  const router = useRouter();

  const navigationItems = [
    {
      key: 'home',
      icon: <Home className={styles.navIcon} />,
      title: 'ダッシュボード',
      href: '/',
    },
    {
      key: 'mail',
      icon: <Mail className={styles.navIcon} />,
      title: 'メール',
      href: '/mail',
    },
    {
      key: 'calendar',
      icon: <Calendar className={styles.navIcon} />,
      title: 'カレンダー',
      href: '/calendar',
    },
    {
      key: 'groups',
      icon: <Users className={styles.navIcon} />,
      title: 'グループ',
      href: '/groups',
    },
  ];

  const handleNavigation = (href: string) => {
    router.push(href);
  };

  return (
    <div className={styles.navigationBar}>
      {navigationItems.map((item) => (
        <button
          key={item.key}
          className={`${styles.navButton} ${
            currentPage === item.key ? styles.activeNavButton : ''
          }`}
          onClick={() => handleNavigation(item.href)}
        >
          {item.icon}
          <span className={styles.navButtonText}>{item.title}</span>
        </button>
      ))}
    </div>
  );
}