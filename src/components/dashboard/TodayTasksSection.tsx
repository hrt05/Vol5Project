'use client';

import React from 'react';
import { Clock, CheckCircle2, Mail, Calendar, ArrowRight } from 'lucide-react';
import { CachedTask } from '@/hooks/useCachedData';
import styles from './Dashboard.module.css';

interface TodayTasksSectionProps {
  tasks: CachedTask[];
  completedTasksCount: number;
  onToggleTask: (taskId: string) => void;
  onViewAll: () => void;
}

export const TodayTasksSection: React.FC<TodayTasksSectionProps> = ({
  tasks,
  completedTasksCount,
  onToggleTask,
  onViewAll
}) => {
  const displayTasks = tasks.slice(0, 4);

  return (
    <div className={styles.section}>
      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle}>
          <Clock className={styles.sectionIcon} />
          今日のタスク
        </h2>
        <button className={styles.viewAllButton} onClick={onViewAll}>
          すべて表示
          <ArrowRight className={styles.viewAllIcon} />
        </button>
      </div>

      <div className={styles.taskList}>
        {displayTasks.length === 0 ? (
          <div className={styles.emptyState}>
            <CheckCircle2 className={styles.emptyIcon} />
            <p>今日のタスクはありません</p>
          </div>
        ) : (
          displayTasks.map((task) => (
            <div
              key={task.id}
              className={`${styles.taskItem} ${styles[`task${task.priorityLevel.charAt(0).toUpperCase() + task.priorityLevel.slice(1)}`]} ${
                task.isCompleted ? styles.taskCompleted : ''
              }`}
            >
              <div className={styles.taskContent}>
                <div className={styles.taskHeader}>
                  <div className={styles.taskTitleSection}>
                    <input
                      type="checkbox"
                      checked={task.isCompleted}
                      onChange={() => onToggleTask(task.id)}
                      className={styles.taskCheckbox}
                    />
                    <h3 className={`${styles.taskTitle} ${task.isCompleted ? styles.taskTitleCompleted : ''}`}>
                      {task.subject}
                    </h3>
                  </div>
                  <span className={`${styles.priorityBadge} ${styles[`priority${task.priorityLevel.charAt(0).toUpperCase() + task.priorityLevel.slice(1)}`]}`}>
                    {task.priorityLevel === 'high' ? '高' : task.priorityLevel === 'medium' ? '中' : '低'}
                  </span>
                </div>
                {task.deadline && (
                  <p className={`${styles.taskDeadline} ${task.isCompleted ? styles.taskDeadlineCompleted : ''}`}>
                    {new Date(task.deadline).toLocaleString('ja-JP', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </p>
                )}
              </div>
              <div className={styles.taskSource}>
                <Mail className={styles.sourceIcon} />
              </div>
            </div>
          ))
        )}
      </div>

      <div className={styles.taskStats}>
        <span>完了: {completedTasksCount}件</span>
        <span>残り: {tasks.filter(t => !t.isCompleted).length}件</span>
      </div>
    </div>
  );
};

export default TodayTasksSection;
