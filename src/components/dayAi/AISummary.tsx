// src/components/AISummary.tsx
import styles from '../../app/schedule/Schedule.module.css';

interface CalendarEvent {
  id: string;
  summary: string;
  start: {
    dateTime?: string;
    date?: string;
  };
  end: {
    dateTime?: string;
    date?: string;
  };
  description?: string;
  location?: string;
}

interface DailySummary {
  summary: string;
  eventCount: number;
  nextEvent?: CalendarEvent;
  timeUntilNext?: string;
}

interface AISummaryProps {
  dailySummary: DailySummary;
  onGenerateAudio: () => void;
  isGeneratingAudio: boolean;
}

export default function AISummary({ 
  dailySummary, 
  onGenerateAudio, 
  isGeneratingAudio 
}: AISummaryProps) {
  return (
    <div className={styles.summarySection}>
      <h3 className={styles.sectionTitle}>AIサマリー</h3>
      <div className={styles.summaryContent}>
        <p className={styles.summaryText}>{dailySummary.summary}</p>
        
        <div className={styles.summaryStats}>
          <div className={styles.stat}>
            <span className={styles.statLabel}>今日の予定</span>
            <span className={styles.statValue}>{dailySummary.eventCount}件</span>
          </div>
          {dailySummary.nextEvent && (
            <div className={styles.stat}>
              <span className={styles.statLabel}>次の予定</span>
              <span className={styles.statValue}>{dailySummary.nextEvent.summary}</span>
            </div>
          )}
          {dailySummary.timeUntilNext && (
            <div className={styles.stat}>
              <span className={styles.statLabel}>開始まで</span>
              <span className={styles.statValue}>{dailySummary.timeUntilNext}</span>
            </div>
          )}
        </div>

        <div className={styles.summaryActions}>
          <button
            onClick={onGenerateAudio}
            disabled={isGeneratingAudio}
            className={`${styles.button} ${styles.primaryButton}`}
          >
            {isGeneratingAudio ? '音声生成中...' : '🎵 音声で聞く'}
          </button>
        </div>
      </div>
    </div>
  );
}