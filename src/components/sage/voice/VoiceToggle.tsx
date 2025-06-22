'use client';

import { useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import styles from './VoiceToggle.module.css';

interface VoiceToggleProps {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
  disabled?: boolean;
  className?: string;
}

export default function VoiceToggle({ 
  enabled, 
  onChange, 
  disabled = false,
  className = ''
}: VoiceToggleProps) {
  const [isUpdating, setIsUpdating] = useState(false);

  const handleToggle = async () => {
    if (disabled || isUpdating) return;

    setIsUpdating(true);
    try {
      onChange(!enabled);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className={`${styles.voiceToggle} ${className}`}>
      <div className={styles.toggleHeader}>
        <div className={styles.toggleTitle}>
          <div className={styles.titleIcon}>
            {enabled ? (
              <Volume2 className={styles.icon} />
            ) : (
              <VolumeX className={styles.icon} />
            )}
          </div>
          <div>
            <h3 className={styles.title}>賢者の音声</h3>
            <p className={styles.description}>
              Sage応答時に選択したキャラクターの音声で読み上げます
            </p>
          </div>
        </div>

        <button
          onClick={handleToggle}
          disabled={disabled || isUpdating}
          className={`${styles.toggleButton} ${enabled ? styles.enabled : styles.disabled}`}
          aria-label={enabled ? '音声を無効にする' : '音声を有効にする'}
        >
          <div className={`${styles.toggleSlider} ${enabled ? styles.sliderEnabled : ''}`}>
            {isUpdating && <div className={styles.loadingSpinner} />}
          </div>
        </button>
      </div>

      <div className={styles.statusSection}>
        <div className={`${styles.statusIndicator} ${enabled ? styles.statusActive : styles.statusInactive}`}>
          <div className={styles.statusDot} />
          <span className={styles.statusText}>
            {enabled ? '音声読み上げが有効です' : '音声読み上げが無効です'}
          </span>
        </div>

        {enabled && (
          <div className={styles.enabledInfo}>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>読み上げ対象:</span>
              <span className={styles.infoValue}>基本会話・短い予定提案</span>
            </div>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>除外:</span>
              <span className={styles.infoValue}>長文の予定詳細</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}