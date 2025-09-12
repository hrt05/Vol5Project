import { LucideIcon } from 'lucide-react';

export interface CalendarEvent {
  id?: string;
  summary?: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  start?: {
    dateTime?: string;
    date?: string;
  };
  end?: {
    dateTime?: string;
    date?: string;
  };
}

export interface GoogleApiResponse {
  result: {
    items?: CalendarEvent[];
    error?: {
      code: number;
      message: string;
    };
  };
}

export interface FreeTimeSlot {
  start: Date;
  end: Date;
  duration: number; // minutes
}

export interface GeminiAdvice {
  freeTimeSlots: Array<{
    timeSlot: string;
    duration: string;
    suggestions: Array<{
      title: string;
      description: string;
      category: string;
      estimatedTime: string;
    }>;
  }>;
  summary: string;
}

export interface UserPreferences {
  categories: {
    [key: string]: {
      score: number; // -1 to 1, where 1 is highly preferred
      frequency: number; // how often this category was chosen
    };
  };
  timePreferences: {
    [key: string]: {
      morning: number; // 6-12
      afternoon: number; // 12-18
      evening: number; // 18-22
    };
  };
  lastUpdated: string;
}

export interface GoogleGapi {
  load: (library: string, callback: () => Promise<void>) => void;
  client: {
    init: (config: { apiKey: string; discoveryDocs: string[] }) => Promise<void>;
    setToken: (token: { access_token: string }) => void;
    getToken: () => { access_token: string } | null;
    calendar: {
      events: {
        list: (params: {
          calendarId: string;
          timeMin: string;
          timeMax: string;
          singleEvents: boolean;
          orderBy: string;
          maxResults: number;
        }) => Promise<GoogleApiResponse>;
        insert: (params: {
          calendarId: string;
          resource: CalendarEventResource;
        }) => Promise<{ status: number }>;
      };
    };
    load: (api: string, version: string) => Promise<void>;
  };
}

export interface GoogleAccounts {
  oauth2: {
    initTokenClient: (config: {
      client_id: string;
      scope: string;
      callback: (response: TokenResponse) => void;
    }) => TokenClient;
    revoke: (token: string) => void;
  };
}

export interface TokenResponse {
  access_token: string;
  error?: string;
}

export interface TokenClient {
  requestAccessToken: (options: { prompt: string }) => void;
}

export interface CalendarEventResource {
  summary: string;
  description: string;
  start: {
    dateTime: string;
    timeZone: string;
  };
  end: {
    dateTime: string;
    timeZone: string;
  };
  colorId: string;
}

export interface SuggestionCategory {
  id: string;
  name: string;
  icon: LucideIcon;
  color: string;
}

export type TimeOfDay = 'morning' | 'afternoon' | 'evening';

declare global {
  interface Window {
    gapi: GoogleGapi;
    google: {
      accounts: GoogleAccounts;
    };
  }
}