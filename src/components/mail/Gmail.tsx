'use client';

import React, { useState, useEffect } from 'react';
import { Mail, RefreshCw, User, Calendar, AlertCircle, CheckSquare, Clock, AlertTriangle, Search, X } from 'lucide-react';
import styles from './Gmail.module.css';
import type { EmailData, TaskData, TaskPriority } from '../types/email';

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

  // タスクの緊急度を判定
  const getTaskPriority = (subject: string, snippet: string): TaskPriority => {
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

  // メールからタスクを抽出
  const extractTasks = (emails: EmailData[]): TaskData[] => {
    const extractedTasks = emails.filter(email => {
      const searchText = (email.subject + ' ' + email.snippet).toLowerCase();
      return taskKeywords.some(keyword => searchText.includes(keyword));
    }).map(email => {
      const priority = getTaskPriority(email.subject, email.snippet);
      return {
        ...email,
        priority,
        extractedAt: new Date().toISOString()
      };
    });

    // 緊急度順にソート
    extractedTasks.sort((a, b) => {
      const priorityOrder = { 'high': 3, 'medium': 2, 'low': 1 };
      return priorityOrder[b.priority.level] - priorityOrder[a.priority.level];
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

  // Gmail API設定
  const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const SCOPES = 'https://www.googleapis.com/auth/gmail.readonly';

  const initializeGIS = (): void => {
    try {
      if (window.google && window.google.accounts) {
        window.tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: CLIENT_ID,
          scope: SCOPES,
          callback: (response: any) => {
            if (response.access_token) {
              setAccessToken(response.access_token);
              setIsAuthenticated(true);
              setError('');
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
      
      // タスクを抽出
      const extractedTasks = extractTasks(resolvedEmails);
      setTasks(extractedTasks);
      
      setError(`✅ ${resolvedEmails.length}件のメールを取得しました！ (タスク: ${extractedTasks.length}件)`);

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
          <button onClick={fetchEmails} disabled={loading} className={styles.fetchButton}>
            <RefreshCw className={`${styles.fetchIcon} ${loading ? styles.spinning : ''}`} size={20} />
            {loading ? 'メール取得中...' : 'メールを取得'}
          </button>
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
          <h3 className={styles.filterTitle}>フィルター</h3>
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

            {/* 統計情報 */}
            <div className={styles.stats}>
              <span>全体: {tasks.length}件</span>
              <span>完了: {completedTasks.size}件</span>
              <span>未完了: {tasks.length - completedTasks.size}件</span>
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