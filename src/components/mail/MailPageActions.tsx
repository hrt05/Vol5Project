'use client';

import React from 'react';
import { Mail, Brain, Share2, ListChecks, RefreshCw } from 'lucide-react';
import PageActionCard from '@/components/ui/PageActionCard';
import styles from './MailPageActions.module.css';

interface MailPageActionsProps {
  onFetchEmails: () => void;
  fetchCount: number;
  onFetchCountChange: (count: number) => void;
  onAnalyzeEmails?: () => void;
  analysisCount?: number;
  onAnalysisCountChange?: (count: number) => void;
  onGroupSync?: () => void;
  onLoadSavedTasks?: () => void;
  loading: boolean;
  isAnalyzing: boolean;
  geminiEnabled: boolean;
  hasEmails: boolean;
}

export const MailPageActions: React.FC<MailPageActionsProps> = ({
  onFetchEmails,
  fetchCount,
  onFetchCountChange,
  onAnalyzeEmails,
  analysisCount = 10,
  onAnalysisCountChange,
  onGroupSync,
  onLoadSavedTasks,
  loading,
  isAnalyzing,
  geminiEnabled,
  hasEmails
}) => {
  return (
    <PageActionCard>
      {/* メール取得 */}
      <div className={styles.actionGroup}>
        <button
          onClick={onFetchEmails}
          disabled={loading}
          className={styles.actionButton}
        >
          <Mail size={18} />
          <span>メール取得</span>
          {loading && <RefreshCw size={16} className={styles.spinning} />}
        </button>
        <select
          value={fetchCount}
          onChange={(e) => onFetchCountChange(Number(e.target.value))}
          className={styles.countSelect}
          disabled={loading}
        >
          <option value={10}>10件</option>
          <option value={20}>20件</option>
          <option value={50}>50件</option>
          <option value={100}>100件</option>
        </select>
      </div>

      {/* AI分析 */}
      {geminiEnabled && hasEmails && onAnalyzeEmails && (
        <div className={styles.actionGroup}>
          <button
            onClick={onAnalyzeEmails}
            disabled={isAnalyzing || loading}
            className={styles.actionButton}
          >
            <Brain size={18} />
            <span>AI分析</span>
            {isAnalyzing && <RefreshCw size={16} className={styles.spinning} />}
          </button>
          <select
            value={analysisCount}
            onChange={(e) => onAnalysisCountChange?.(Number(e.target.value))}
            className={styles.countSelect}
            disabled={isAnalyzing || loading}
          >
            <option value={10}>10件</option>
            <option value={20}>20件</option>
            <option value={50}>50件</option>
          </select>
        </div>
      )}

      {/* グループ同期 */}
      {hasEmails && onGroupSync && (
        <button
          onClick={onGroupSync}
          disabled={loading}
          className={styles.actionButton}
        >
          <Share2 size={18} />
          <span>グループ同期</span>
        </button>
      )}

      {/* 保存済みタスク読み込み */}
      {onLoadSavedTasks && (
        <button
          onClick={onLoadSavedTasks}
          disabled={loading}
          className={styles.actionButton}
        >
          <ListChecks size={18} />
          <span>保存済みタスク</span>
        </button>
      )}
    </PageActionCard>
  );
};
