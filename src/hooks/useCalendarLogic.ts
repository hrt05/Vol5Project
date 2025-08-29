import { useCallback } from 'react';
import { CalendarEvent, FreeTimeSlot, TimeOfDay } from '@/types/calendar';

export const useCalendarLogic = () => {
  const calculateFreeTimeSlots = useCallback((events: CalendarEvent[]): FreeTimeSlot[] => {
    const today = new Date();
    const weekFromNow = new Date(today);
    weekFromNow.setDate(today.getDate() + 7);

    const relevantEvents = events.filter(event => {
      const eventStart = event.start?.dateTime ? new Date(event.start.dateTime) : null;
      return eventStart && eventStart >= today && eventStart <= weekFromNow;
    });

    const sortedEvents = relevantEvents
      .filter(event => event.start?.dateTime && event.end?.dateTime)
      .map(event => ({
        start: new Date(event.start!.dateTime!),
        end: new Date(event.end!.dateTime!)
      }))
      .sort((a, b) => a.start.getTime() - b.start.getTime());

    const freeSlots: FreeTimeSlot[] = [];
    const currentTime = new Date();
    
    for (let day = 0; day < 7; day++) {
      const dayStart = new Date(today);
      dayStart.setDate(today.getDate() + day);
      dayStart.setHours(9, 0, 0, 0);
      
      const dayEnd = new Date(today);
      dayEnd.setDate(today.getDate() + day);
      dayEnd.setHours(18, 0, 0, 0);

      const dayEvents = sortedEvents.filter(event => {
        return event.start >= dayStart && event.start < dayEnd;
      });

      let slotStart = day === 0 ? new Date(Math.max(currentTime.getTime(), dayStart.getTime())) : dayStart;

      for (const event of dayEvents) {
        if (event.start > slotStart) {
          const duration = (event.start.getTime() - slotStart.getTime()) / (1000 * 60);
          if (duration >= 30) {
            freeSlots.push({
              start: new Date(slotStart),
              end: new Date(event.start),
              duration: Math.floor(duration)
            });
          }
        }
        slotStart = new Date(Math.max(event.end.getTime(), slotStart.getTime()));
      }

      if (slotStart < dayEnd) {
        const duration = (dayEnd.getTime() - slotStart.getTime()) / (1000 * 60);
        if (duration >= 30) {
          freeSlots.push({
            start: new Date(slotStart),
            end: new Date(dayEnd),
            duration: Math.floor(duration)
          });
        }
      }
    }

    return freeSlots;
  }, []);

  const getTimeOfDay = useCallback((date: Date): TimeOfDay => {
    const hour = date.getHours();
    if (hour < 12) return 'morning';
    if (hour < 18) return 'afternoon';
    return 'evening';
  }, []);

  const formatTime = useCallback((dateTimeString?: string): string => {
    if (!dateTimeString) return '終日';
    const date = new Date(dateTimeString);
    return date.toLocaleTimeString('ja-JP', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: false 
    });
  }, []);

  const formatDate = useCallback((dateString?: string): string => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('ja-JP', { 
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }, []);

  return {
    calculateFreeTimeSlots,
    getTimeOfDay,
    formatTime,
    formatDate,
  };
};