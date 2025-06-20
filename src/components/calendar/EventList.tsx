'use client';

import React from 'react';
import { Clock, MapPin } from 'lucide-react';
import { CalendarEvent } from '../../types/calendar';
import styles from './Calendar.module.css';

interface EventListProps {
  events: CalendarEvent[];
  maxDisplay?: number;
}

const EventList: React.FC<EventListProps> = ({ events, maxDisplay = 10 }) => {
  const formatTime = (dateTimeString?: string): string => {
    if (!dateTimeString) return '終日';
    const date = new Date(dateTimeString);
    return date.toLocaleTimeString('ja-JP', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: false 
    });
  };

  const formatDate = (dateString?: string): string => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('ja-JP', { 
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const displayedEvents = events.slice(0, maxDisplay);
  const remainingCount = events.length - maxDisplay;

  return (
    <div className={styles.eventsContainer}>
      <h2 className={styles.eventsTitle}>
        今月の予定 ({events.length}件)
      </h2>
      
      {displayedEvents.map((event, index) => (
        <div
          key={event.id || index}
          className={styles.eventCard}
        >
          <div className={styles.eventHeader}>
            <div className={styles.eventContent}>
              <h3 className={styles.eventTitle}>
                {event.summary || '無題の予定'}
              </h3>
              
              <div className={styles.eventDetails}>
                <div className={styles.eventDetail}>
                  <Clock size={16} />
                  <span>
                    {event.start?.dateTime ? (
                      `${formatDate(event.start.dateTime)} ${formatTime(event.start.dateTime)} - ${formatTime(event.end?.dateTime)}`
                    ) : event.start?.date ? (
                      `${formatDate(event.start.date)} (終日)`
                    ) : (
                      '日時未定'
                    )}
                  </span>
                </div>
                
                {event.location && (
                  <div className={styles.eventDetail}>
                    <MapPin size={16} />
                    <span className={styles.eventLocation}>{event.location}</span>
                  </div>
                )}
              </div>

              {event.description && (
                <p className={styles.eventDescription}>
                  {event.description.length > 100 
                    ? `${event.description.substring(0, 100)}...` 
                    : event.description
                  }
                </p>
              )}
            </div>
          </div>
        </div>
      ))}

      {remainingCount > 0 && (
        <p className={styles.eventsMore}>
          他 {remainingCount} 件の予定があります
        </p>
      )}
    </div>
  );
};

export default EventList;