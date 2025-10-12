'use client';

import React, { useState } from 'react';
import { Calendar, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { CachedEvent } from '@/hooks/useCachedData';
import styles from './Dashboard.module.css';

interface RecentEventsSectionProps {
  events: CachedEvent[];
  onViewAll: () => void;
}

export const RecentEventsSection: React.FC<RecentEventsSectionProps> = ({
  events,
  onViewAll
}) => {
  const [currentPage, setCurrentPage] = useState(0);
  const itemsPerPage = 4;
  const totalPages = Math.ceil(events.length / itemsPerPage);

  const displayEvents = events.slice(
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
          <Calendar className={styles.sectionIcon} />
          最近の予定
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

      <div className={styles.eventList}>
        {displayEvents.length === 0 ? (
          <div className={styles.emptyState}>
            <Calendar className={styles.emptyIcon} />
            <p>最近の予定はありません</p>
          </div>
        ) : (
          displayEvents.map((event) => (
            <div key={event.id} className={styles.eventItem}>
              <div className={styles.eventTime}>
                <span className={styles.eventDate}>
                  {new Date(event.startTime).toLocaleDateString('ja-JP', {
                    month: 'short',
                    day: 'numeric'
                  })}
                </span>
                <span className={styles.eventStartTime}>
                  {new Date(event.startTime).toLocaleTimeString('ja-JP', {
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </span>
              </div>
              <div className={styles.eventContent}>
                <h3 className={styles.eventTitle}>{event.title}</h3>
                {event.location && (
                  <p className={styles.eventLocation}>{event.location}</p>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default RecentEventsSection;
