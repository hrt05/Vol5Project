// 'use client';

// <<<<<<< HEAD:src/components/GoogleCalendar.backup.tsx
// import React, { useState, useEffect, useCallback } from 'react';
// import { Calendar, Clock, MapPin, AlertCircle, Loader2, Brain, Lightbulb, Plus, ThumbsUp, ThumbsDown, Settings, BookOpen, Dumbbell, Coffee, Users, Code, Heart } from 'lucide-react';
// =======
// import React, { useState, useEffect } from 'react';
// import { Calendar, Clock, MapPin, AlertCircle, Loader2, Brain, Lightbulb, Plus, Settings, BookOpen, Dumbbell, Coffee, Users, Code, Heart } from 'lucide-react';
// >>>>>>> origin/calendar+mail完成版:src/components/GoogleCalendar.tsx
// import styles from './GoogleCalendar.module.css';

// interface CalendarEvent {
//   id?: string;
//   summary?: string;
//   description?: string;
//   location?: string;
//   htmlLink?: string;
//   start?: {
//     dateTime?: string;
//     date?: string;
//   };
//   end?: {
//     dateTime?: string;
//     date?: string;
//   };
// }

// interface GoogleApiResponse {
//   result: {
//     items?: CalendarEvent[];
//     error?: {
//       code: number;
//       message: string;
//     };
//   };
// }

// interface FreeTimeSlot {
//   start: Date;
//   end: Date;
//   duration: number; // minutes
// }

// interface GeminiAdvice {
//   freeTimeSlots: Array<{
//     timeSlot: string;
//     duration: string;
//     suggestions: Array<{
//       title: string;
//       description: string;
//       category: string;
//       estimatedTime: string;
//     }>;
//   }>;
//   summary: string;
// }

// interface UserPreferences {
//   categories: {
//     [key: string]: {
//       score: number; // -1 to 1, where 1 is highly preferred
//       frequency: number; // how often this category was chosen
//     };
//   };
//   timePreferences: {
//     [key: string]: {
//       morning: number; // 6-12
//       afternoon: number; // 12-18
//       evening: number; // 18-22
//     };
//   };
//   lastUpdated: string;
// }

// <<<<<<< HEAD:src/components/GoogleCalendar.backup.tsx

// =======
// >>>>>>> origin/calendar+mail完成版:src/components/GoogleCalendar.tsx
// interface GoogleGapi {
//   load: (library: string, callback: () => Promise<void>) => void;
//   client: {
//     init: (config: { apiKey: string; discoveryDocs: string[] }) => Promise<void>;
//     setToken: (token: { access_token: string }) => void;
//     getToken: () => { access_token: string } | null;
//     calendar: {
//       events: {
//         list: (params: {
//           calendarId: string;
//           timeMin: string;
//           timeMax: string;
//           singleEvents: boolean;
//           orderBy: string;
//           maxResults: number;
//         }) => Promise<GoogleApiResponse>;
//         insert: (params: {
//           calendarId: string;
//           resource: CalendarEventResource;
//         }) => Promise<{ status: number }>;
//       };
//     };
//     load: (api: string, version: string) => Promise<void>;
//   };
// }

// interface GoogleAccounts {
//   oauth2: {
//     initTokenClient: (config: {
//       client_id: string;
//       scope: string;
//       callback: (response: TokenResponse) => void;
//     }) => TokenClient;
//     revoke: (token: string) => void;
//   };
// }

// interface TokenResponse {
//   access_token: string;
//   error?: string;
// }

// interface TokenClient {
//   requestAccessToken: (options: { prompt: string }) => void;
// }

// interface CalendarEventResource {
//   summary: string;
//   description: string;
//   start: {
//     dateTime: string;
//     timeZone: string;
//   };
//   end: {
//     dateTime: string;
//     timeZone: string;
//   };
//   colorId: string;
// }

// declare global {
//   interface Window {
//     gapi: GoogleGapi;
//     google: {
//       accounts: GoogleAccounts;
//     };
//   }
// }

// const SUGGESTION_CATEGORIES = [
//   { id: 'productivity', name: '生産性', icon: Code, color: 'blue' },
//   { id: 'health', name: '健康', icon: Dumbbell, color: 'green' },
//   { id: 'learning', name: '学習', icon: BookOpen, color: 'purple' },
//   { id: 'social', name: '社交', icon: Users, color: 'yellow' },
//   { id: 'relaxation', name: 'リラックス', icon: Coffee, color: 'pink' },
//   { id: 'wellness', name: 'ウェルネス', icon: Heart, color: 'red' },
// ];

// const GoogleCalendar: React.FC = () => {
//   const [events, setEvents] = useState<CalendarEvent[]>([]);
//   const [loading, setLoading] = useState<boolean>(false);
//   const [error, setError] = useState<string>('');
//   const [isSignedIn, setIsSignedIn] = useState<boolean>(false);
//   const [freeTimeSlots, setFreeTimeSlots] = useState<FreeTimeSlot[]>([]);
//   const [geminiAdvice, setGeminiAdvice] = useState<GeminiAdvice | null>(null);
//   const [loadingAdvice, setLoadingAdvice] = useState<boolean>(false);
//   const [userPreferences, setUserPreferences] = useState<UserPreferences>({
//     categories: {},
//     timePreferences: {},
//     lastUpdated: new Date().toISOString()
//   });
//   const [showPreferences, setShowPreferences] = useState<boolean>(false);
//   const [addingToCalendar, setAddingToCalendar] = useState<string | null>(null);

//   // API設定
//   const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
//   const GEMINI_API_KEY = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
//   const DISCOVERY_DOC = 'https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest';
//   const SCOPES = 'https://www.googleapis.com/auth/calendar';


//   const loadUserPreferences = useCallback(() => {
//     try {
//       const saved = localStorage.getItem('calendar_user_preferences');
//       if (saved) {
//         setUserPreferences(JSON.parse(saved));
//       }
//     } catch (error) {
//       console.error('設定の読み込みに失敗:', error);
//     }
//   }, []);

//   const saveUserPreferences = (prefs: UserPreferences) => {
//     try {
//       localStorage.setItem('calendar_user_preferences', JSON.stringify(prefs));
//       setUserPreferences(prefs);
//     } catch (error) {
//       console.error('設定の保存に失敗:', error);
//     }
//   };

//   const initializeGapi = useCallback(async (): Promise<void> => {
//     if (typeof window === 'undefined') return;

//     try {
//       if (!window.gapi) {
//         await loadScript('https://apis.google.com/js/api.js');
//       }
//       if (!window.google?.accounts) {
//         await loadScript('https://accounts.google.com/gsi/client');
//       }

//       await window.gapi.load('client', initializeGapiClient);
//     } catch (err) {
//       setError('Google APIの初期化に失敗しました');
//       console.error('初期化エラー:', err);
//     }
//   }, []);

//   useEffect(() => {
//     const initialize = async () => {
//       if (!CLIENT_ID) {
//         setError('CLIENT_IDが設定されていません。');
//         return;
//       }
//       if (!GEMINI_API_KEY) {
//         setError('GEMINI_API_KEYが設定されていません。');
//         return;
//       }
//       await initializeGapi();
//       loadUserPreferences();
//     };
//     initialize();
//   }, [CLIENT_ID, GEMINI_API_KEY, initializeGapi, loadUserPreferences]);

//   const loadScript = (src: string): Promise<void> => {
//     return new Promise((resolve, reject) => {
//       if (document.querySelector(`script[src="${src}"]`)) {
//         resolve();
//         return;
//       }
//       const script = document.createElement('script');
//       script.src = src;
//       script.onload = () => resolve();
//       script.onerror = () => reject();
//       document.head.appendChild(script);
//     });
//   };

//   const initializeGapiClient = async (): Promise<void> => {
//     if (window.gapi) {
//       try {
//         await window.gapi.client.init({
//           apiKey: '',
//           discoveryDocs: [DISCOVERY_DOC],
//         });
//         console.log('GAPI client初期化完了');
//         setIsSignedIn(false);
//       } catch (error) {
//         console.error('GAPI client初期化エラー:', error);
//         setError('Google APIクライアントの初期化に失敗しました');
//       }
//     }
//   };

//   const handleAuthClick = (): void => {
//     if (!window.google?.accounts) {
//       setError('Google Identity Services が読み込まれていません');
//       return;
//     }

//     const tokenClient = window.google.accounts.oauth2.initTokenClient({
//       client_id: CLIENT_ID!,
//       scope: SCOPES,
//       callback: async (tokenResponse: TokenResponse) => {
//         if (tokenResponse.error !== undefined) {
//           setError(`認証に失敗しました: ${tokenResponse.error}`);
//           console.error('認証エラー:', tokenResponse);
//           return;
//         }
        
//         window.gapi.client.setToken({ access_token: tokenResponse.access_token });
        
//         try {
//           await window.gapi.client.load('calendar', 'v3');
//           console.log('Calendar APIロード完了');
//           setIsSignedIn(true);
//           setError('');
//           fetchMonthEvents();
//         } catch (error) {
//           console.error('Calendar APIロードエラー:', error);
//           setError('Calendar APIの初期化に失敗しました');
//         }
//       },
//     });

//     tokenClient.requestAccessToken({ prompt: 'consent' });
//   };

//   const handleSignoutClick = (): void => {
//     if (window.gapi) {
//       const token = window.gapi.client.getToken();
//       if (token !== null) {
//         window.google.accounts.oauth2.revoke(token.access_token);
//         window.gapi.client.setToken({ access_token: '' });
//         setIsSignedIn(false);
//         setEvents([]);
//         setFreeTimeSlots([]);
//         setGeminiAdvice(null);
//       }
//     }
//   };

//   const fetchMonthEvents = async (): Promise<void> => {
//     if (!window.gapi || !window.gapi.client || !window.gapi.client.calendar) {
//       setError('Google Calendar APIが初期化されていません');
//       return;
//     }
    
//     setLoading(true);
//     setError('');

//     try {
//       const now = new Date();
//       // 前日から開始
//       const startDate = new Date(now);
//       startDate.setDate(now.getDate() - 1);
//       startDate.setHours(0, 0, 0, 0);
      
//       // 30日後まで
//       const endDate = new Date(now);
//       endDate.setDate(now.getDate() + 30);
//       endDate.setHours(23, 59, 59, 999);

//       const response: GoogleApiResponse = await window.gapi.client.calendar.events.list({
//         calendarId: 'primary',
//         timeMin: startDate.toISOString(),
//         timeMax: endDate.toISOString(),
//         singleEvents: true,
//         orderBy: 'startTime',
//         maxResults: 100,
//       });

//       const items = response.result.items || [];
//       setEvents(items);
      
//       const freeSlots = calculateFreeTimeSlots(items);
//       setFreeTimeSlots(freeSlots);
      
//     } catch (err: unknown) {
//       console.error('Calendar API エラー:', err);
//       const error = err as { result?: { error?: { code: number; message: string } }; message?: string };
//       if (error.result?.error?.code === 403) {
//         setError('Google Calendar APIへのアクセス権限がありません。');
//       } else if (error.result?.error?.code === 401) {
//         setError('認証が無効です。再度ログインしてください。');
//         setIsSignedIn(false);
//       } else {
//         setError(`予定の取得に失敗しました: ${error.result?.error?.message || error.message}`);
//       }
//     } finally {
//       setLoading(false);
//     }
//   };

//   const calculateFreeTimeSlots = (events: CalendarEvent[]): FreeTimeSlot[] => {
//     const today = new Date();
//     const weekFromNow = new Date(today);
//     weekFromNow.setDate(today.getDate() + 7);

//     const relevantEvents = events.filter(event => {
//       const eventStart = event.start?.dateTime ? new Date(event.start.dateTime) : null;
//       return eventStart && eventStart >= today && eventStart <= weekFromNow;
//     });

//     const sortedEvents = relevantEvents
//       .filter(event => event.start?.dateTime && event.end?.dateTime)
//       .map(event => ({
//         start: new Date(event.start!.dateTime!),
//         end: new Date(event.end!.dateTime!)
//       }))
//       .sort((a, b) => a.start.getTime() - b.start.getTime());

//     const freeSlots: FreeTimeSlot[] = [];
//     const currentTime = new Date();
    
//     for (let day = 0; day < 7; day++) {
//       const dayStart = new Date(today);
//       dayStart.setDate(today.getDate() + day);
//       dayStart.setHours(9, 0, 0, 0);
      
//       const dayEnd = new Date(today);
//       dayEnd.setDate(today.getDate() + day);
//       dayEnd.setHours(18, 0, 0, 0);

//       const dayEvents = sortedEvents.filter(event => {
//         return event.start >= dayStart && event.start < dayEnd;
//       });

//       let slotStart = day === 0 ? new Date(Math.max(currentTime.getTime(), dayStart.getTime())) : dayStart;

//       for (const event of dayEvents) {
//         if (event.start > slotStart) {
//           const duration = (event.start.getTime() - slotStart.getTime()) / (1000 * 60);
//           if (duration >= 30) {
//             freeSlots.push({
//               start: new Date(slotStart),
//               end: new Date(event.start),
//               duration: Math.floor(duration)
//             });
//           }
//         }
//         slotStart = new Date(Math.max(event.end.getTime(), slotStart.getTime()));
//       }

//       if (slotStart < dayEnd) {
//         const duration = (dayEnd.getTime() - slotStart.getTime()) / (1000 * 60);
//         if (duration >= 30) {
//           freeSlots.push({
//             start: new Date(slotStart),
//             end: new Date(dayEnd),
//             duration: Math.floor(duration)
//           });
//         }
//       }
//     }

//     return freeSlots;
//   };

//   const getTimeOfDay = (date: Date): 'morning' | 'afternoon' | 'evening' => {
//     const hour = date.getHours();
//     if (hour < 12) return 'morning';
//     if (hour < 18) return 'afternoon';
//     return 'evening';
//   };

//   const getAdviceFromGemini = async (): Promise<void> => {
//     if (!GEMINI_API_KEY || freeTimeSlots.length === 0) return;

//     setLoadingAdvice(true);
//     try {
//       const prompt = createPromptForGemini();
      
//       const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${GEMINI_API_KEY}`, {
//         method: 'POST',
//         headers: {
//           'Content-Type': 'application/json',
//         },
//         body: JSON.stringify({
//           contents: [
//             {
//               parts: [
//                 {
//                   text: prompt
//                 }
//               ]
//             }
//           ]
//         })
//       });

//       if (!response.ok) {
//         throw new Error(`Gemini API エラー: ${response.status}`);
//       }

//       const data = await response.json();
//       const rawText = data.candidates[0].content.parts[0].text;
      
//       // マークダウンのコードブロックを除去
//       const cleanedText = rawText
//         .replace(/```json\n?/g, '')
//         .replace(/```\n?/g, '')
//         .trim();
      
//       console.log('Gemini応答:', cleanedText);
      
//       try {
//         const advice = JSON.parse(cleanedText);
//         setGeminiAdvice(advice);
//       } catch (parseError) {
//         console.error('JSON解析エラー:', parseError);
//         console.error('解析対象テキスト:', cleanedText);
//         setError('AIからの応答を解析できませんでした。もう一度お試しください。');
//       }
      
//     } catch (error) {
//       console.error('Gemini API エラー:', error);
//       setError('AIアドバイスの取得に失敗しました');
//     } finally {
//       setLoadingAdvice(false);
//     }
//   };

//   const createPromptForGemini = (): string => {
//     const freeTimeSummary = freeTimeSlots.map(slot => {
//       const startTime = slot.start.toLocaleString('ja-JP');
//       const endTime = slot.end.toLocaleString('ja-JP');
//       const timeOfDay = getTimeOfDay(slot.start);
//       return `${startTime} - ${endTime} (${slot.duration}分, ${timeOfDay})`;
//     }).join('\n');

//     // ユーザーの好みを考慮したプロンプト
//     const preferenceText = Object.keys(userPreferences.categories).length > 0 
//       ? `\n\nユーザーの好み (スコア: -1=嫌い, 1=好き):\n${Object.entries(userPreferences.categories)
//           .map(([category, data]) => `${category}: ${data.score.toFixed(2)} (選択回数: ${data.frequency})`)
//           .join('\n')}`
//       : '\n\nユーザーの好みデータなし（初回利用）';

//     return `以下の空き時間に基づいて、生産的で実行可能な活動を提案してください。

// 空き時間:
// ${freeTimeSummary}
// ${preferenceText}

// **重要**: 回答は必ず以下のJSON形式のみで返してください。マークダウンやコードブロック（\`\`\`）は使用しないでください。

// {
//   "freeTimeSlots": [
//     {
//       "timeSlot": "時間帯",
//       "duration": "時間の長さ",
//       "suggestions": [
//         {
//           "title": "活動名",
//           "description": "詳細説明",
//           "category": "productivity|health|learning|social|relaxation|wellness",
//           "estimatedTime": "所要時間"
//         }
//       ]
//     }
//   ],
//   "summary": "全体的なアドバイス"
// }

// カテゴリー:
// - productivity: 仕事・作業効率化
// - health: 運動・健康管理
// - learning: 学習・スキルアップ
// - social: 人との交流
// - relaxation: リラックス・休息
// - wellness: メンタルヘルス・瞑想

// ユーザーの好みがある場合は、それを考慮して提案してください。JSON形式のみで回答してください。`;
//   };

// <<<<<<< HEAD:src/components/GoogleCalendar.backup.tsx
//   const handleSuggestionFeedback = (_suggestionId: string, rating: 'positive' | 'negative', category: string, timeOfDay: 'morning' | 'afternoon' | 'evening') => {
//     const newPrefs = { ...userPreferences };
    
//     // カテゴリー好みを更新
//     if (!newPrefs.categories[category]) {
//       newPrefs.categories[category] = { score: 0, frequency: 0 };
//     }
    
//     const currentScore = newPrefs.categories[category].score;
//     const frequency = newPrefs.categories[category].frequency + 1;
    
//     // スコア更新（-1 to 1の範囲）
//     const feedbackValue = rating === 'positive' ? 0.2 : -0.2;
//     const newScore = Math.max(-1, Math.min(1, currentScore + feedbackValue));
    
//     newPrefs.categories[category] = {
//       score: newScore,
//       frequency: frequency
//     };
    
//     // 時間帯好みを更新
//     if (!newPrefs.timePreferences[category]) {
//       newPrefs.timePreferences[category] = { morning: 0, afternoon: 0, evening: 0 };
//     }
    
//     const timeScore = newPrefs.timePreferences[category][timeOfDay];
//     newPrefs.timePreferences[category][timeOfDay] = Math.max(-1, Math.min(1, timeScore + feedbackValue));
    
//     newPrefs.lastUpdated = new Date().toISOString();
//     saveUserPreferences(newPrefs);
//   };

// =======
// >>>>>>> origin/calendar+mail完成版:src/components/GoogleCalendar.tsx
//   const addSuggestionToCalendar = async (suggestion: GeminiAdvice['freeTimeSlots'][0]['suggestions'][0], slot: FreeTimeSlot) => {
//     if (!window.gapi || !window.gapi.client || !window.gapi.client.calendar) {
//       setError('Calendar APIが初期化されていません');
//       return;
//     }

//     const suggestionId = `${suggestion.title}-${Date.now()}`;
//     setAddingToCalendar(suggestionId);

//     try {
//       // 提案の時間を計算（デフォルトは30分）
//       const duration = parseInt(suggestion.estimatedTime) || 30;
//       const endTime = new Date(slot.start.getTime() + duration * 60000);
      
//       // 空き時間を超えないように調整
//       const actualEndTime = endTime > slot.end ? slot.end : endTime;

//       const event: CalendarEventResource = {
//         summary: `💡 ${suggestion.title}`,
//         description: `${suggestion.description}\n\nカテゴリー: ${suggestion.category}\nAIによる提案`,
//         start: {
//           dateTime: slot.start.toISOString(),
//           timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
//         },
//         end: {
//           dateTime: actualEndTime.toISOString(),
//           timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
//         },
//         colorId: getCategoryColor(suggestion.category),
//       };

//       const response = await window.gapi.client.calendar.events.insert({
//         calendarId: 'primary',
//         resource: event,
//       });

//       if (response.status === 200) {
//         // カレンダーを更新
//         fetchMonthEvents();
        
//         alert('カレンダーに追加されました！');
//       }
//     } catch (error) {
//       console.error('カレンダー追加エラー:', error);
//       setError('カレンダーへの追加に失敗しました');
//     } finally {
//       setAddingToCalendar(null);
//     }
//   };

//   const getCategoryColor = (category: string): string => {
//     const colors: { [key: string]: string } = {
//       productivity: '1', // 青
//       health: '2', // 緑
//       learning: '3', // 紫
//       social: '5', // 黄
//       relaxation: '4', // 赤
//       wellness: '6', // オレンジ
//     };
//     return colors[category] || '7';
//   };

//   const getCategoryStyle = (category: string): string => {
//     switch (category) {
//       case 'productivity':
//         return styles.categoryProductivity;
//       case 'health':
//         return styles.categoryHealth;
//       case 'learning':
//         return styles.categoryLearning;
//       case 'social':
//         return styles.categorySocial;
//       case 'relaxation':
//         return styles.categoryRelaxation;
//       case 'wellness':
//         return styles.categoryWellness;
//       default:
//         return styles.categoryProductivity;
//     }
//   };

//   const formatTime = (dateTimeString?: string): string => {
//     if (!dateTimeString) return '終日';
//     const date = new Date(dateTimeString);
//     return date.toLocaleTimeString('ja-JP', { 
//       hour: '2-digit', 
//       minute: '2-digit',
//       hour12: false 
//     });
//   };

//   const formatDate = (dateString?: string): string => {
//     if (!dateString) return '';
//     const date = new Date(dateString);
//     return date.toLocaleDateString('ja-JP', { 
//       year: 'numeric',
//       month: 'long',
//       day: 'numeric'
//     });
//   };

//   const isEventPast = (event: CalendarEvent): boolean => {
//     const now = new Date();
    
//     if (event.end?.dateTime) {
//       return new Date(event.end.dateTime) < now;
//     } else if (event.start?.dateTime) {
//       return new Date(event.start.dateTime) < now;
//     } else if (event.start?.date) {
//       const eventDate = new Date(event.start.date);
//       eventDate.setHours(23, 59, 59, 999); // 終日イベントは日の終わりまで
//       return eventDate < now;
//     }
    
//     return false;
//   };

//   const today = new Date().toLocaleDateString('ja-JP', { 
//     year: 'numeric',
//     month: 'long',
//     day: 'numeric',
//     weekday: 'long'
//   });

//   if (!CLIENT_ID || !GEMINI_API_KEY) {
//     return (
//       <div className={styles.container}>
//         <div className={styles.card}>
//           <div className={styles.emptyState}>
//             <AlertCircle className={styles.emptyStateIcon} size={64} />
//             <h3 className={styles.emptyStateTitle}>設定エラー</h3>
//             <p className={styles.errorText}>
//               必要なAPIキーが設定されていません。
//             </p>
//             <div className={styles.configPanel}>
//               <p className={styles.configTitle}>設定手順:</p>
//               <ol className={styles.configList}>
//                 <li className={styles.configItem}>プロジェクトルートに<code className={styles.configCode}>.env.local</code>ファイルを作成</li>
//                 <li className={styles.configItem}>
//                   以下を追加:
//                   <br />
//                   <code className={styles.configCodeBlock}>
//                     NEXT_PUBLIC_GOOGLE_CLIENT_ID=your_client_id_here<br />
//                     NEXT_PUBLIC_GEMINI_API_KEY=your_gemini_api_key_here
//                   </code>
//                 </li>
//                 <li className={styles.configItem}>アプリケーションを再起動</li>
//               </ol>
//             </div>
//           </div>
//         </div>
//       </div>
//     );
//   }

//   return (
//     <div className={styles.container}>
//       <div className={styles.grid}>
//         {/* カレンダー部分 */}
//         <div className={styles.card}>
//           <div className={styles.header}>
//             <div className={styles.headerLeft}>
//               <Calendar size={32} color="#2563eb" />
//               <div>
//                 <h1 className={styles.title}>直近の予定</h1>
//                 <p className={styles.subtitle}>{today}</p>
//               </div>
//             </div>
            
//             <div className={styles.buttonGroup}>
//               <button
//                 onClick={() => setShowPreferences(!showPreferences)}
//                 className={`${styles.button} ${styles.settingsButton}`}
//               >
//                 <Settings size={16} />
//               </button>
              
//               {!isSignedIn ? (
//                 <button
//                   onClick={handleAuthClick}
//                   className={`${styles.button} ${styles.buttonPrimary}`}
//                 >
//                   Googleアカウントでログイン
//                 </button>
//               ) : (
//                 <div className={styles.buttonGroup}>
//                   <button
//                     onClick={fetchMonthEvents}
//                     disabled={loading}
//                     className={`${styles.button} ${styles.buttonSuccess} ${loading ? styles.buttonDisabled : ''}`}
//                   >
//                     {loading ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <Calendar size={16} />}
//                     <span>更新</span>
//                   </button>
//                   <button
//                     onClick={handleSignoutClick}
//                     className={`${styles.button} ${styles.buttonGray}`}
//                   >
//                     ログアウト
//                   </button>
//                 </div>
//               )}
//             </div>
//           </div>

//           {/* ユーザー設定パネル */}
//           {showPreferences && (
//             <div className={styles.preferencesPanel}>
//               <h3 className={styles.preferencesTitle}>学習済みの好み</h3>
//               <div className={styles.preferencesGrid}>
//                 {SUGGESTION_CATEGORIES.map(category => {
//                   const pref = userPreferences.categories[category.id];
//                   const IconComponent = category.icon;
//                   return (
//                     <div key={category.id} className={styles.preferenceItem}>
//                       <IconComponent size={16} />
//                       <span>{category.name}</span>
//                       <div className={styles.preferenceBar}>
//                         <div 
//                           className={styles.preferenceProgress}
//                           style={{ 
//                             width: `${Math.max(0, ((pref?.score || 0) + 1) * 50)}%`
//                           }}
//                         />
//                       </div>
//                       <span className={styles.preferenceScore}>
//                         {pref ? `${(pref.score * 100).toFixed(0)}%` : '0%'}
//                       </span>
//                     </div>
//                   );
//                 })}
//               </div>
//               <p className={styles.preferenceNote}>
//                 フィードバックに基づいて自動学習されます
//               </p>
//             </div>
//           )}

//           {error && (
//             <div className={styles.error}>
//               <AlertCircle size={20} />
//               <span className={styles.errorText}>{error}</span>
//             </div>
//           )}

//           {!isSignedIn && !error && (
//             <div className={styles.emptyState}>
//               <Calendar className={styles.emptyStateIcon} size={64} />
//               <h3 className={styles.emptyStateTitle}>Googleカレンダーに接続</h3>
//               <p className={styles.emptyStateText}>
//                 ログインして直近の予定を表示
//               </p>
//             </div>
//           )}

//           {loading && (
//             <div className={styles.emptyState}>
//               <Loader2 size={32} color="#2563eb" style={{ animation: 'spin 1s linear infinite' }} />
//               <p className={styles.emptyStateText}>予定を読み込んでいます...</p>
//             </div>
//           )}

//           {events.length > 0 && (
//             <div className={styles.eventsContainer}>
//               <h2 className={styles.eventsTitle}>
//                 直近の予定 ({events.length}件)
//               </h2>
//               {events.slice(0, 10).map((event, index) => {
//                 const isPast = isEventPast(event);
//                 return (
//                   <div
//                     key={event.id || index}
//                     className={isPast ? styles.eventCardPast : styles.eventCard}
//                   >
//                     <div className={styles.eventHeader}>
//                       <div className={styles.eventContent}>
//                         <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
//                           <h3 className={isPast ? styles.eventTitlePast : styles.eventTitle}>
//                             {event.summary || '無題の予定'}
//                           </h3>
//                           {isPast && (
//                             <span className={styles.pastLabel}>終了</span>
//                           )}
//                         </div>
                        
//                         <div className={isPast ? styles.eventDetailsPast : styles.eventDetails}>
//                           <div className={styles.eventDetail}>
//                             <Clock size={16} />
//                             <span>
//                               {event.start?.dateTime ? (
//                                 `${formatDate(event.start.dateTime)} ${formatTime(event.start.dateTime)} - ${formatTime(event.end?.dateTime)}`
//                               ) : event.start?.date ? (
//                                 `${formatDate(event.start.date)} (終日)`
//                               ) : (
//                                 '日時未定'
//                               )}
//                             </span>
//                           </div>
                          
//                           {event.location && (
//                             <div className={styles.eventDetail}>
//                               <MapPin size={16} />
//                               <span className={styles.eventLocation}>{event.location}</span>
//                             </div>
//                           )}
//                         </div>
//                       </div>
//                     </div>
//                   </div>
//                 );
//               })}
//               {events.length > 10 && (
//                 <p className={styles.eventsMore}>
//                   他 {events.length - 10} 件の予定があります
//                 </p>
//               )}
//             </div>
//           )}
//         </div>

//         {/* AIアドバイス部分 */}
//         <div className={styles.card}>
//           <div className={styles.header}>
//             <div className={styles.headerLeft}>
//               <Brain size={32} color="#7c3aed" />
//               <div>
//                 <h2 className={styles.title}>AIアドバイス</h2>
//                 <p className={styles.subtitle}>空き時間の活用提案</p>
//               </div>
//             </div>
            
//             {freeTimeSlots.length > 0 && (
//               <button
//                 onClick={getAdviceFromGemini}
//                 disabled={loadingAdvice}
//                 className={`${styles.button} ${styles.buttonPurple} ${loadingAdvice ? styles.buttonDisabled : ''}`}
//               >
//                 {loadingAdvice ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <Lightbulb size={16} />}
//                 <span>アドバイス取得</span>
//               </button>
//             )}
//           </div>

//           {freeTimeSlots.length === 0 && isSignedIn && !loading && (
//             <div className={styles.emptyState}>
//               <Clock className={styles.emptyStateIcon} size={64} />
//               <h3 className={styles.emptyStateTitle}>空き時間がありません</h3>
//               <p className={styles.emptyStateText}>
//                 今週は予定がぎっしりですね
//               </p>
//             </div>
//           )}

//           {freeTimeSlots.length > 0 && !geminiAdvice && (
//             <div className={styles.emptyState}>
//               <Lightbulb className={styles.emptyStateIcon} size={64} />
//               <h3 className={styles.emptyStateTitle}>空き時間を発見</h3>
//               <p className={styles.emptyStateText}>
//                 {freeTimeSlots.length}個の空き時間があります
//               </p>
//               <div className={styles.freeTimeList}>
//                 {freeTimeSlots.map((slot, index) => (
//                   <div key={index} className={styles.freeTimeItem}>
//                     <span className={styles.freeTimeDate}>
//                       {slot.start.toLocaleDateString('ja-JP', { month: 'short', day: 'numeric', weekday: 'short' })}
//                     </span>
//                     {' '}
//                     <span>
//                       {slot.start.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })} - 
//                       {slot.end.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}
//                     </span>
//                     {' '}
//                     <span className={styles.freeTimeDuration}>({slot.duration}分)</span>
//                   </div>
//                 ))}
//               </div>
//             </div>
//           )}

//           {loadingAdvice && (
//             <div className={styles.emptyState}>
//               <Loader2 size={32} color="#7c3aed" style={{ animation: 'spin 1s linear infinite' }} />
//               <p className={styles.emptyStateText}>AIがアドバイスを考えています...</p>
//             </div>
//           )}

//           {geminiAdvice && (
//             <div className={styles.adviceContainer}>
//               <div className={styles.advicePanel}>
//                 <h3 className={styles.advicePanelTitle}>総合アドバイス</h3>
//                 <p className={styles.advicePanelText}>{geminiAdvice.summary}</p>
//               </div>
              
//               <div className={styles.adviceSection}>
//                 <h3 className={styles.adviceSectionTitle}>時間別提案</h3>
//                 {geminiAdvice.freeTimeSlots.map((slot, slotIndex) => {
//                   const correspondingSlot = freeTimeSlots[slotIndex];
//                   return (
//                     <div key={slotIndex} className={styles.timeSlot}>
//                       <div className={styles.timeSlotHeader}>
//                         <Clock size={16} color="#6b7280" />
//                         <span className={styles.timeSlotTitle}>{slot.timeSlot}</span>
//                         <span className={styles.timeSlotDuration}>({slot.duration})</span>
//                       </div>
                      
//                       <div className={styles.suggestions}>
//                         {slot.suggestions.map((suggestion, suggestionIndex) => {
//                           const categoryInfo = SUGGESTION_CATEGORIES.find(c => c.id === suggestion.category);
//                           const IconComponent = categoryInfo?.icon || Coffee;
//                           const suggestionId = `${suggestion.title}-${slotIndex}-${suggestionIndex}`;
//                           const isAdding = addingToCalendar === suggestionId;
                          
//                           return (
//                             <div key={suggestionIndex} className={styles.suggestion}>
//                               <div className={styles.suggestionHeader}>
//                                 <div className={styles.suggestionTitle}>
//                                   <IconComponent size={16} color="#6b7280" />
//                                   <span className={styles.suggestionName}>{suggestion.title}</span>
//                                   <span className={styles.suggestionTime}>
//                                     {suggestion.estimatedTime}
//                                   </span>
//                                 </div>
                                
//                                 <div className={styles.suggestionActions}>
//                                   {correspondingSlot && (
//                                     <button
//                                       onClick={() => addSuggestionToCalendar(suggestion, correspondingSlot)}
//                                       disabled={isAdding}
//                                       className={`${styles.button} ${styles.buttonBlue} ${isAdding ? styles.buttonDisabled : ''}`}
//                                       title="カレンダーに追加"
//                                     >
//                                       {isAdding ? (
//                                         <Loader2 size={12} style={{ animation: 'spin 1s linear infinite' }} />
//                                       ) : (
//                                         <Plus size={12} />
//                                       )}
//                                       <span>追加</span>
//                                     </button>
//                                   )}
//                                 </div>
//                               </div>
                              
//                               <p className={styles.suggestionDescription}>{suggestion.description}</p>
                              
//                               {categoryInfo && (
//                                 <div className={styles.suggestionCategory}>
//                                   <span className={styles.categoryLabel}>カテゴリー:</span>
//                                   <span className={`${styles.categoryTag} ${getCategoryStyle(suggestion.category)}`}>
//                                     {categoryInfo.name}
//                                   </span>
//                                 </div>
//                               )}
//                             </div>
//                           );
//                         })}
//                       </div>
//                     </div>
//                   );
//                 })}
//               </div>

//               {/* 学習状況の表示 */}
//               {Object.keys(userPreferences.categories).length > 0 && (
//                 <div className={styles.learningPanel}>
//                   <h3 className={styles.learningTitle}>🧠 学習済みの好み</h3>
//                   <div className={styles.learningText}>
//                     <p>あなたのフィードバックから学習した好みを反映しています：</p>
//                     <div className={styles.learningTags}>
//                       {Object.entries(userPreferences.categories)
//                         .filter(([, data]) => data.score > 0.1)
//                         .sort(([, a], [, b]) => b.score - a.score)
//                         .slice(0, 3)
//                         .map(([category, data]) => {
//                           const categoryInfo = SUGGESTION_CATEGORIES.find(c => c.id === category);
//                           return (
//                             <span key={category} className={styles.learningTag}>
//                               {categoryInfo?.name || category} ({(data.score * 100).toFixed(0)}%)
//                             </span>
//                           );
//                         })}
//                     </div>
//                   </div>
//                 </div>
//               )}
//             </div>
//           )}

//           {!isSignedIn && (
//             <div className={styles.emptyState}>
//               <Brain className={styles.emptyStateIcon} size={64} />
//               <h3 className={styles.emptyStateTitle}>AIアドバイス</h3>
//               <p className={styles.emptyStateText}>
//                 カレンダーにログインしてAIアドバイスを取得
//               </p>
//             </div>
//           )}
//         </div>
//       </div>
//     </div>
//   );
// };

// export default GoogleCalendar;






'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Calendar, Clock, MapPin, AlertCircle, Loader2, Brain, Lightbulb, Plus, ThumbsUp, ThumbsDown, Settings, BookOpen, Dumbbell, Coffee, Users, Code, Heart } from 'lucide-react';
import styles from './GoogleCalendar.module.css';

interface CalendarEvent {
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

interface GoogleApiResponse {
  result: {
    items?: CalendarEvent[];
    error?: {
      code: number;
      message: string;
    };
  };
}

interface FreeTimeSlot {
  start: Date;
  end: Date;
  duration: number; // minutes
}

interface GeminiAdvice {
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

interface UserPreferences {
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

interface GoogleGapi {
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

interface GoogleAccounts {
  oauth2: {
    initTokenClient: (config: {
      client_id: string;
      scope: string;
      callback: (response: TokenResponse) => void;
    }) => TokenClient;
    revoke: (token: string) => void;
  };
}

interface TokenResponse {
  access_token: string;
  error?: string;
}

interface TokenClient {
  requestAccessToken: (options: { prompt: string }) => void;
}

interface CalendarEventResource {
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

declare global {
  interface Window {
    gapi: GoogleGapi;
    google: {
      accounts: GoogleAccounts;
    };
  }
}

const SUGGESTION_CATEGORIES = [
  { id: 'productivity', name: '生産性', icon: Code, color: 'blue' },
  { id: 'health', name: '健康', icon: Dumbbell, color: 'green' },
  { id: 'learning', name: '学習', icon: BookOpen, color: 'purple' },
  { id: 'social', name: '社交', icon: Users, color: 'yellow' },
  { id: 'relaxation', name: 'リラックス', icon: Coffee, color: 'pink' },
  { id: 'wellness', name: 'ウェルネス', icon: Heart, color: 'red' },
];

const GoogleCalendar: React.FC = () => {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [isSignedIn, setIsSignedIn] = useState<boolean>(false);
  const [freeTimeSlots, setFreeTimeSlots] = useState<FreeTimeSlot[]>([]);
  const [geminiAdvice, setGeminiAdvice] = useState<GeminiAdvice | null>(null);
  const [loadingAdvice, setLoadingAdvice] = useState<boolean>(false);
  const [userPreferences, setUserPreferences] = useState<UserPreferences>({
    categories: {},
    timePreferences: {},
    lastUpdated: new Date().toISOString()
  });
  const [showPreferences, setShowPreferences] = useState<boolean>(false);
  const [addingToCalendar, setAddingToCalendar] = useState<string | null>(null);

  // API設定
  const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const GEMINI_API_KEY = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  const DISCOVERY_DOC = 'https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest';
  const SCOPES = 'https://www.googleapis.com/auth/calendar';

  const loadUserPreferences = useCallback(() => {
    try {
      const saved = localStorage.getItem('calendar_user_preferences');
      if (saved) {
        setUserPreferences(JSON.parse(saved));
      }
    } catch (error) {
      console.error('設定の読み込みに失敗:', error);
    }
  }, []);

  const saveUserPreferences = (prefs: UserPreferences) => {
    try {
      localStorage.setItem('calendar_user_preferences', JSON.stringify(prefs));
      setUserPreferences(prefs);
    } catch (error) {
      console.error('設定の保存に失敗:', error);
    }
  };

  const initializeGapi = useCallback(async (): Promise<void> => {
    if (typeof window === 'undefined') return;

    try {
      if (!window.gapi) {
        await loadScript('https://apis.google.com/js/api.js');
      }
      if (!window.google?.accounts) {
        await loadScript('https://accounts.google.com/gsi/client');
      }

      await window.gapi.load('client', initializeGapiClient);
    } catch (err) {
      setError('Google APIの初期化に失敗しました');
      console.error('初期化エラー:', err);
    }
  }, []);

  useEffect(() => {
    const initialize = async () => {
      if (!CLIENT_ID) {
        setError('CLIENT_IDが設定されていません。');
        return;
      }
      if (!GEMINI_API_KEY) {
        setError('GEMINI_API_KEYが設定されていません。');
        return;
      }
      await initializeGapi();
      loadUserPreferences();
    };
    initialize();
  }, [CLIENT_ID, GEMINI_API_KEY, initializeGapi, loadUserPreferences]);

  const loadScript = (src: string): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve();
        return;
      }
      const script = document.createElement('script');
      script.src = src;
      script.onload = () => resolve();
      script.onerror = () => reject();
      document.head.appendChild(script);
    });
  };

  const initializeGapiClient = async (): Promise<void> => {
    if (window.gapi) {
      try {
        await window.gapi.client.init({
          apiKey: '',
          discoveryDocs: [DISCOVERY_DOC],
        });
        console.log('GAPI client初期化完了');
        setIsSignedIn(false);
      } catch (error) {
        console.error('GAPI client初期化エラー:', error);
        setError('Google APIクライアントの初期化に失敗しました');
      }
    }
  };

  const handleAuthClick = (): void => {
    if (!window.google?.accounts) {
      setError('Google Identity Services が読み込まれていません');
      return;
    }

    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID!,
      scope: SCOPES,
      callback: async (tokenResponse: TokenResponse) => {
        if (tokenResponse.error !== undefined) {
          setError(`認証に失敗しました: ${tokenResponse.error}`);
          console.error('認証エラー:', tokenResponse);
          return;
        }
        
        window.gapi.client.setToken({ access_token: tokenResponse.access_token });
        
        try {
          await window.gapi.client.load('calendar', 'v3');
          console.log('Calendar APIロード完了');
          setIsSignedIn(true);
          setError('');
          fetchMonthEvents();
        } catch (error) {
          console.error('Calendar APIロードエラー:', error);
          setError('Calendar APIの初期化に失敗しました');
        }
      },
    });

    tokenClient.requestAccessToken({ prompt: 'consent' });
  };

  const handleSignoutClick = (): void => {
    if (window.gapi) {
      const token = window.gapi.client.getToken();
      if (token !== null) {
        window.google.accounts.oauth2.revoke(token.access_token);
        window.gapi.client.setToken({ access_token: '' });
        setIsSignedIn(false);
        setEvents([]);
        setFreeTimeSlots([]);
        setGeminiAdvice(null);
      }
    }
  };

  const fetchMonthEvents = async (): Promise<void> => {
    if (!window.gapi || !window.gapi.client || !window.gapi.client.calendar) {
      setError('Google Calendar APIが初期化されていません');
      return;
    }
    
    setLoading(true);
    setError('');

    try {
      const now = new Date();
      // 前日から開始
      const startDate = new Date(now);
      startDate.setDate(now.getDate() - 1);
      startDate.setHours(0, 0, 0, 0);
      
      // 30日後まで
      const endDate = new Date(now);
      endDate.setDate(now.getDate() + 30);
      endDate.setHours(23, 59, 59, 999);

      const response: GoogleApiResponse = await window.gapi.client.calendar.events.list({
        calendarId: 'primary',
        timeMin: startDate.toISOString(),
        timeMax: endDate.toISOString(),
        singleEvents: true,
        orderBy: 'startTime',
        maxResults: 100,
      });

      const items = response.result.items || [];
      setEvents(items);
      
      const freeSlots = calculateFreeTimeSlots(items);
      setFreeTimeSlots(freeSlots);
      
    } catch (err: unknown) {
      console.error('Calendar API エラー:', err);
      const error = err as { result?: { error?: { code: number; message: string } }; message?: string };
      if (error.result?.error?.code === 403) {
        setError('Google Calendar APIへのアクセス権限がありません。');
      } else if (error.result?.error?.code === 401) {
        setError('認証が無効です。再度ログインしてください。');
        setIsSignedIn(false);
      } else {
        setError(`予定の取得に失敗しました: ${error.result?.error?.message || error.message}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const calculateFreeTimeSlots = (events: CalendarEvent[]): FreeTimeSlot[] => {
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
  };

  const getTimeOfDay = (date: Date): 'morning' | 'afternoon' | 'evening' => {
    const hour = date.getHours();
    if (hour < 12) return 'morning';
    if (hour < 18) return 'afternoon';
    return 'evening';
  };

  const getAdviceFromGemini = async (): Promise<void> => {
    if (!GEMINI_API_KEY || freeTimeSlots.length === 0) return;

    setLoadingAdvice(true);
    try {
      const prompt = createPromptForGemini();
      
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${GEMINI_API_KEY}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: prompt
                }
              ]
            }
          ]
        })
      });

      if (!response.ok) {
        throw new Error(`Gemini API エラー: ${response.status}`);
      }

      const data = await response.json();
      const rawText = data.candidates[0].content.parts[0].text;
      
      // マークダウンのコードブロックを除去
      const cleanedText = rawText
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();
      
      console.log('Gemini応答:', cleanedText);
      
      try {
        const advice = JSON.parse(cleanedText);
        setGeminiAdvice(advice);
      } catch (parseError) {
        console.error('JSON解析エラー:', parseError);
        console.error('解析対象テキスト:', cleanedText);
        setError('AIからの応答を解析できませんでした。もう一度お試しください。');
      }
      
    } catch (error) {
      console.error('Gemini API エラー:', error);
      setError('AIアドバイスの取得に失敗しました');
    } finally {
      setLoadingAdvice(false);
    }
  };

  const createPromptForGemini = (): string => {
    const freeTimeSummary = freeTimeSlots.map(slot => {
      const startTime = slot.start.toLocaleString('ja-JP');
      const endTime = slot.end.toLocaleString('ja-JP');
      const timeOfDay = getTimeOfDay(slot.start);
      return `${startTime} - ${endTime} (${slot.duration}分, ${timeOfDay})`;
    }).join('\n');

    // ユーザーの好みを考慮したプロンプト
    const preferenceText = Object.keys(userPreferences.categories).length > 0 
      ? `\n\nユーザーの好み (スコア: -1=嫌い, 1=好き):\n${Object.entries(userPreferences.categories)
          .map(([category, data]) => `${category}: ${data.score.toFixed(2)} (選択回数: ${data.frequency})`)
          .join('\n')}`
      : '\n\nユーザーの好みデータなし（初回利用）';

    return `以下の空き時間に基づいて、生産的で実行可能な活動を提案してください。

空き時間:
${freeTimeSummary}
${preferenceText}

**重要**: 回答は必ず以下のJSON形式のみで返してください。マークダウンやコードブロック（\`\`\`）は使用しないでください。

{
  "freeTimeSlots": [
    {
      "timeSlot": "時間帯",
      "duration": "時間の長さ",
      "suggestions": [
        {
          "title": "活動名",
          "description": "詳細説明",
          "category": "productivity|health|learning|social|relaxation|wellness",
          "estimatedTime": "所要時間"
        }
      ]
    }
  ],
  "summary": "全体的なアドバイス"
}

カテゴリー:
- productivity: 仕事・作業効率化
- health: 運動・健康管理
- learning: 学習・スキルアップ
- social: 人との交流
- relaxation: リラックス・休息
- wellness: メンタルヘルス・瞑想

ユーザーの好みがある場合は、それを考慮して提案してください。JSON形式のみで回答してください。`;
  };

  const handleSuggestionFeedback = (_suggestionId: string, rating: 'positive' | 'negative', category: string, timeOfDay: 'morning' | 'afternoon' | 'evening') => {
    const newPrefs = { ...userPreferences };
    
    // カテゴリー好みを更新
    if (!newPrefs.categories[category]) {
      newPrefs.categories[category] = { score: 0, frequency: 0 };
    }
    
    const currentScore = newPrefs.categories[category].score;
    const frequency = newPrefs.categories[category].frequency + 1;
    
    // スコア更新（-1 to 1の範囲）
    const feedbackValue = rating === 'positive' ? 0.2 : -0.2;
    const newScore = Math.max(-1, Math.min(1, currentScore + feedbackValue));
    
    newPrefs.categories[category] = {
      score: newScore,
      frequency: frequency
    };
    
    // 時間帯好みを更新
    if (!newPrefs.timePreferences[category]) {
      newPrefs.timePreferences[category] = { morning: 0, afternoon: 0, evening: 0 };
    }
    
    const timeScore = newPrefs.timePreferences[category][timeOfDay];
    newPrefs.timePreferences[category][timeOfDay] = Math.max(-1, Math.min(1, timeScore + feedbackValue));
    
    newPrefs.lastUpdated = new Date().toISOString();
    saveUserPreferences(newPrefs);
  };

  const addSuggestionToCalendar = async (suggestion: GeminiAdvice['freeTimeSlots'][0]['suggestions'][0], slot: FreeTimeSlot) => {
    if (!window.gapi || !window.gapi.client || !window.gapi.client.calendar) {
      setError('Calendar APIが初期化されていません');
      return;
    }

    const suggestionId = `${suggestion.title}-${Date.now()}`;
    setAddingToCalendar(suggestionId);

    try {
      // 提案の時間を計算（デフォルトは30分）
      const duration = parseInt(suggestion.estimatedTime) || 30;
      const endTime = new Date(slot.start.getTime() + duration * 60000);
      
      // 空き時間を超えないように調整
      const actualEndTime = endTime > slot.end ? slot.end : endTime;

      const event: CalendarEventResource = {
        summary: `💡 ${suggestion.title}`,
        description: `${suggestion.description}\n\nカテゴリー: ${suggestion.category}\nAIによる提案`,
        start: {
          dateTime: slot.start.toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        end: {
          dateTime: actualEndTime.toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        colorId: getCategoryColor(suggestion.category),
      };

      const response = await window.gapi.client.calendar.events.insert({
        calendarId: 'primary',
        resource: event,
      });

      if (response.status === 200) {
        // カレンダーを更新
        fetchMonthEvents();
        
        alert('カレンダーに追加されました！');
      }
    } catch (error) {
      console.error('カレンダー追加エラー:', error);
      setError('カレンダーへの追加に失敗しました');
    } finally {
      setAddingToCalendar(null);
    }
  };

  const getCategoryColor = (category: string): string => {
    const colors: { [key: string]: string } = {
      productivity: '1', // 青
      health: '2', // 緑
      learning: '3', // 紫
      social: '5', // 黄
      relaxation: '4', // 赤
      wellness: '6', // オレンジ
    };
    return colors[category] || '7';
  };

  const getCategoryStyle = (category: string): string => {
    switch (category) {
      case 'productivity':
        return styles.categoryProductivity;
      case 'health':
        return styles.categoryHealth;
      case 'learning':
        return styles.categoryLearning;
      case 'social':
        return styles.categorySocial;
      case 'relaxation':
        return styles.categoryRelaxation;
      case 'wellness':
        return styles.categoryWellness;
      default:
        return styles.categoryProductivity;
    }
  };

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

  const isEventPast = (event: CalendarEvent): boolean => {
    const now = new Date();
    
    if (event.end?.dateTime) {
      return new Date(event.end.dateTime) < now;
    } else if (event.start?.dateTime) {
      return new Date(event.start.dateTime) < now;
    } else if (event.start?.date) {
      const eventDate = new Date(event.start.date);
      eventDate.setHours(23, 59, 59, 999); // 終日イベントは日の終わりまで
      return eventDate < now;
    }
    
    return false;
  };

  const today = new Date().toLocaleDateString('ja-JP', { 
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long'
  });

  if (!CLIENT_ID || !GEMINI_API_KEY) {
    return (
      <div className={styles.container}>
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <AlertCircle className={styles.emptyStateIcon} size={64} />
            <h3 className={styles.emptyStateTitle}>設定エラー</h3>
            <p className={styles.errorText}>
              必要なAPIキーが設定されていません。
            </p>
            <div className={styles.configPanel}>
              <p className={styles.configTitle}>設定手順:</p>
              <ol className={styles.configList}>
                <li className={styles.configItem}>プロジェクトルートに<code className={styles.configCode}>.env.local</code>ファイルを作成</li>
                <li className={styles.configItem}>
                  以下を追加:
                  <br />
                  <code className={styles.configCodeBlock}>
                    NEXT_PUBLIC_GOOGLE_CLIENT_ID=your_client_id_here<br />
                    NEXT_PUBLIC_GEMINI_API_KEY=your_gemini_api_key_here
                  </code>
                </li>
                <li className={styles.configItem}>アプリケーションを再起動</li>
              </ol>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.grid}>
        {/* カレンダー部分 */}
        <div className={styles.card}>
          <div className={styles.header}>
            <div className={styles.headerLeft}>
              <Calendar size={32} color="#2563eb" />
              <div>
                <h1 className={styles.title}>直近の予定</h1>
                <p className={styles.subtitle}>{today}</p>
              </div>
            </div>
            
            <div className={styles.buttonGroup}>
              <button
                onClick={() => setShowPreferences(!showPreferences)}
                className={`${styles.button} ${styles.settingsButton}`}
              >
                <Settings size={16} />
              </button>
              
              {!isSignedIn ? (
                <button
                  onClick={handleAuthClick}
                  className={`${styles.button} ${styles.buttonPrimary}`}
                >
                  Googleアカウントでログイン
                </button>
              ) : (
                <div className={styles.buttonGroup}>
                  <button
                    onClick={fetchMonthEvents}
                    disabled={loading}
                    className={`${styles.button} ${styles.buttonSuccess} ${loading ? styles.buttonDisabled : ''}`}
                  >
                    {loading ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <Calendar size={16} />}
                    <span>更新</span>
                  </button>
                  <button
                    onClick={handleSignoutClick}
                    className={`${styles.button} ${styles.buttonGray}`}
                  >
                    ログアウト
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* ユーザー設定パネル */}
          {showPreferences && (
            <div className={styles.preferencesPanel}>
              <h3 className={styles.preferencesTitle}>学習済みの好み</h3>
              <div className={styles.preferencesGrid}>
                {SUGGESTION_CATEGORIES.map(category => {
                  const pref = userPreferences.categories[category.id];
                  const IconComponent = category.icon;
                  return (
                    <div key={category.id} className={styles.preferenceItem}>
                      <IconComponent size={16} />
                      <span>{category.name}</span>
                      <div className={styles.preferenceBar}>
                        <div 
                          className={styles.preferenceProgress}
                          style={{ 
                            width: `${Math.max(0, ((pref?.score || 0) + 1) * 50)}%`
                          }}
                        />
                      </div>
                      <span className={styles.preferenceScore}>
                        {pref ? `${(pref.score * 100).toFixed(0)}%` : '0%'}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className={styles.preferenceNote}>
                フィードバックに基づいて自動学習されます
              </p>
            </div>
          )}

          {error && (
            <div className={styles.error}>
              <AlertCircle size={20} />
              <span className={styles.errorText}>{error}</span>
            </div>
          )}

          {!isSignedIn && !error && (
            <div className={styles.emptyState}>
              <Calendar className={styles.emptyStateIcon} size={64} />
              <h3 className={styles.emptyStateTitle}>Googleカレンダーに接続</h3>
              <p className={styles.emptyStateText}>
                ログインして直近の予定を表示
              </p>
            </div>
          )}

          {loading && (
            <div className={styles.emptyState}>
              <Loader2 size={32} color="#2563eb" style={{ animation: 'spin 1s linear infinite' }} />
              <p className={styles.emptyStateText}>予定を読み込んでいます...</p>
            </div>
          )}

          {events.length > 0 && (
            <div className={styles.eventsContainer}>
              <h2 className={styles.eventsTitle}>
                直近の予定 ({events.length}件)
              </h2>
              {events.slice(0, 10).map((event, index) => {
                const isPast = isEventPast(event);
                return (
                  <div
                    key={event.id || index}
                    className={isPast ? styles.eventCardPast : styles.eventCard}
                  >
                    <div className={styles.eventHeader}>
                      <div className={styles.eventContent}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                          <h3 className={isPast ? styles.eventTitlePast : styles.eventTitle}>
                            {event.summary || '無題の予定'}
                          </h3>
                          {isPast && (
                            <span className={styles.pastLabel}>終了</span>
                          )}
                        </div>
                        
                        <div className={isPast ? styles.eventDetailsPast : styles.eventDetails}>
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
                      </div>
                    </div>
                  </div>
                );
              })}
              {events.length > 10 && (
                <p className={styles.eventsMore}>
                  他 {events.length - 10} 件の予定があります
                </p>
              )}
            </div>
          )}
        </div>

        {/* AIアドバイス部分 */}
        <div className={styles.card}>
          <div className={styles.header}>
            <div className={styles.headerLeft}>
              <Brain size={32} color="#7c3aed" />
              <div>
                <h2 className={styles.title}>AIアドバイス</h2>
                <p className={styles.subtitle}>空き時間の活用提案</p>
              </div>
            </div>
            
            {freeTimeSlots.length > 0 && (
              <button
                onClick={getAdviceFromGemini}
                disabled={loadingAdvice}
                className={`${styles.button} ${styles.buttonPurple} ${loadingAdvice ? styles.buttonDisabled : ''}`}
              >
                {loadingAdvice ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <Lightbulb size={16} />}
                <span>アドバイス取得</span>
              </button>
            )}
          </div>

          {freeTimeSlots.length === 0 && isSignedIn && !loading && (
            <div className={styles.emptyState}>
              <Clock className={styles.emptyStateIcon} size={64} />
              <h3 className={styles.emptyStateTitle}>空き時間がありません</h3>
              <p className={styles.emptyStateText}>
                今週は予定がぎっしりですね
              </p>
            </div>
          )}

          {freeTimeSlots.length > 0 && !geminiAdvice && (
            <div className={styles.emptyState}>
              <Lightbulb className={styles.emptyStateIcon} size={64} />
              <h3 className={styles.emptyStateTitle}>空き時間を発見</h3>
              <p className={styles.emptyStateText}>
                {freeTimeSlots.length}個の空き時間があります
              </p>
              <div className={styles.freeTimeList}>
                {freeTimeSlots.map((slot, index) => (
                  <div key={index} className={styles.freeTimeItem}>
                    <span className={styles.freeTimeDate}>
                      {slot.start.toLocaleDateString('ja-JP', { month: 'short', day: 'numeric', weekday: 'short' })}
                    </span>
                    {' '}
                    <span>
                      {slot.start.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })} - 
                      {slot.end.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    {' '}
                    <span className={styles.freeTimeDuration}>({slot.duration}分)</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {loadingAdvice && (
            <div className={styles.emptyState}>
              <Loader2 size={32} color="#7c3aed" style={{ animation: 'spin 1s linear infinite' }} />
              <p className={styles.emptyStateText}>AIがアドバイスを考えています...</p>
            </div>
          )}

          {geminiAdvice && (
            <div className={styles.adviceContainer}>
              <div className={styles.advicePanel}>
                <h3 className={styles.advicePanelTitle}>総合アドバイス</h3>
                <p className={styles.advicePanelText}>{geminiAdvice.summary}</p>
              </div>
              
              <div className={styles.adviceSection}>
                <h3 className={styles.adviceSectionTitle}>時間別提案</h3>
                {geminiAdvice.freeTimeSlots.map((slot, slotIndex) => {
                  const correspondingSlot = freeTimeSlots[slotIndex];
                  return (
                    <div key={slotIndex} className={styles.timeSlot}>
                      <div className={styles.timeSlotHeader}>
                        <Clock size={16} color="#6b7280" />
                        <span className={styles.timeSlotTitle}>{slot.timeSlot}</span>
                        <span className={styles.timeSlotDuration}>({slot.duration})</span>
                      </div>
                      
                      <div className={styles.suggestions}>
                        {slot.suggestions.map((suggestion, suggestionIndex) => {
                          const categoryInfo = SUGGESTION_CATEGORIES.find(c => c.id === suggestion.category);
                          const IconComponent = categoryInfo?.icon || Coffee;
                          const suggestionId = `${suggestion.title}-${slotIndex}-${suggestionIndex}`;
                          const isAdding = addingToCalendar === suggestionId;
                          
                          return (
                            <div key={suggestionIndex} className={styles.suggestion}>
                              <div className={styles.suggestionHeader}>
                                <div className={styles.suggestionTitle}>
                                  <IconComponent size={16} color="#6b7280" />
                                  <span className={styles.suggestionName}>{suggestion.title}</span>
                                  <span className={styles.suggestionTime}>
                                    {suggestion.estimatedTime}
                                  </span>
                                </div>
                                
                                <div className={styles.suggestionActions}>
                                  {correspondingSlot && (
                                    <button
                                      onClick={() => addSuggestionToCalendar(suggestion, correspondingSlot)}
                                      disabled={isAdding}
                                      className={`${styles.button} ${styles.buttonBlue} ${isAdding ? styles.buttonDisabled : ''}`}
                                      title="カレンダーに追加"
                                    >
                                      {isAdding ? (
                                        <Loader2 size={12} style={{ animation: 'spin 1s linear infinite' }} />
                                      ) : (
                                        <Plus size={12} />
                                      )}
                                      <span>追加</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                              
                              <p className={styles.suggestionDescription}>{suggestion.description}</p>
                              
                              {categoryInfo && (
                                <div className={styles.suggestionCategory}>
                                  <span className={styles.categoryLabel}>カテゴリー:</span>
                                  <span className={`${styles.categoryTag} ${getCategoryStyle(suggestion.category)}`}>
                                    {categoryInfo.name}
                                  </span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* 学習状況の表示 */}
              {Object.keys(userPreferences.categories).length > 0 && (
                <div className={styles.learningPanel}>
                  <h3 className={styles.learningTitle}>🧠 学習済みの好み</h3>
                  <div className={styles.learningText}>
                    <p>あなたのフィードバックから学習した好みを反映しています：</p>
                    <div className={styles.learningTags}>
                      {Object.entries(userPreferences.categories)
                        .filter(([, data]) => data.score > 0.1)
                        .sort(([, a], [, b]) => b.score - a.score)
                        .slice(0, 3)
                        .map(([category, data]) => {
                          const categoryInfo = SUGGESTION_CATEGORIES.find(c => c.id === category);
                          return (
                            <span key={category} className={styles.learningTag}>
                              {categoryInfo?.name || category} ({(data.score * 100).toFixed(0)}%)
                            </span>
                          );
                        })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {!isSignedIn && (
            <div className={styles.emptyState}>
              <Brain className={styles.emptyStateIcon} size={64} />
              <h3 className={styles.emptyStateTitle}>AIアドバイス</h3>
              <p className={styles.emptyStateText}>
                カレンダーにログインしてAIアドバイスを取得
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default GoogleCalendar;