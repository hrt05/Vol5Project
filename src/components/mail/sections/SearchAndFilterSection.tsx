'use client';

import React from 'react';
import { Search, X, CalendarPlus, RefreshCw, Brain, Calendar, Users } from 'lucide-react';
import styles from '../Gmail.module.css';
import type { TaskData } from '../../../types/email';

interface SearchAndFilterSectionProps {
  // 検索関連
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onClearSearch: () => void;
  searchResults: {
    emails: number;
    tasks: number;
  };

  // フィルター関連 (タスクタブの場合のみ)
  activeTab: 'emails' | 'tasks';
  priorityFilter?: 'all' | 'high' | 'medium' | 'low';
  onPriorityFilterChange?: (priority: 'all' | 'high' | 'medium' | 'low') => void;
  showCompleted?: boolean;
  onShowCompletedChange?: (show: boolean) => void;

  // 統計情報
  stats?: {
    total: number;
    completed: number;
    scheduled: number;
  };

  // アクション
  onFetchEmails: () => void;
  onAnalyzeEmails?: () => void;
  onScheduleAllTasks?: () => void;
  onGroupSync?: () => void;
  loading: boolean;
  isAnalyzing: boolean;
  isScheduling?: boolean;
  geminiEnabled: boolean;
  calendarEnabled: boolean;
  tasks?: TaskData[];
  hasEmails?: boolean;
  
  // 件数設定
  analysisCount?: number;
  onAnalysisCountChange?: (count: number) => void;
  fetchCount?: number;
  onFetchCountChange?: (count: number) => void;

  // グループ同期ダイアログ関連
  showMailSyncDialog?: boolean;
  syncGroups?: Array<{id: string; name: string}>;
  selectedSyncGroup?: string;
  onSelectedSyncGroupChange?: (groupId: string) => void;
  onCloseSyncDialog?: () => void;
  onSyncToGroups?: () => void;
}

const SearchAndFilterSection: React.FC<SearchAndFilterSectionProps> = ({
  searchQuery,
  onSearchChange,
  onClearSearch,
  searchResults,
  activeTab,
  priorityFilter,
  onPriorityFilterChange,
  showCompleted,
  onShowCompletedChange,
  stats,
  onFetchEmails,
  onAnalyzeEmails,
  onScheduleAllTasks,
  onGroupSync,
  loading,
  isAnalyzing,
  isScheduling,
  geminiEnabled,
  calendarEnabled,
  tasks,
  hasEmails,
  analysisCount = 10,
  onAnalysisCountChange,
  fetchCount = 10,
  onFetchCountChange,
  showMailSyncDialog = false,
  syncGroups = [],
  selectedSyncGroup = '',
  onSelectedSyncGroupChange,
  onCloseSyncDialog,
  onSyncToGroups
}) => {
  return (
    <div className={styles.controlsSection}>
      {/* グループ同期ダイアログ（上部配置） */}
      {hasEmails && onGroupSync && showMailSyncDialog && (
        <div 
          className={styles.groupSyncDialogOverlay}
          onClick={onCloseSyncDialog}
        >
          <div 
            className={styles.groupSyncDialog}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.groupSyncDialogContent}>
              <h3 className={styles.groupSyncDialogTitle}>グループにメールを同期</h3>
              <div className={styles.groupSyncDialogBody}>
                <label className={styles.groupSyncLabel}>
                  同期先グループを選択
                </label>
                <select
                  value={selectedSyncGroup}
                  onChange={(e) => onSelectedSyncGroupChange?.(e.target.value)}
                  className={styles.groupSyncSelect}
                >
                  <option value="">グループを選択してください</option>
                  {syncGroups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.groupSyncDialogActions}>
                <button
                  onClick={onCloseSyncDialog}
                  className={styles.groupSyncCancelButton}
                >
                  キャンセル
                </button>
                <button
                  onClick={onSyncToGroups}
                  disabled={!selectedSyncGroup}
                  className={styles.groupSyncExecuteButton}
                >
                  同期実行
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* メール取得・API状態表示 */}
      <div className={styles.fetchSection}>
        <div className={styles.fetchControls}>
          <div className={styles.fetchSection}>
            <button 
              onClick={onFetchEmails} 
              disabled={loading || isAnalyzing} 
              className={styles.fetchButton}
            >
              <RefreshCw className={`${styles.fetchIcon} ${(loading || isAnalyzing) ? styles.spinning : ''}`} size={20} />
              {isAnalyzing ? 'AI分析中...' : loading ? 'メール取得中...' : `メール取得 (${fetchCount}件)`}
            </button>
            <div className={styles.fetchCountWrapper}>
              <label htmlFor="fetchCount" className={styles.fetchCountLabel}>
                取得件数:
              </label>
              <select
                id="fetchCount"
                value={fetchCount}
                onChange={(e) => onFetchCountChange?.(Number(e.target.value))}
                disabled={loading || isAnalyzing}
                className={styles.fetchCountSelect}
              >
                {[...Array(46)].map((_, i) => (
                  <option key={i + 5} value={i + 5}>
                    {i + 5}件
                  </option>
                ))}
              </select>
            </div>
          </div>
          
          {geminiEnabled && onAnalyzeEmails && (
            <div className={styles.analyzeSection}>
              <button 
                onClick={onAnalyzeEmails} 
                disabled={loading || isAnalyzing} 
                className={styles.analyzeButton}
              >
                <Brain className={`${styles.analyzeIcon} ${isAnalyzing ? styles.spinning : ''}`} size={20} />
                {isAnalyzing ? 'AI分析中...' : `AI分析実行 (${analysisCount}件)`}
              </button>
              <div className={styles.analysisCountWrapper}>
                <label htmlFor="analysisCount" className={styles.analysisCountLabel}>
                  分析件数:
                </label>
                <select
                  id="analysisCount"
                  value={analysisCount}
                  onChange={(e) => onAnalysisCountChange?.(Number(e.target.value))}
                  disabled={loading || isAnalyzing}
                  className={styles.analysisCountSelect}
                >
                  {[...Array(30)].map((_, i) => (
                    <option key={i + 1} value={i + 1}>
                      {i + 1}件
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
          
          {geminiEnabled && (
            <div className={styles.geminiStatus}>
              <Brain className={styles.geminiIcon} size={16} />
              <span className={styles.geminiText}>Gemini AI分析有効</span>
            </div>
          )}
          
          {calendarEnabled && (
            <div className={styles.calendarStatus}>
              <Calendar className={styles.calendarIcon} size={16} />
              <span className={styles.calendarText}>Calendar連携有効</span>
            </div>
          )}
          
          {hasEmails && onGroupSync && (
            <button
              onClick={onGroupSync}
              className={styles.groupSyncButton}
            >
              <Users className={styles.groupSyncIcon} size={16} />
              グループ同期
            </button>
          )}
        </div>
        
        {isAnalyzing && (
          <div className={styles.analysisProgress}>
            <Brain className={styles.analysisIcon} size={16} />
            <span>Gemini AIがメールを分析中です...</span>
          </div>
        )}
      </div>

      {/* 検索ボックス */}
      <div className={styles.searchSection}>
        <div className={styles.searchInputWrapper}>
          <div className={styles.searchIcon}>
            <Search className={styles.searchIconSvg} />
          </div>
          <input
            type="text"
            placeholder="メールとタスクを検索... (件名、送信者、内容)"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className={styles.searchInput}
          />
          {searchQuery && (
            <button
              onClick={onClearSearch}
              className={styles.clearButton}
            >
              <X className={styles.clearIcon} />
            </button>
          )}
        </div>
        {searchQuery && (
          <div className={styles.searchResults}>
            検索結果: メール {searchResults.emails}件, タスク {searchResults.tasks}件
            {activeTab === 'tasks' && (priorityFilter !== 'all' || !showCompleted) && (
              <span className={styles.filterApplied}>
                (フィルター適用中)
              </span>
            )}
          </div>
        )}
      </div>

      {/* タスクフィルター */}
      {activeTab === 'tasks' && onPriorityFilterChange && onShowCompletedChange && stats && (
        <div className={styles.filterSection}>
          <h3 className={styles.filterTitle}>フィルター & アクション</h3>
          <div className={styles.filterControls}>
            {/* 緊急度フィルター */}
            <div className={styles.priorityFilter}>
              <span className={styles.filterLabel}>緊急度:</span>
              <div className={styles.priorityButtons}>
                <button
                  onClick={() => onPriorityFilterChange('all')}
                  className={`${styles.priorityButton} ${priorityFilter === 'all' ? styles.priorityButtonActive : ''}`}
                >
                  全て
                </button>
                <button
                  onClick={() => onPriorityFilterChange('high')}
                  className={`${styles.priorityButton} ${styles.priorityButtonHigh} ${priorityFilter === 'high' ? styles.priorityButtonHighActive : ''}`}
                >
                  緊急
                </button>
                <button
                  onClick={() => onPriorityFilterChange('medium')}
                  className={`${styles.priorityButton} ${styles.priorityButtonMedium} ${priorityFilter === 'medium' ? styles.priorityButtonMediumActive : ''}`}
                >
                  中
                </button>
                <button
                  onClick={() => onPriorityFilterChange('low')}
                  className={`${styles.priorityButton} ${styles.priorityButtonLow} ${priorityFilter === 'low' ? styles.priorityButtonLowActive : ''}`}
                >
                  通常
                </button>
              </div>
            </div>

            {/* 完了タスク表示切り替え */}
            <div className={styles.completedFilter}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={showCompleted}
                  onChange={(e) => onShowCompletedChange(e.target.checked)}
                  className={styles.checkbox}
                />
                <span className={styles.checkboxText}>完了済みタスクを表示</span>
              </label>
            </div>

            {/* カレンダー連携ボタン */}
            {calendarEnabled && onScheduleAllTasks && tasks && (
              <div className={styles.calendarActions}>
                <button
                  onClick={onScheduleAllTasks}
                  disabled={isScheduling || tasks.filter(t => t.deadline?.hasDeadline && !t.isScheduled).length === 0}
                  className={styles.scheduleAllButton}
                >
                  <CalendarPlus className={`${styles.scheduleIcon} ${isScheduling ? styles.spinning : ''}`} size={16} />
                  {isScheduling ? 'カレンダー登録中...' : '全タスクをカレンダーに登録'}
                </button>
              </div>
            )}

            {/* 統計情報 */}
            <div className={styles.stats}>
              <span>全体: {stats.total}件</span>
              <span>完了: {stats.completed}件</span>
              <span>未完了: {stats.total - stats.completed}件</span>
              {calendarEnabled && (
                <span>スケジュール済み: {stats.scheduled}件</span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SearchAndFilterSection;