'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';
import styles from '../calendar/Calendar.module.css';

interface LoadingSpinnerProps {
  message?: string;
  size?: number;
  color?: string;
}

const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ 
  message = "読み込み中...", 
  size = 32, 
  color = "#2563eb" 
}) => {
  return (
    <div className={styles.emptyState}>
      <Loader2 
        size={size} 
        color={color} 
        className={styles.spinner}
      />
      <p className={styles.emptyStateText}>{message}</p>
    </div>
  );
};

export default LoadingSpinner;