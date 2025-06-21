'use client';

import React, { useState, useEffect } from 'react';
import { Mail, RefreshCw, User, Calendar, AlertCircle, CheckSquare, Clock, AlertTriangle, Search, X, Brain, Zap, CalendarPlus, CalendarCheck, CalendarX } from 'lucide-react';
import styles from './Gmail.module.css';
import type { EmailData, TaskData, TaskPriority, DeadlineInfo } from '../../types/email';
import { GeminiService } from '../../services/geminiService';
import { CalendarService } from '../../services/calendarService';

const Gmail: React.FC = () => {
  const [emails, setEmails] = useState<EmailData[]>([]);
  const [tasks, setTasks] = useState<TaskData[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [accessToken, setAccessToken] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'emails' | 'tasks'>('emails');
  
  // 検索機能用のstate
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filteredEmails, setFilteredEmails] = useState<EmailData[]>([]);
  const [filteredTasks, setFilteredTasks] = useState<TaskData[]>([]);
  
  // タスク管理用のstate
  const [completedTasks, setCompletedTasks] = useState<Set<string>>(new Set());
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [showCompleted, setShowCompleted] = useState<boolean>(true);
  
  // Gemini API用のstate
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [geminiEnabled, setGeminiEnabled] = useState<boolean>(!!process.env.NEXT_PUBLIC_GEMINI_API_KEY);
  
  // Calendar API用のstate
  const [isScheduling, setIsScheduling] = useState<boolean>(false);
  const [calendarEnabled, setCalendarEnabled] = useState<boolean>(false);
  const [scheduledTasks, setScheduledTasks] = useState<Set<string>>(new Set());

  // タスク抽出のキーワードパターン
  const taskKeywords: string[] = [
    // 直接的な依頼
    '対応してください', '対応をお願い', '確認してください', '確認をお願い', 'お願いします',
    '検討してください', '検討をお願い', '回答してください', '回答をお願い',
    '作成してください', '作成をお願い', '修正してください', '修正をお願い',
    '送付してください', '送付をお願い', '提出してください', '提出をお願い',
    
    // 期限を含む表現
    'までに', '期限', 'deadline', 'due', '〜日まで', '〜時まで',
    '今日中', '明日まで', '今週中', '来週まで', '月末まで',
    
    // 質問形式
    'いかがでしょうか', 'どうでしょうか', 'はいかがですか',
    '教えてください', '知らせてください', '連絡してください',
    
    // 緊急性
    '緊急', '急ぎ', '至急', 'urgent', 'asap', '早急',
    
    // 確認・承認
    '承認', '確認', 'approve', 'review', 'check',
    
    // アクション系
     'action', 'todo', 'task', 'タスク', '課題', '宿題'
  ];

  // タスクの緊急度を判定（Geminiの結果も考慮）
  const getTaskPriority = (subject: string, snippet: string, geminiAnalysis?: any, deadline?: DeadlineInfo): TaskPriority => {
    // Geminiの分析結果があればそれを優先
    if (geminiAnalysis?.urgencyLevel) {
      const geminiLevel = geminiAnalysis.urgencyLevel.toLowerCase();
      if (geminiLevel === 'high') {
        return { level: 'high', label: '緊急', color: styles.priorityHigh };
      } else if (geminiLevel === 'medium') {
        return { level: 'medium', label: '中', color: styles.priorityMedium };
      } else if (geminiLevel === 'low') {
        return { level: 'low', label: '通常', color: styles.priorityLow };
      }
    }

    // 期限による緊急度判定
    if (deadline?.hasDeadline && deadline.daysRemaining !== undefined) {
      if (deadline.isOverdue || deadline.daysRemaining <= 1) {
        return { level: 'high', label: '緊急', color: styles.priorityHigh };
      } else if (deadline.daysRemaining <= 3) {
        return { level: 'medium', label: '中', color: styles.priorityMedium };
      }
    }

    // 従来のキーワードベース判定
    const text = (subject + ' ' + snippet).toLowerCase();
    const urgentKeywords = ['緊急', '急ぎ', '至急', 'urgent', 'asap', '早急', '今日中'];
    const mediumKeywords = ['明日まで', '今週中', '期限', 'deadline', 'due'];
    
    if (urgentKeywords.some(keyword => text.includes(keyword))) {
      return { level: 'high', label: '緊急', color: styles.priorityHigh };
    } else if (mediumKeywords.some(keyword => text.includes(keyword))) {
      return { level: 'medium', label: '中', color: styles.priorityMedium };
    }
    return { level: 'low', label: '通常', color: styles.priorityLow };
  };

  // メールからタスクを抽出（Gemini分析済みのメールから）
  const extractTasks = (emails: EmailData[]): TaskData[] => {
    const extractedTasks = emails.filter(email => {
      const searchText = (email.subject + ' ' + email.snippet).toLowerCase();
      const hasTaskKeywords = taskKeywords.some(keyword => searchText.includes(keyword));
      
      // Geminiが期限を検出した場合もタスクとして扱う
      const hasGeminiDeadline = email.deadline?.hasDeadline;
      
      return hasTaskKeywords || hasGeminiDeadline;
    }).map(email => {
      const priority = getTaskPriority(email.subject, email.snippet, email.geminiAnalysis, email.deadline);
      return {
        ...email,
        priority,
        extractedAt: new Date().toISOString()
      } as TaskData;
    });

    // 緊急度と期限の近さでソート
    extractedTasks.sort((a, b) => {
      const priorityOrder = { 'high': 3, 'medium': 2, 'low': 1 };
      const aPriority = priorityOrder[a.priority.level];
      const bPriority = priorityOrder[b.priority.level];
      
      if (aPriority !== bPriority) {
        return bPriority - aPriority;
      }
      
      // 同じ優先度の場合は期限が近い順
      if (a.deadline?.daysRemaining !== undefined && b.deadline?.daysRemaining !== undefined) {
        return a.deadline.daysRemaining - b.deadline.daysRemaining;
      }
      
      return 0;
    });

    return extractedTasks;
  };

  // 検索フィルタリング関数
  const filterItems = (items: EmailData[], query: string): EmailData[] => {
    if (!query.trim()) return items;
    
    const searchTerms = query.toLowerCase().split(' ').filter(term => term.length > 0);
    
    return items.filter(item => {
      const searchableText = `${item.subject} ${item.from} ${item.snippet}`.toLowerCase();
      return searchTerms.every(term => searchableText.includes(term));
    });
  };

  // タスクフィルタリング関数（検索 + 緊急度 + 完了状態）
  const filterTasks = (
    tasks: TaskData[], 
    query: string, 
    priorityFilter: string, 
    showCompleted: boolean, 
    completedTasks: Set<string>
  ): TaskData[] => {
    let filtered = tasks;
    
    // 検索フィルター
    if (query.trim()) {
      const searchTerms = query.toLowerCase().split(' ').filter(term => term.length > 0);
      filtered = filtered.filter(task => {
        const searchableText = `${task.subject} ${task.from} ${task.snippet}`.toLowerCase();
        return searchTerms.every(term => searchableText.includes(term));
      });
    }
    
    // 緊急度フィルター
    if (priorityFilter !== 'all') {
      filtered = filtered.filter(task => task.priority.level === priorityFilter);
    }
    
    // 完了状態フィルター
    if (!showCompleted) {
      filtered = filtered.filter(task => !completedTasks.has(task.id));
    }
    
    return filtered;
  };

  // タスク完了状態の切り替え
  const toggleTaskCompletion = (taskId: string): void => {
    const newCompletedTasks = new Set(completedTasks);
    if (newCompletedTasks.has(taskId)) {
      newCompletedTasks.delete(taskId);
    } else {
      newCompletedTasks.add(taskId);
    }
    setCompletedTasks(newCompletedTasks);
  };

  // 検索処理
  useEffect(() => {
    setFilteredEmails(filterItems(emails, searchQuery));
    setFilteredTasks(filterTasks(tasks, searchQuery, priorityFilter, showCompleted, completedTasks));
  }, [emails, tasks, searchQuery, priorityFilter, showCompleted, completedTasks]);

  // 検索ハイライト関数
  const highlightText = (text: string, query: string): string => {
    if (!query.trim()) return text;
    
    const searchTerms = query.toLowerCase().split(' ').filter(term => term.length > 0);
    let highlightedText = text;
    
    searchTerms.forEach(term => {
      const regex = new RegExp(`(${term})`, 'gi');
      highlightedText = highlightedText.replace(regex, `<mark class="${styles.highlight}">$1</mark>`);
    });
    
    return highlightedText;
  };

  // 検索クリア
  const clearSearch = (): void => {
    setSearchQuery('');
  };

  // Calendar APIアクセス確認
  const checkCalendarAccess = async (token: string): Promise<void> => {
    try {
      const calendarService = new CalendarService(token);
      const hasAccess = await calendarService.checkCalendarAccess();
      setCalendarEnabled(hasAccess);
      if (hasAccess) {
        console.log('Google Calendar APIアクセス確認完了');
      }
    } catch (error) {
      console.error('Calendar APIアクセスチェックエラー:', error);
      setCalendarEnabled(false);
    }
  };

  // 単一タスクをカレンダーに登録
  const scheduleTask = async (task: TaskData): Promise<void> => {
    if (!accessToken || !calendarEnabled) {
      setError('Calendarアクセスが有効になっていません');
      return;
    }

    if (task.isScheduled) {
      setError('このタスクは既にスケジュール済みです');
      return;
    }

    try {
      const calendarService = new CalendarService(accessToken);
      const { eventId, event } = await calendarService.scheduleTask(task);
      
      // タスク一覧を更新
      setTasks(prevTasks => 
        prevTasks.map(t => 
          t.id === task.id 
            ? { ...t, calendarEventId: eventId, calendarEvent: event, isScheduled: true }
            : t
        )
      );
      
      setScheduledTasks(prev => new Set([...prev, task.id]));
      setError(`✅ タスク「${task.subject}」をカレンダーに登録しました`);
    } catch (error) {
      console.error('タスクスケジューリングエラー:', error);
      setError(`カレンダー登録に失敗しました: ${(error as Error).message}`);
    }
  };

  // 複数タスクを一括スケジュール
  const scheduleAllTasks = async (): Promise<void> => {
    if (!accessToken || !calendarEnabled) {
      setError('Calendarアクセスが有効になっていません');
      return;
    }

    const schedulableTasks = tasks.filter(task => 
      task.deadline?.hasDeadline && 
      !task.isScheduled && 
      task.deadline.extractedDate
    );

    if (schedulableTasks.length === 0) {
      setError('スケジュール可能なタスクがありません');
      return;
    }

    setIsScheduling(true);
    try {
      const calendarService = new CalendarService(accessToken);
      const updatedTasks = await calendarService.batchScheduleTasks(tasks);
      
      setTasks(updatedTasks);
      
      const newScheduledTasks = updatedTasks.filter(task => task.isScheduled).map(task => task.id);
      setScheduledTasks(new Set(newScheduledTasks));
      
      const successCount = updatedTasks.filter(task => task.isScheduled).length;
      setError(`✅ ${successCount}件のタスクをカレンダーに登録しました`);
    } catch (error) {
      console.error('一括スケジューリングエラー:', error);
      setError(`一括スケジュール登録に失敗しました: ${(error as Error).message}`);
    } finally {
      setIsScheduling(false);
    }
  };

  // Gmail API設定
  const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const SCOPES = 'https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/calendar';
  
  // Gemini Service初期化
  const geminiService = new GeminiService();

  // 環境変数のチェック
  if (!CLIENT_ID) {
    console.error('NEXT_PUBLIC_GOOGLE_CLIENT_ID が設定されていません');
  }

  const initializeGIS = (): void => {
    try {
      if (!CLIENT_ID) {
        setError('Google Client IDが設定されていません。環境変数NEXT_PUBLIC_GOOGLE_CLIENT_IDを確認してください。');
        return;
      }

      if (window.google && window.google.accounts) {
        window.tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: CLIENT_ID,
          scope: SCOPES,
          callback: (response: any) => {
            if (response.access_token) {
              setAccessToken(response.access_token);
              setIsAuthenticated(true);
              setError('');
              
              // Calendar APIアクセス確認
              checkCalendarAccess(response.access_token);
            } else {
              setError('認証に失敗しました');
            }
          },
          error_callback: (error: any) => {
            setError('認証エラー: ' + error.message);
          }
        });
      } else {
        setError('Google Identity Services が読み込まれていません');
      }
    } catch (err) {
      setError('Google Identity Services の初期化に失敗しました');
    }
  };

  const handleSignIn = (): void => {
    try {
      if (window.tokenClient) {
        window.tokenClient.requestAccessToken({ prompt: 'consent' });
      } else {
        setError('認証クライアントが初期化されていません');
      }
    } catch (err) {
      setError('サインインに失敗しました');
    }
  };

  const handleSignOut = (): void => {
    try {
      if (accessToken) {
        window.google.accounts.oauth2.revoke(accessToken, () => {
          setAccessToken('');
          setIsAuthenticated(false);
          setEmails([]);
          setTasks([]);
          setError('');
          setSearchQuery('');
          setCompletedTasks(new Set());
          setPriorityFilter('all');
          setShowCompleted(true);
          setCalendarEnabled(false);
          setScheduledTasks(new Set());
        });
      } else {
        setAccessToken('');
        setIsAuthenticated(false);
        setEmails([]);
        setTasks([]);
        setError('');
        setSearchQuery('');
        setCompletedTasks(new Set());
        setPriorityFilter('all');
        setShowCompleted(true);
        setCalendarEnabled(false);
        setScheduledTasks(new Set());
      }
    } catch (err) {
      setError('サインアウトに失敗しました');
    }
  };

  const fetchEmails = async (): Promise<void> => {
    if (!isAuthenticated || !accessToken) {
      setError('先に認証を行ってください');
      return;
    }
    setLoading(true);
    setError('');
    
    try {
      const listResponse = await fetch('https://www.googleapis.com/gmail/v1/users/me/messages?maxResults=10&q=in:inbox', {
        headers: { 'Authorization': `Bearer ${accessToken}` }
      });
      
      if (!listResponse.ok) {
        const errorText = await listResponse.text();
        throw new Error(`メッセージリストの取得に失敗 (${listResponse.status}): ${errorText}`);
      }
      
      const listData = await listResponse.json();
      const messages = listData.messages || [];

      if (messages.length === 0) {
        setEmails([]);
        setError('メールボックスにメッセージがありません');
        setLoading(false);
        return;
      }

      const emailPromises = messages.map(async (message: any) => {
        try {
          const detailResponse = await fetch(`https://www.googleapis.com/gmail/v1/users/me/messages/${message.id}?format=full`, {
            headers: { 'Authorization': `Bearer ${accessToken}` }
          });
          if (!detailResponse.ok) return null;
          
          const detail = await detailResponse.json();
          
          // ヘッダー情報を抽出する関数
          const getHeaderValue = (headers: any[], name: string): string | null => {
            const header = headers.find(h => 
              h.name && h.name.toLowerCase() === name.toLowerCase()
            );
            return header ? header.value : null;
          };
          
          const headers = detail.payload.headers || [];
          
          // 各ヘッダー情報を取得
          let subject = getHeaderValue(headers, 'Subject') || '件名なし';
          let from = getHeaderValue(headers, 'From') || '送信者不明';
          let date = getHeaderValue(headers, 'Date') || '';
          
          // Fromヘッダーから表示名を抽出
          if (from && from.includes('<')) {
            const nameMatch = from.match(/^(.*?)\s*<.*>$/);
            if (nameMatch) {
              from = nameMatch[1].replace(/['"]/g, '').trim() || from;
            }
          }
          
          // 日付をパース
          let formattedDate = '日時不明';
          if (date) {
            try {
              const parsedDate = new Date(date);
              if (!isNaN(parsedDate.getTime())) {
                formattedDate = parsedDate.toLocaleString('ja-JP', {
                  year: 'numeric',
                  month: '2-digit',
                  day: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit'
                });
              }
            } catch (dateErr) {
              console.error('日付パースエラー:', dateErr);
            }
          }

          return {
            id: detail.id,
            subject: subject,
            from: from,
            date: formattedDate,
            snippet: detail.snippet || '内容のプレビューがありません',
            rawHeaders: headers
          };
        } catch (err) {
          console.error(`メッセージ詳細取得エラー (id: ${message.id}):`, err);
          return null;
        }
      });
      
      const resolvedEmails = (await Promise.all(emailPromises)).filter(Boolean) as EmailData[];
      setEmails(resolvedEmails);
      
      // Gemini APIで分析（有効な場合のみ）
      let analyzedEmails = resolvedEmails;
      if (geminiEnabled) {
        setIsAnalyzing(true);
        try {
          analyzedEmails = await geminiService.batchAnalyzeEmails(resolvedEmails);
          setEmails(analyzedEmails);
          setError(`✅ ${resolvedEmails.length}件のメールを取得し、Gemini AIで分析しました！`);
        } catch (geminiError) {
          console.error('Gemini分析エラー:', geminiError);
          setError(`✅ ${resolvedEmails.length}件のメールを取得しました（Gemini分析はスキップされました）`);
        } finally {
          setIsAnalyzing(false);
        }
      } else {
        setError(`✅ ${resolvedEmails.length}件のメールを取得しました！`);
      }
      
      // タスクを抽出
      const extractedTasks = extractTasks(analyzedEmails);
      setTasks(extractedTasks);
      
      if (geminiEnabled) {
        const deadlineCount = extractedTasks.filter(task => task.deadline?.hasDeadline).length;
        setError(prev => prev + ` (タスク: ${extractedTasks.length}件, 期限付き: ${deadlineCount}件)`);
      } else {
        setError(prev => prev + ` (タスク: ${extractedTasks.length}件)`);
      }

    } catch (err) {
      setError('メールの取得に失敗しました: ' + (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initializeAPIs = async (): Promise<void> => {
      const waitForGIS = (): Promise<void> => new Promise((resolve, reject) => {
        let attempts = 0;
        const interval = setInterval(() => {
          if (window.google && window.google.accounts) {
            clearInterval(interval);
            resolve();
          } else if (++attempts > 50) {
            clearInterval(interval);
            reject(new Error('Google Identity Servicesの読み込みがタイムアウトしました。'));
          }
        }, 100);
      });

      try {
        await waitForGIS();
        initializeGIS();
      } catch (err) {
        setError('Google APIの初期化に失敗しました');
      }
    };
    initializeAPIs();
  }, []);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>
          <Mail className={styles.titleIcon} />
          Gmail取得システム
        </h1>
        <p className={styles.subtitle}>Gmail APIを使用してメールを取得・表示します</p>
      </div>

      <div className={styles.authSection}>
        <h2 className={styles.authTitle}>認証</h2>
        {!isAuthenticated ? (
          <button onClick={handleSignIn} className={styles.signInButton}>
            Googleでサインイン
          </button>
        ) : (
          <div className={styles.authSuccess}>
            <div className={styles.authStatus}>
              <User className={styles.authIcon} size={20} />
              認証済み
            </div>
            <button onClick={handleSignOut} className={styles.signOutButton}>
              サインアウト
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className={`${styles.errorMessage} ${error.includes('✅') ? styles.successMessage : ''}`}>
          <AlertCircle className={styles.errorIcon} size={20} />
          <p>{error}</p>
        </div>
      )}

      {isAuthenticated && (
        <div className={styles.fetchSection}>
          <div className={styles.fetchControls}>
            <button onClick={fetchEmails} disabled={loading || isAnalyzing} className={styles.fetchButton}>
              <RefreshCw className={`${styles.fetchIcon} ${(loading || isAnalyzing) ? styles.spinning : ''}`} size={20} />
              {isAnalyzing ? 'AI分析中...' : loading ? 'メール取得中...' : 'メールを取得'}
            </button>
            
            {geminiEnabled && (
              <div className={styles.geminiStatus}>
                <Brain className={styles.geminiIcon} size={16} />
                <span className={styles.geminiText}>Gemini AI分析有効</span>
              </div>
            )}
            
            {calendarEnabled && (
              <div className={styles.calendarStatus}>
                <Calendar className={styles.calendarIcon} size={16} />
                <span className={styles.calendarText}>Calendar連携有効</span>
              </div>
            )}
          </div>
          
          {isAnalyzing && (
            <div className={styles.analysisProgress}>
              <Zap className={styles.analysisIcon} size={16} />
              <span>Gemini AIがメールを分析中です...</span>
            </div>
          )}
        </div>
      )}

      {/* 検索ボックス */}
      {(emails.length > 0 || tasks.length > 0) && (
        <div className={styles.searchSection}>
          <div className={styles.searchInputWrapper}>
            <div className={styles.searchIcon}>
              <Search className={styles.searchIconSvg} />
            </div>
            <input
              type="text"
              placeholder="メールとタスクを検索... (件名、送信者、内容)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={styles.searchInput}
            />
            {searchQuery && (
              <button
                onClick={clearSearch}
                className={styles.clearButton}
              >
                <X className={styles.clearIcon} />
              </button>
            )}
          </div>
          {searchQuery && (
            <div className={styles.searchResults}>
              検索結果: メール {filteredEmails.length}件, タスク {filteredTasks.length}件
              {activeTab === 'tasks' && (priorityFilter !== 'all' || !showCompleted) && (
                <span className={styles.filterApplied}>
                  (フィルター適用中)
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* タスクフィルター */}
      {tasks.length > 0 && activeTab === 'tasks' && (
        <div className={styles.filterSection}>
          <h3 className={styles.filterTitle}>フィルター & アクション</h3>
          <div className={styles.filterControls}>
            {/* 緊急度フィルター */}
            <div className={styles.priorityFilter}>
              <span className={styles.filterLabel}>緊急度:</span>
              <div className={styles.priorityButtons}>
                <button
                  onClick={() => setPriorityFilter('all')}
                  className={`${styles.priorityButton} ${priorityFilter === 'all' ? styles.priorityButtonActive : ''}`}
                >
                  全て
                </button>
                <button
                  onClick={() => setPriorityFilter('high')}
                  className={`${styles.priorityButton} ${styles.priorityButtonHigh} ${priorityFilter === 'high' ? styles.priorityButtonHighActive : ''}`}
                >
                  緊急
                </button>
                <button
                  onClick={() => setPriorityFilter('medium')}
                  className={`${styles.priorityButton} ${styles.priorityButtonMedium} ${priorityFilter === 'medium' ? styles.priorityButtonMediumActive : ''}`}
                >
                  中
                </button>
                <button
                  onClick={() => setPriorityFilter('low')}
                  className={`${styles.priorityButton} ${styles.priorityButtonLow} ${priorityFilter === 'low' ? styles.priorityButtonLowActive : ''}`}
                >
                  通常
                </button>
              </div>
            </div>

            {/* 完了タスク表示切り替え */}
            <div className={styles.completedFilter}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={showCompleted}
                  onChange={(e) => setShowCompleted(e.target.checked)}
                  className={styles.checkbox}
                />
                <span className={styles.checkboxText}>完了済みタスクを表示</span>
              </label>
            </div>

            {/* カレンダー連携ボタン */}
            {calendarEnabled && (
              <div className={styles.calendarActions}>
                <button
                  onClick={scheduleAllTasks}
                  disabled={isScheduling || tasks.filter(t => t.deadline?.hasDeadline && !t.isScheduled).length === 0}
                  className={styles.scheduleAllButton}
                >
                  <CalendarPlus className={`${styles.scheduleIcon} ${isScheduling ? styles.spinning : ''}`} size={16} />
                  {isScheduling ? 'カレンダー登録中...' : '全タスクをカレンダーに登録'}
                </button>
              </div>
            )}

            {/* 統計情報 */}
            <div className={styles.stats}>
              <span>全体: {tasks.length}件</span>
              <span>完了: {completedTasks.size}件</span>
              <span>未完了: {tasks.length - completedTasks.size}件</span>
              {calendarEnabled && (
                <span>スケジュール済み: {scheduledTasks.size}件</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* タブ切り替え */}
      {(emails.length > 0 || tasks.length > 0) && (
        <div className={styles.tabSection}>
          <div className={styles.tabButtons}>
            <button
              onClick={() => setActiveTab('emails')}
              className={`${styles.tabButton} ${activeTab === 'emails' ? styles.tabButtonActive : ''}`}
            >
              <Mail className={styles.tabIcon} size={20} />
              全メール ({searchQuery ? filteredEmails.length : emails.length})
            </button>
            <button
              onClick={() => setActiveTab('tasks')}
              className={`${styles.tabButton} ${activeTab === 'tasks' ? styles.tabButtonActive : ''}`}
            >
              <CheckSquare className={styles.tabIcon} size={20} />
              タスク ({searchQuery ? filteredTasks.length : tasks.length})
            </button>
          </div>
        </div>
      )}

      <div className={styles.content}>
        {activeTab === 'emails' && (
          <>
            <h2 className={styles.contentTitle}>
              メール一覧 ({searchQuery ? filteredEmails.length : emails.length}件)
              {searchQuery && (
                <span className={styles.searchInfo}>
                  「{searchQuery}」の検索結果
                </span>
              )}
            </h2>
            {loading && <p className={styles.loadingMessage}>読み込み中...</p>}
            {filteredEmails.length === 0 && !loading && emails.length > 0 && searchQuery && (
              <div className={styles.noResults}>
                <Search className={styles.noResultsIcon} size={48} />
                <p>「{searchQuery}」に一致するメールが見つかりませんでした</p>
              </div>
            )}
            {filteredEmails.length === 0 && !loading && emails.length === 0 && !searchQuery && (
              <p className={styles.noEmails}>メールがありません</p>
            )}
            {filteredEmails.map((email) => (
              <div key={email.id} className={styles.emailCard}>
                <div className={styles.emailHeader}>
                  <h3 
                    className={styles.emailSubject}
                    dangerouslySetInnerHTML={{ __html: highlightText(email.subject, searchQuery) }}
                  />
                  <div className={styles.emailDate}>
                    <Calendar size={16} className={styles.emailDateIcon} />{email.date}
                  </div>
                </div>
                <div className={styles.emailFrom}>
                  <User size={16} className={styles.emailFromIcon} />
                  <span dangerouslySetInnerHTML={{ __html: highlightText(email.from, searchQuery) }} />
                </div>
                <p 
                  className={styles.emailSnippet}
                  dangerouslySetInnerHTML={{ __html: highlightText(email.snippet, searchQuery) }}
                />
                
                {/* Gemini分析結果表示 */}
                {email.geminiAnalysis && (
                  <div className={styles.geminiAnalysis}>
                    <div className={styles.geminiHeader}>
                      <Brain className={styles.geminiAnalysisIcon} size={16} />
                      <span className={styles.geminiLabel}>AI分析結果</span>
                    </div>
                    <div className={styles.geminiDescription}>
                      {email.geminiAnalysis.description}
                    </div>
                    {email.geminiAnalysis.suggestedAction && (
                      <div className={styles.geminiAction}>
                        推奨アクション: {email.geminiAnalysis.suggestedAction}
                      </div>
                    )}
                  </div>
                )}

                {/* 期限情報表示 */}
                {email.deadline?.hasDeadline && (
                  <div className={styles.deadlineInfo}>
                    <div className={styles.deadlineHeader}>
                      <Clock className={styles.deadlineIcon} size={16} />
                      <span className={styles.deadlineLabel}>期限情報</span>
                      {email.deadline.confidenceScore && (
                        <span className={styles.confidenceScore}>
                          信頼度: {Math.round(email.deadline.confidenceScore * 100)}%
                        </span>
                      )}
                    </div>
                    {email.deadline.originalText && (
                      <div className={styles.deadlineText}>
                        "{email.deadline.originalText}"
                      </div>
                    )}
                    <div className={styles.deadlineDate}>
                      <span className={styles.deadlineDateLabel}>期限:</span>
                      <span className={`${styles.deadlineDateValue} ${styles[email.deadline.urgencyStatus]}`}>
                        {new Date(email.deadline.extractedDate!).toLocaleString('ja-JP')}
                      </span>
                      {email.deadline.daysRemaining !== undefined && (
                        <span className={styles.daysRemaining}>
                          {email.deadline.isOverdue 
                            ? `${Math.abs(email.deadline.daysRemaining)}日経過`
                            : `残り${email.deadline.daysRemaining}日`}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </>
        )}

        {activeTab === 'tasks' && (
          <>
            <h2 className={styles.contentTitle}>
              <CheckSquare className={styles.contentTitleIcon} />
              対応が必要なタスク ({searchQuery ? filteredTasks.length : tasks.length}件)
              {searchQuery && (
                <span className={styles.searchInfo}>
                  「{searchQuery}」の検索結果
                </span>
              )}
            </h2>
            {loading && <p className={styles.loadingMessage}>読み込み中...</p>}
            {filteredTasks.length === 0 && !loading && tasks.length > 0 && searchQuery && (
              <div className={styles.noResults}>
                <Search className={styles.noResultsIcon} size={48} />
                <p>「{searchQuery}」に一致するタスクが見つかりませんでした</p>
              </div>
            )}
            {filteredTasks.length === 0 && !loading && tasks.length === 0 && emails.length > 0 && !searchQuery && (
              <div className={styles.noTasks}>
                <CheckSquare className={styles.noTasksIcon} size={48} />
                <p>対応が必要なタスクはありません！</p>
              </div>
            )}
            {filteredTasks.length === 0 && !loading && emails.length === 0 && (
              <p className={styles.noEmails}>まずメールを取得してください</p>
            )}
            {filteredTasks.map((task) => {
              const isCompleted = completedTasks.has(task.id);
              return (
                <div key={task.id} className={`${styles.taskCard} ${isCompleted ? styles.taskCardCompleted : ''}`}>
                  <div className={styles.taskHeader}>
                    <div className={styles.taskHeaderLeft}>
                      {/* 完了チェックボックス */}
                      <button
                        onClick={() => toggleTaskCompletion(task.id)}
                        className={`${styles.taskCheckbox} ${isCompleted ? styles.taskCheckboxCompleted : ''}`}
                      >
                        {isCompleted && (
                          <CheckSquare size={14} className={styles.taskCheckboxIcon} />
                        )}
                      </button>
                      
                      <div className={styles.taskInfo}>
                        <div className={styles.taskTitleRow}>
                          <span className={`${styles.taskPriority} ${task.priority.color}`}>
                            {task.priority.level === 'high' && <AlertTriangle size={12} className={styles.taskPriorityIcon} />}
                            {task.priority.level === 'medium' && <Clock size={12} className={styles.taskPriorityIcon} />}
                            {task.priority.level === 'low' && <CheckSquare size={12} className={styles.taskPriorityIcon} />}
                            {task.priority.label}
                          </span>
                          <h3 
                            className={`${styles.taskSubject} ${isCompleted ? styles.taskSubjectCompleted : ''}`}
                            dangerouslySetInnerHTML={{ __html: highlightText(task.subject, searchQuery) }}
                          />
                        </div>
                      </div>
                    </div>
                    <div className={styles.taskDate}>
                      <Calendar size={16} className={styles.taskDateIcon} />{task.date}
                    </div>
                  </div>
                  <div className={`${styles.taskFrom} ${isCompleted ? styles.taskFromCompleted : ''}`}>
                    <User size={16} className={styles.taskFromIcon} />
                    <span dangerouslySetInnerHTML={{ __html: highlightText(task.from, searchQuery) }} />
                  </div>
                  <p 
                    className={`${styles.taskSnippet} ${isCompleted ? styles.taskSnippetCompleted : ''}`}
                    dangerouslySetInnerHTML={{ __html: highlightText(task.snippet, searchQuery) }}
                  />

                  {/* Gemini分析結果表示 */}
                  {task.geminiAnalysis && (
                    <div className={styles.geminiAnalysis}>
                      <div className={styles.geminiHeader}>
                        <Brain className={styles.geminiAnalysisIcon} size={16} />
                        <span className={styles.geminiLabel}>AI分析結果</span>
                      </div>
                      <div className={styles.geminiDescription}>
                        {task.geminiAnalysis.description}
                      </div>
                      {task.geminiAnalysis.suggestedAction && (
                        <div className={styles.geminiAction}>
                          推奨アクション: {task.geminiAnalysis.suggestedAction}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 期限情報表示 */}
                  {task.deadline?.hasDeadline && (
                    <div className={styles.deadlineInfo}>
                      <div className={styles.deadlineHeader}>
                        <Clock className={styles.deadlineIcon} size={16} />
                        <span className={styles.deadlineLabel}>期限情報</span>
                        {task.deadline.confidenceScore && (
                          <span className={styles.confidenceScore}>
                            信頼度: {Math.round(task.deadline.confidenceScore * 100)}%
                          </span>
                        )}
                      </div>
                      {task.deadline.originalText && (
                        <div className={styles.deadlineText}>
                          "{task.deadline.originalText}"
                        </div>
                      )}
                      <div className={styles.deadlineDate}>
                        <span className={styles.deadlineDateLabel}>期限:</span>
                        <span className={`${styles.deadlineDateValue} ${styles[task.deadline.urgencyStatus]}`}>
                          {new Date(task.deadline.extractedDate!).toLocaleString('ja-JP')}
                        </span>
                        {task.deadline.daysRemaining !== undefined && (
                          <span className={styles.daysRemaining}>
                            {task.deadline.isOverdue 
                              ? `${Math.abs(task.deadline.daysRemaining)}日経過`
                              : `残り${task.deadline.daysRemaining}日`}
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* カレンダー登録セクション */}
                  {calendarEnabled && (
                    <div className={styles.calendarSection}>
                      {task.isScheduled ? (
                        <div className={styles.scheduledStatus}>
                          <CalendarCheck className={styles.scheduledIcon} size={16} />
                          <span className={styles.scheduledText}>カレンダーに登録済み</span>
                          {task.calendarEvent?.start?.dateTime && (
                            <span className={styles.scheduledDetails}>
                              {new Date(task.calendarEvent.start.dateTime).toLocaleString('ja-JP', {
                                month: '2-digit',
                                day: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </span>
                          )}
                        </div>
                      ) : (
                        <button
                          onClick={() => scheduleTask(task)}
                          disabled={isScheduling}
                          className={styles.scheduleButton}
                        >
                          <CalendarPlus className={styles.scheduleButtonIcon} size={16} />
                          カレンダーに登録
                        </button>
                      )}
                    </div>
                  )}

                  {isCompleted && (
                    <div className={styles.taskCompletedBadge}>
                      <span className={styles.taskCompletedBadgeText}>
                        <CheckSquare size={12} className={styles.taskCompletedBadgeIcon} />
                        完了済み
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
};

export default Gmail;