// src/lib/timezone.ts
// 日本のタイムゾーン対応ユーティリティ

/**
 * 日本時間（JST）のタイムゾーン設定
 */
export const JST_TIMEZONE = 'Asia/Tokyo';

/**
 * 現在の日本時間を取得
 */
export function getJSTNow(): Date {
  return new Date(new Date().toLocaleString('en-US', { timeZone: JST_TIMEZONE }));
}

/**
 * UTCまたは任意の日時を日本時間に変換
 */
export function toJST(date: Date | string): Date {
  const inputDate = typeof date === 'string' ? new Date(date) : date;
  return new Date(inputDate.toLocaleString('en-US', { timeZone: JST_TIMEZONE }));
}

/**
 * 日本時間で日付をフォーマット
 */
export function formatJSTDate(date: Date | string, options?: Intl.DateTimeFormatOptions): string {
  const inputDate = typeof date === 'string' ? new Date(date) : date;
  
  const defaultOptions: Intl.DateTimeFormatOptions = {
    timeZone: JST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    ...options
  };
  
  return inputDate.toLocaleString('ja-JP', defaultOptions);
}

/**
 * 日本時間で時刻のみをフォーマット
 */
export function formatJSTTime(date: Date | string): string {
  const inputDate = typeof date === 'string' ? new Date(date) : date;
  
  return inputDate.toLocaleTimeString('ja-JP', {
    timeZone: JST_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit'
  });
}

/**
 * 日本時間でISO文字列を取得（Google Calendar API用）
 */
export function toJSTISOString(date: Date | string): string {
  const inputDate = typeof date === 'string' ? new Date(date) : date;
  const jstDate = toJST(inputDate);
  
  // JST時刻をISO形式で返す（+09:00タイムゾーン情報付き）
  const year = jstDate.getFullYear();
  const month = String(jstDate.getMonth() + 1).padStart(2, '0');
  const day = String(jstDate.getDate()).padStart(2, '0');
  const hours = String(jstDate.getHours()).padStart(2, '0');
  const minutes = String(jstDate.getMinutes()).padStart(2, '0');
  const seconds = String(jstDate.getSeconds()).padStart(2, '0');
  
  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}+09:00`;
}

/**
 * 現在の日本時間をSage AI用の文字列として取得
 */
export function getJSTForSageContext(): string {
  const now = getJSTNow();
  return formatJSTDate(now, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/**
 * 日本時間の今日の開始時刻を取得（00:00:00）
 */
export function getJSTTodayStart(): Date {
  const now = getJSTNow();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
}

/**
 * 日本時間の今日の終了時刻を取得（23:59:59）
 */
export function getJSTTodayEnd(): Date {
  const now = getJSTNow();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
}

/**
 * 日本時間での日付比較（時刻を無視）
 */
export function isSameDayJST(date1: Date | string, date2: Date | string): boolean {
  const jst1 = toJST(date1);
  const jst2 = toJST(date2);
  
  return (
    jst1.getFullYear() === jst2.getFullYear() &&
    jst1.getMonth() === jst2.getMonth() &&
    jst1.getDate() === jst2.getDate()
  );
}

/**
 * ユーザーの設定タイムゾーンを取得（将来の拡張用）
 * 現在は日本時間固定だが、将来的にユーザー設定で変更可能にする
 */
export function getUserTimezone(): string {
  // 将来的にはユーザー設定から取得
  // 現在は日本時間固定
  return JST_TIMEZONE;
}

/**
 * Google Calendar API用のタイムゾーン取得
 */
export function getCalendarTimezone(): string {
  return JST_TIMEZONE;
}