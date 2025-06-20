'use client';

import React from 'react';
import { FreeTimeSlot } from '../../types/calendar';
import styles from './Calendar.module.css';

interface FreeTimeSlotsProps {
  freeTimeSlots: FreeTimeSlot[];
}

const FreeTimeSlots: React.FC<FreeTimeSlotsProps> = ({ freeTimeSlots }) => {
  return (
    <div className={styles.freeTimeList}>
      {freeTimeSlots.map((slot, index) => (
        <div key={index} className={styles.freeTimeItem}>
          <span className={styles.freeTimeDate}>
            {slot.start.toLocaleDateString('ja-JP', { 
              month: 'short', 
              day: 'numeric', 
              weekday: 'short' 
            })}
          </span>
          {' '}
          <span>
            {slot.start.toLocaleTimeString('ja-JP', { 
              hour: '2-digit', 
              minute: '2-digit' 
            })} - 
            {slot.end.toLocaleTimeString('ja-JP', { 
              hour: '2-digit', 
              minute: '2-digit' 
            })}
          </span>
          {' '}
          <span className={styles.freeTimeDuration}>({slot.duration}分)</span>
        </div>
      ))}
    </div>
  );
};

export default FreeTimeSlots;