'use client';

import React, { useState } from 'react';
import { CheckSquare, Calendar, User, Search, Clock, Brain, AlertTriangle, CalendarPlus, CalendarCheck, Loader2 } from 'lucide-react';
import styles from '../Gmail.module.css';
import type { TaskData } from '../../../types/email';

interface TaskListSectionProps {
  tasks: TaskData[];
  loading: boolean;
  searchQuery: string;
  completedTasks: Set<string>;
  onToggleTaskCompletion: (taskId: string) => void;
  onHighlightText: (text: string, query: string) => string;

  // カレンダー機能
  calendarEnabled: boolean;
  isScheduling: boolean;
  onScheduleTask: (task: TaskData) => Promise<void>;
}

const TaskListSection: React.FC<TaskListSectionProps> = ({
  tasks,
  loading,
  searchQuery,
  completedTasks,
  onToggleTaskCompletion,
  onHighlightText,
  calendarEnabled,
  isScheduling,
  onScheduleTask
}) => {
  const [schedulingTaskId, setSchedulingTaskId] = useState<string | null>(null);

  const handleScheduleTask = async (task: TaskData) => {
    setSchedulingTaskId(task.id);
    try {
      await onScheduleTask(task);
    } finally {
      setSchedulingTaskId(null);
    }
  };

  return (
    <div className={styles.content}>
      <h2 className={styles.contentTitle}>
        <CheckSquare className={styles.contentTitleIcon} />
        対応が必要なタスク ({tasks.length}件)
        {searchQuery && (
          <span className={styles.searchInfo}>
            「{searchQuery}」の検索結果
          </span>
        )}
      </h2>
      
      {loading && <p className={styles.loadingMessage}>読み込み中...</p>}
      
      {tasks.length === 0 && !loading && searchQuery && (
        <div className={styles.noResults}>
          <Search className={styles.noResultsIcon} size={48} />
          <p>「{searchQuery}」に一致するタスクが見つかりませんでした</p>
        </div>
      )}
      
      {tasks.length === 0 && !loading && !searchQuery && (
        <div className={styles.noTasks}>
          <CheckSquare className={styles.noTasksIcon} size={48} />
          <p>対応が必要なタスクはありません！</p>
        </div>
      )}
      
      {tasks.map((task) => {
        const isCompleted = completedTasks.has(task.id);
        return (
          <div key={task.id} className={`${styles.taskCard} ${isCompleted ? styles.taskCardCompleted : ''}`}>
            <div className={styles.taskHeader}>
              <div className={styles.taskHeaderLeft}>
                {/* 完了チェックボックス */}
                <button
                  onClick={() => onToggleTaskCompletion(task.id)}
                  className={`${styles.taskCheckbox} ${isCompleted ? styles.taskCheckboxCompleted : ''}`}
                >
                  {isCompleted && (
                    <CheckSquare size={14} className={styles.taskCheckboxIcon} />
                  )}
                </button>
                
                <div className={styles.taskInfo}>
                  <div className={styles.taskTitleRow}>
                    <span className={`${styles.taskPriority} ${task.priority.color}`}>
                      {task.priority.level === 'high' && <AlertTriangle size={12} className={styles.taskPriorityIcon} />}
                      {task.priority.level === 'medium' && <Clock size={12} className={styles.taskPriorityIcon} />}
                      {task.priority.level === 'low' && <CheckSquare size={12} className={styles.taskPriorityIcon} />}
                      {task.priority.label}
                    </span>
                    <h3 
                      className={`${styles.taskSubject} ${isCompleted ? styles.taskSubjectCompleted : ''}`}
                      dangerouslySetInnerHTML={{ __html: onHighlightText(task.subject, searchQuery) }}
                    />
                  </div>
                </div>
              </div>
              <div className={styles.taskDate}>
                <Calendar size={16} className={styles.taskDateIcon} />
                {task.date}
              </div>
            </div>
            
            <div className={`${styles.taskFrom} ${isCompleted ? styles.taskFromCompleted : ''}`}>
              <User size={16} className={styles.taskFromIcon} />
              <span dangerouslySetInnerHTML={{ __html: onHighlightText(task.from, searchQuery) }} />
            </div>
            
            <p 
              className={`${styles.taskSnippet} ${isCompleted ? styles.taskSnippetCompleted : ''}`}
              dangerouslySetInnerHTML={{ __html: onHighlightText(task.snippet, searchQuery) }}
            />

            {/* Gemini分析結果表示 */}
            {task.geminiAnalysis && (
              <div className={styles.geminiAnalysis}>
                <div className={styles.geminiHeader}>
                  <Brain className={styles.geminiAnalysisIcon} size={16} />
                  <span className={styles.geminiLabel}>AI分析結果</span>
                </div>
                <div className={styles.geminiDescription}>
                  {task.geminiAnalysis.description}
                </div>
                {task.geminiAnalysis.suggestedAction && (
                  <div className={styles.geminiAction}>
                    推奨アクション: {task.geminiAnalysis.suggestedAction}
                  </div>
                )}
              </div>
            )}

            {/* 期限情報表示 */}
            {task.deadline?.hasDeadline && (
              <div className={styles.deadlineInfo}>
                <div className={styles.deadlineHeader}>
                  <Clock className={styles.deadlineIcon} size={16} />
                  <span className={styles.deadlineLabel}>期限情報</span>
                  {task.deadline.confidenceScore && (
                    <span className={styles.confidenceScore}>
                      信頼度: {Math.round(task.deadline.confidenceScore * 100)}%
                    </span>
                  )}
                </div>
                {task.deadline.originalText && (
                  <div className={styles.deadlineText}>
                    &ldquo;{task.deadline.originalText}&rdquo;
                  </div>
                )}
                <div className={styles.deadlineDate}>
                  <span className={styles.deadlineDateLabel}>期限:</span>
                  <span className={`${styles.deadlineDateValue} ${styles[task.deadline.urgencyStatus]}`}>
                    {new Date(task.deadline.extractedDate!).toLocaleString('ja-JP')}
                  </span>
                  {task.deadline.daysRemaining !== undefined && (
                    <span className={styles.daysRemaining}>
                      {task.deadline.isOverdue 
                        ? `${Math.abs(task.deadline.daysRemaining)}日経過`
                        : `残り${task.deadline.daysRemaining}日`}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* カレンダー登録セクション */}
            {calendarEnabled && (
              <div className={styles.calendarSection}>
                {task.isScheduled ? (
                  <div className={styles.scheduledStatus}>
                    <CalendarCheck className={styles.scheduledIcon} size={16} />
                    <span className={styles.scheduledText}>カレンダーに登録済み</span>
                    {task.calendarEvent?.start?.dateTime && (
                      <span className={styles.scheduledDetails}>
                        {new Date(task.calendarEvent.start.dateTime).toLocaleString('ja-JP', {
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                    )}
                  </div>
                ) : (
                  <button
                    onClick={() => handleScheduleTask(task)}
                    disabled={isScheduling || schedulingTaskId === task.id}
                    className={styles.scheduleButton}
                  >
                    {schedulingTaskId === task.id ? (
                      <>
                        <Loader2 className={`${styles.scheduleButtonIcon} ${styles.spinning}`} size={16} />
                        登録中...
                      </>
                    ) : (
                      <>
                        <CalendarPlus className={styles.scheduleButtonIcon} size={16} />
                        カレンダーに登録
                      </>
                    )}
                  </button>
                )}
              </div>
            )}

            {isCompleted && (
              <div className={styles.taskCompletedBadge}>
                <span className={styles.taskCompletedBadgeText}>
                  <CheckSquare size={12} className={styles.taskCompletedBadgeIcon} />
                  完了済み
                </span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default TaskListSection;