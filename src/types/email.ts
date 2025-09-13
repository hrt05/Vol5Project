// src/types/email.ts

export interface TaskPriority {
  level: 'high' | 'medium' | 'low';
  label: string;
  color: string;
}

export interface DeadlineInfo {
  hasDeadline: boolean;
  extractedDate?: string;
  originalText?: string;
  confidenceScore?: number;
  daysRemaining?: number;
  isOverdue: boolean;
  urgencyStatus: 'overdue' | 'urgent' | 'warning' | 'none';
}

export interface GeminiAnalysis {
  isTask: boolean;
  urgencyLevel: 'high' | 'medium' | 'low';
  description: string;
  suggestedAction: string;
  extractedDeadline?: {
    hasDeadline: boolean;
    extractedDate?: string;
    originalText?: string;
    confidenceScore?: number;
  };
  calendarRecommendation?: {
    suggestedTitle: string;
    suggestedDuration: number;
    suggestedTime?: string;
    shouldSchedule: boolean;
  };
}

export interface CalendarEvent {
  id?: string;
  summary: string;
  description?: string;
  start: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  end: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  htmlLink?: string;
}

export interface EmailData {
  id: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
  rawHeaders?: Array<{ name: string; value: string }>;
  
  // プロバイダー情報
  source?: 'gmail' | 'icloud' | 'unknown';
  
  // iCloudメール用追加フィールド
  bodyText?: string;
  bodyHtml?: string;
  
  // Gemini分析結果
  geminiAnalysis?: GeminiAnalysis;
  
  // 期限情報
  deadline?: DeadlineInfo;
  
  // カレンダー連携情報
  calendarEventId?: string;
  calendarEvent?: CalendarEvent;
  isScheduled?: boolean;
  scheduledAt?: string;
}

export interface TaskData extends EmailData {
  priority: TaskPriority;
  extractedAt: string;
}