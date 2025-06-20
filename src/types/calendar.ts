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
  
  export interface SuggestionFeedback {
    suggestionId: string;
    rating: 'positive' | 'negative';
    category: string;
    timeOfDay: 'morning' | 'afternoon' | 'evening';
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
    icon: any; // Lucide icon component
    color: string;
  }
  
  export type TimeOfDay = 'morning' | 'afternoon' | 'evening';