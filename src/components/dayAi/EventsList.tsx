// src/components/EventsList.tsx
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

interface EventsListProps {
  events: CalendarEvent[];
}

export default function EventsList({ events }: EventsListProps) {
  return (
    <div className={styles.eventsSection}>
      <h3 className={styles.sectionTitle}>本日の予定 ({events.length}件)</h3>
      <div className={styles.eventsList}>
        {events.slice(0, 5).map((event) => (
          <div key={event.id} className={styles.eventItem}>
            <div className={styles.eventTime}>
              {event.start.dateTime 
                ? new Date(event.start.dateTime).toLocaleTimeString('ja-JP', {
                    hour: '2-digit',
                    minute: '2-digit'
                  })
                : '終日'
              }
            </div>
            <div className={styles.eventDetails}>
              <div className={styles.eventTitle}>{event.summary}</div>
              {event.location && (
                <div className={styles.eventLocation}>📍 {event.location}</div>
              )}
              {event.description && (
                <div className={styles.eventDescription}>
                  {event.description.length > 100 
                    ? `${event.description.substring(0, 100)}...` 
                    : event.description
                  }
                </div>
              )}
            </div>
          </div>
        ))}
        {events.length > 5 && (
          <div className={styles.moreEvents}>
            他 {events.length - 5} 件の予定があります
          </div>
        )}
      </div>
    </div>
  );
}