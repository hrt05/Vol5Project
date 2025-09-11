'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { Calendar, Mail, Users, MessageCircle } from 'lucide-react';
import styles from './NavigationBar.module.css';

interface NavigationBarProps {
  currentPage?: 'home' | 'mail' | 'calendar' | 'groups' | 'sage';
}

export default function NavigationBar({ currentPage }: NavigationBarProps) {
  const router = useRouter();

  const navigationItems = [
    {
      key: 'mail',
      icon: <Mail className={styles.navIcon} />,
      title: 'Gmail',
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
    {
      key: 'sage',
      icon: <MessageCircle className={styles.navIcon} />,
      title: 'Sage AI',
      href: '/sage',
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