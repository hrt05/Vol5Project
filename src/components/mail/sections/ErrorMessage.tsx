'use client';

import React from 'react';
import { AlertCircle } from 'lucide-react';
import styles from '../Gmail.module.css';

interface ErrorMessageProps {
  error: string;
  isSuccess?: boolean;
}

const ErrorMessage: React.FC<ErrorMessageProps> = ({ error, isSuccess = false }) => {
  if (!error) return null;

  return (
    <div className={`${styles.errorMessage} ${isSuccess ? styles.successMessage : ''}`}>
      <AlertCircle className={styles.errorIcon} size={20} />
      <p>{error}</p>
    </div>
  );
};

export default ErrorMessage;