'use client';

import React from 'react';
import { Share2, Sparkles } from 'lucide-react';
import PageActionCard from '@/components/ui/PageActionCard';
import styles from './CalendarPageActions.module.css';

interface CalendarPageActionsProps {
  onSync?: () => void;
  onGetAdvice?: () => void;
  onGetDiverseAdvice?: () => void;
  hasEvents: boolean;
  loadingAdvice: boolean;
}

export const CalendarPageActions: React.FC<CalendarPageActionsProps> = ({
  onSync,
  onGetAdvice,
  onGetDiverseAdvice,
  hasEvents,
  loadingAdvice
}) => {
  return (
    <PageActionCard>
      {/* AIアドバイス取得 */}
      {onGetAdvice && (
        <button
          onClick={onGetAdvice}
          disabled={loadingAdvice}
          className={styles.actionButton}
        >
          <Sparkles size={18} />
          <span>アドバイス取得</span>
        </button>
      )}

      {/* 多様なアドバイス取得 */}
      {onGetDiverseAdvice && (
        <button
          onClick={onGetDiverseAdvice}
          disabled={loadingAdvice}
          className={styles.actionButton}
        >
          <Sparkles size={18} />
          <span>多様なアドバイス</span>
        </button>
      )}

      {/* グループ同期 */}
      {hasEvents && onSync && (
        <button
          onClick={onSync}
          className={styles.actionButton}
        >
          <Share2 size={18} />
          <span>グループ同期</span>
        </button>
      )}
    </PageActionCard>
  );
};
