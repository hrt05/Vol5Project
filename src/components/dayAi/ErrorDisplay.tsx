// src/components/ErrorDisplay.tsx
import styles from '../../app/schedule/Schedule.module.css';

interface ErrorDisplayProps {
  error: string;
  onRetry?: () => void;
}

export default function ErrorDisplay({ error, onRetry }: ErrorDisplayProps) {
  return (
    <div className={styles.errorSection}>
      <div className={styles.error}>
        <div className={styles.errorIcon}>⚠️</div>
        <div className={styles.errorContent}>
          <h4 className={styles.errorTitle}>エラーが発生しました</h4>
          <p className={styles.errorMessage}>{error}</p>
          {onRetry && (
            <button 
              onClick={onRetry}
              className={`${styles.button} ${styles.secondaryButton} ${styles.retryButton}`}
            >
              再試行
            </button>
          )}
        </div>
      </div>
    </div>
  );
}