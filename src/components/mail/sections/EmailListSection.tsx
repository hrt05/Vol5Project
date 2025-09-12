'use client';

import React from 'react';
import { Calendar, User, Search, Clock, Brain } from 'lucide-react';
import styles from '../Gmail.module.css';
import type { EmailData } from '../../../types/email';

interface EmailListSectionProps {
  emails: EmailData[];
  loading: boolean;
  searchQuery: string;
  onHighlightText: (text: string, query: string) => string;
}

const EmailListSection: React.FC<EmailListSectionProps> = ({
  emails,
  loading,
  searchQuery,
  onHighlightText
}) => {
  return (
    <div className={styles.content}>
      <h2 className={styles.contentTitle}>
        メール一覧 ({emails.length}件)
        {searchQuery && (
          <span className={styles.searchInfo}>
            「{searchQuery}」の検索結果
          </span>
        )}
      </h2>
      
      {loading && <p className={styles.loadingMessage}>読み込み中...</p>}
      
      {emails.length === 0 && !loading && searchQuery && (
        <div className={styles.noResults}>
          <Search className={styles.noResultsIcon} size={48} />
          <p>「{searchQuery}」に一致するメールが見つかりませんでした</p>
        </div>
      )}
      
      {emails.length === 0 && !loading && !searchQuery && (
        <p className={styles.noEmails}>メールがありません</p>
      )}
      
      {emails.map((email) => (
        <div key={email.id} className={styles.emailCard}>
          <div className={styles.emailHeader}>
            <h3 
              className={styles.emailSubject}
              dangerouslySetInnerHTML={{ __html: onHighlightText(email.subject, searchQuery) }}
            />
            <div className={styles.emailDate}>
              <Calendar size={16} className={styles.emailDateIcon} />
              {email.date}
              {email.source && (
                <span className={`${styles.emailSource} ${styles[`source${email.source.charAt(0).toUpperCase()}${email.source.slice(1)}`]}`}>
                  {email.source === 'gmail' ? 'Gmail' : email.source === 'icloud' ? 'iCloud' : email.source}
                </span>
              )}
            </div>
          </div>
          
          <div className={styles.emailFrom}>
            <User size={16} className={styles.emailFromIcon} />
            <span dangerouslySetInnerHTML={{ __html: onHighlightText(email.from, searchQuery) }} />
          </div>
          
          <p 
            className={styles.emailSnippet}
            dangerouslySetInnerHTML={{ __html: onHighlightText(email.snippet, searchQuery) }}
          />
          
          {/* Gemini分析結果表示 */}
          {email.geminiAnalysis && (
            <div className={styles.geminiAnalysis}>
              <div className={styles.geminiHeader}>
                <Brain className={styles.geminiAnalysisIcon} size={16} />
                <span className={styles.geminiLabel}>AI分析結果</span>
              </div>
              <div className={styles.geminiDescription}>
                {email.geminiAnalysis.description}
              </div>
              {email.geminiAnalysis.suggestedAction && (
                <div className={styles.geminiAction}>
                  推奨アクション: {email.geminiAnalysis.suggestedAction}
                </div>
              )}
            </div>
          )}

          {/* 期限情報表示 */}
          {email.deadline?.hasDeadline && (
            <div className={styles.deadlineInfo}>
              <div className={styles.deadlineHeader}>
                <Clock className={styles.deadlineIcon} size={16} />
                <span className={styles.deadlineLabel}>期限情報</span>
                {email.deadline.confidenceScore && (
                  <span className={styles.confidenceScore}>
                    信頼度: {Math.round(email.deadline.confidenceScore * 100)}%
                  </span>
                )}
              </div>
              {email.deadline.originalText && (
                <div className={styles.deadlineText}>
                  &ldquo;{email.deadline.originalText}&rdquo;
                </div>
              )}
              <div className={styles.deadlineDate}>
                <span className={styles.deadlineDateLabel}>期限:</span>
                <span className={`${styles.deadlineDateValue} ${styles[email.deadline.urgencyStatus]}`}>
                  {new Date(email.deadline.extractedDate!).toLocaleString('ja-JP')}
                </span>
                {email.deadline.daysRemaining !== undefined && (
                  <span className={styles.daysRemaining}>
                    {email.deadline.isOverdue 
                      ? `${Math.abs(email.deadline.daysRemaining)}日経過`
                      : `残り${email.deadline.daysRemaining}日`}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

export default EmailListSection;