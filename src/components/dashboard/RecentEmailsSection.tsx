'use client';

import React, { useState } from 'react';
import { Mail, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { CachedEmail } from '@/hooks/useCachedData';
import styles from './Dashboard.module.css';

interface RecentEmailsSectionProps {
  emails: CachedEmail[];
  onViewAll: () => void;
}

export const RecentEmailsSection: React.FC<RecentEmailsSectionProps> = ({
  emails,
  onViewAll
}) => {
  const [currentPage, setCurrentPage] = useState(0);
  const itemsPerPage = 4;
  const totalPages = Math.ceil(emails.length / itemsPerPage);

  const displayEmails = emails.slice(
    currentPage * itemsPerPage,
    (currentPage + 1) * itemsPerPage
  );

  const handlePrevPage = () => {
    setCurrentPage((prev) => Math.max(0, prev - 1));
  };

  const handleNextPage = () => {
    setCurrentPage((prev) => Math.min(totalPages - 1, prev + 1));
  };

  return (
    <div className={styles.section}>
      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle}>
          <Mail className={styles.sectionIcon} />
          最近のメール
        </h2>
        <div className={styles.sectionHeaderActions}>
          {totalPages > 1 && (
            <div className={styles.paginationControls}>
              <button
                className={`${styles.paginationButton} ${currentPage === 0 ? styles.disabled : ''}`}
                onClick={handlePrevPage}
                disabled={currentPage === 0}
              >
                <ChevronLeft className={styles.paginationIcon} />
              </button>
              <span className={styles.paginationInfo}>
                {currentPage + 1} / {totalPages}
              </span>
              <button
                className={`${styles.paginationButton} ${currentPage >= totalPages - 1 ? styles.disabled : ''}`}
                onClick={handleNextPage}
                disabled={currentPage >= totalPages - 1}
              >
                <ChevronRight className={styles.paginationIcon} />
              </button>
            </div>
          )}
          <button className={styles.viewAllButton} onClick={onViewAll}>
            すべて表示
            <ArrowRight className={styles.viewAllIcon} />
          </button>
        </div>
      </div>

      <div className={styles.emailList}>
        {displayEmails.length === 0 ? (
          <div className={styles.emptyState}>
            <Mail className={styles.emptyIcon} />
            <p>最近のメールはありません</p>
          </div>
        ) : (
          displayEmails.map((email) => (
            <div key={email.id} className={styles.emailItem}>
              <div className={styles.emailContent}>
                <div className={styles.emailHeader}>
                  <h3 className={styles.emailSubject}>{email.subject}</h3>
                  <div className={styles.emailMeta}>
                    <span className={`${styles.priorityDot} ${styles[`priority-${email.priority}`]}`}></span>
                    <span className={styles.emailTime}>
                      {new Date(email.receivedAt).toLocaleString('ja-JP', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </span>
                  </div>
                </div>
                <div className={styles.emailFrom}>
                  <span className={styles.fromName}>{email.fromName || 'Unknown'}</span>
                  <span className={styles.fromEmail}>{email.fromEmail}</span>
                </div>
                <p className={styles.emailSnippet}>
                  {email.snippet.slice(0, 80)}...
                </p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default RecentEmailsSection;
