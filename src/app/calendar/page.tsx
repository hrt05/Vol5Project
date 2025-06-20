// import GoogleCalendar from '@/components/GoogleCalendar';

// export default function CalendarPage() {
//   return <GoogleCalendar />;
// }

'use client';

import React from 'react';
import { SessionProvider } from '@/components/SessionProvider';
import CalendarView from '@/components/calendar/CalendarView';

export default function CalendarPage() {
  return (
    <SessionProvider>
      <CalendarView />
    </SessionProvider>
  );
}