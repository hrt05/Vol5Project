'use client';

import React from 'react';
import { AlertCircle } from 'lucide-react';
import styles from '../calendar/Calendar.module.css';

interface ErrorMessageProps {
  message: string;
}

const ErrorMessage: React.FC<ErrorMessageProps> = ({ message }) => {
  return (
    <div className={styles.error}>
      <AlertCircle size={20} />
      <span className={styles.errorText}>{message}</span>
    </div>
  );
};

export default ErrorMessage;