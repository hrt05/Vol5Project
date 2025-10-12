'use client';

import React from 'react';
import { Lightbulb, RefreshCw } from 'lucide-react';
import styles from './Dashboard.module.css';

interface SageAdviceCardProps {
  taskAdvice: string | null;
  lifeSupportAdvice: string | null;
  isGenerating: boolean;
  onRegenerate: () => void;
}

export const SageAdviceCard: React.FC<SageAdviceCardProps> = ({
  taskAdvice,
  lifeSupportAdvice,
  isGenerating,
  onRegenerate
}) => {
  return (
    <div className={styles.adviceContainer}>
      {/* タスクアドバイス */}
      {taskAdvice && (
        <div className={styles.adviceSection}>
          <div className={styles.adviceHeader}>
            <div className={styles.adviceTitle}>
              <Lightbulb className={styles.adviceIcon} size={20} />
              <span>賢者からのアドバイス</span>
            </div>
            {isGenerating && (
              <div className={styles.loadingIndicator}>
                <RefreshCw className={styles.spinning} size={14} />
                <span>生成中...</span>
              </div>
            )}
          </div>
          <p className={styles.adviceText}>{taskAdvice}</p>
        </div>
      )}

      {/* 生活サポート提案 */}
      {lifeSupportAdvice && (
        <div className={styles.adviceSection}>
          <div className={styles.adviceHeader}>
            <div className={styles.adviceTitle}>
              <Lightbulb className={styles.adviceIcon} size={20} />
              <span>生活サポート提案</span>
            </div>
          </div>
          <p className={styles.adviceText}>{lifeSupportAdvice}</p>
        </div>
      )}

      {/* アドバイスがない場合 */}
      {!taskAdvice && !lifeSupportAdvice && !isGenerating && (
        <div className={styles.advicePlaceholder}>
          <Lightbulb className={styles.placeholderIcon} size={32} />
          <p>アドバイスを生成中...</p>
          <button onClick={onRegenerate} className={styles.regenerateButton}>
            生成する
          </button>
        </div>
      )}

      {/* 再生成ボタン */}
      {(taskAdvice || lifeSupportAdvice) && !isGenerating && (
        <button
          onClick={onRegenerate}
          className={styles.regenerateButtonSmall}
          title="アドバイスを再生成"
        >
          <RefreshCw size={14} />
          <span>再生成</span>
        </button>
      )}
    </div>
  );
};

export default SageAdviceCard;
