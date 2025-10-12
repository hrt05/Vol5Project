'use client';

import React from 'react';
import styles from './PageActionCard.module.css';

interface PageActionCardProps {
  children: React.ReactNode;
  className?: string;
}

export default function PageActionCard({ children, className = '' }: PageActionCardProps) {
  return (
    <div className={`${styles.card} ${className}`}>
      <div className={styles.cardContent}>
        {children}
      </div>
    </div>
  );
}
