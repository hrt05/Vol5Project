'use client';

import { useSession, signOut } from 'next-auth/react';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Calendar, Mail, Users, MessageCircle, Settings, Clock, User, CheckCircle2, ArrowRight, LogOut, Lightbulb, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';
import Image from 'next/image';
import styles from './Dashboard.module.css';
import { TaskItem } from '@/types/task';

interface DashboardStats {
  unreadEmails: number;
  upcomingEvents: number;
  groupCount: number;
  recentMessages: number;
}


interface EmailPreview {
  id: string;
  subject: string;
  fromName: string;
  fromEmail: string;
  snippet: string;
  receivedAt: string;
  priority: 'high' | 'medium' | 'low';
}

interface EventPreview {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  location?: string;
}

interface QuickAction {
  icon: React.ReactNode;
  title: string;
  description: string;
  href: string;
  color: string;
}

export default function Dashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats>({
    unreadEmails: 0,
    upcomingEvents: 0,
    groupCount: 0,
    recentMessages: 0
  });
  const [completedTasksCount, setCompletedTasksCount] = useState(0);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [emails, setEmails] = useState<EmailPreview[]>([]);
  const [events, setEvents] = useState<EventPreview[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [needsAuth, setNeedsAuth] = useState({
    email: false,
    calendar: false
  });
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [sageAdvice, setSageAdvice] = useState<string>('');
  const [isLoadingAdvice, setIsLoadingAdvice] = useState(false);
  const [showAdvice, setShowAdvice] = useState(false);
  const hasTriedFetch = useRef(false);
  const [currentEventPage, setCurrentEventPage] = useState(0);
  const [lifeSupportAdvice, setLifeSupportAdvice] = useState<string>('');
  const [isLoadingLifeSupport, setIsLoadingLifeSupport] = useState(false);
  const [showLifeSupport, setShowLifeSupport] = useState(false);
  const hasTriedLifeSupportFetch = useRef(false);

  useEffect(() => {
    if (status === 'authenticated' && session) {
      fetchDashboardStats();
      loadCompletedTasksCount();
    }
  }, [session, status]);

  // 完了したタスク数をlocalStorageから読み込み
  const loadCompletedTasksCount = () => {
    try {
      const saved = localStorage.getItem('completedTasksCount');
      if (saved) {
        setCompletedTasksCount(parseInt(saved, 10) || 0);
      }
    } catch (error) {
      console.error('Error loading completed tasks count:', error);
    }
  };

  // 完了したタスク数をlocalStorageに保存
  const saveCompletedTasksCount = (count: number) => {
    try {
      localStorage.setItem('completedTasksCount', count.toString());
      setCompletedTasksCount(count);
    } catch (error) {
      console.error('Error saving completed tasks count:', error);
    }
  };

  // タスクの完了状態を切り替え
  const toggleTaskCompletion = (taskId: string) => {
    setTasks(prevTasks => {
      const updatedTasks = prevTasks.map(task => {
        if (task.id === taskId) {
          const newCompleted = !task.completed;
          // 完了状態が変わった場合、カウントを更新
          if (newCompleted && !task.completed) {
            saveCompletedTasksCount(completedTasksCount + 1);
          } else if (!newCompleted && task.completed) {
            saveCompletedTasksCount(Math.max(0, completedTasksCount - 1));
          }
          return { ...task, completed: newCompleted };
        }
        return task;
      });
      
      // 更新されたタスクリストもlocalStorageに保存
      try {
        localStorage.setItem('userTasks', JSON.stringify(updatedTasks));
      } catch (error) {
        console.error('Error saving tasks:', error);
      }
      
      return updatedTasks;
    });
  };

  const fetchDashboardStats = async () => {
    try {
      // 並列でAPIを呼び出し（新しいエンドポイントを使用）
      const [emailResponse, calendarResponse, groupResponse] = await Promise.all([
        fetch('/api/dashboard/emails', { credentials: 'include' }).catch(e => ({ ok: false, error: e })),
        fetch('/api/dashboard/calendar', { credentials: 'include' }).catch(e => ({ ok: false, error: e })),
        fetch('/api/groups', { credentials: 'include' }).catch(e => ({ ok: false, error: e }))
      ]);

      const emailData = (emailResponse.ok && 'json' in emailResponse) 
        ? await emailResponse.json() 
        : { emails: [], count: 0 };
      const calendarData = (calendarResponse.ok && 'json' in calendarResponse)
        ? await calendarResponse.json() 
        : { events: [], todayEvents: [], count: 0, todayCount: 0 };
      const groupData = (groupResponse.ok && 'json' in groupResponse)
        ? await groupResponse.json() 
        : { groups: [], length: 0 };

      // 認証状態を確認
      setNeedsAuth({
        email: emailData.needsAuth || false,
        calendar: calendarData.needsAuth || false
      });

      // 統計データを設定
      setStats({
        unreadEmails: emailData.count || 0,
        upcomingEvents: calendarData.monthCount || 0,
        groupCount: groupData.groups?.length || 0,
        recentMessages: 0 // チャット統計は今後実装
      });

      // メールプレビューデータを設定
      if (emailData.emails && emailData.emails.length > 0) {
        const emailPreviews: EmailPreview[] = emailData.emails.slice(0, 5).map((email: { id: string; subject?: string; fromName?: string; fromEmail: string; snippet?: string; receivedAt: string; priority?: 'high' | 'medium' | 'low' }) => ({
          id: email.id,
          subject: email.subject || 'No Subject',
          fromName: email.fromName || 'Unknown',
          fromEmail: email.fromEmail,
          snippet: email.snippet || '',
          receivedAt: email.receivedAt,
          priority: email.priority || 'low'
        }));
        setEmails(emailPreviews);
      } else {
        setEmails([]);
      }

      // イベントプレビューデータを設定（今月の今日以降のイベントを使用）
      if (calendarData.events && calendarData.events.length > 0) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        const futureEvents = calendarData.events.filter((event: { endTime: string }) => {
          const eventEndTime = new Date(event.endTime);
          return eventEndTime >= today;
        });
        
        const eventPreviews: EventPreview[] = futureEvents.slice(0, 8).map((event: { id: string; title: string; startTime: string; endTime: string; location?: string }) => ({
          id: event.id,
          title: event.title,
          startTime: event.startTime,
          endTime: event.endTime,
          location: event.location
        }));
        setEvents(eventPreviews);
      } else {
        setEvents([]);
      }

      // タスクデータを生成（メールとカレンダーから）
      const generatedTasks: TaskItem[] = [];
      
      // 高優先度メールから重要なタスクを生成
      if (emailData.emails) {
        emailData.emails.forEach((email: { id: string; subject?: string; priority?: 'high' | 'medium' | 'low' }) => {
          if (email.priority === 'high') {
            generatedTasks.push({
              id: `email-${email.id}`,
              title: `${email.subject}への対応`,
              priority: 'high',
              deadline: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
              completed: false,
              source: 'email'
            });
          } else if (email.priority === 'medium') {
            generatedTasks.push({
              id: `email-${email.id}`,
              title: `${email.subject}の確認`,
              priority: 'medium',
              deadline: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
              completed: false,
              source: 'email'
            });
          }
        });
      }

      // 今日のイベントをタスクとして追加
      if (calendarData.todayEvents) {
        calendarData.todayEvents.forEach((event: { id: string; title: string; startTime: string }) => {
          generatedTasks.push({
            id: `event-${event.id}`,
            title: event.title,
            priority: 'medium',
            deadline: event.startTime,
            completed: false,
            source: 'calendar'
          });
        });
      }

      // 既存の保存済みタスクと新しいタスクをマージ
      try {
        const savedTasks = localStorage.getItem('userTasks');
        if (savedTasks) {
          const parsed = JSON.parse(savedTasks) as TaskItem[];
          // 既存のタスクIDをセットに変換
          const existingIds = new Set(parsed.map(t => t.id));
          // 新しいタスクのうち、既存にないものだけを追加
          const newTasks = generatedTasks.filter(t => !existingIds.has(t.id));
          const mergedTasks = [...parsed, ...newTasks];
          setTasks(mergedTasks);
          // マージされたタスクを保存
          localStorage.setItem('userTasks', JSON.stringify(mergedTasks));
        } else {
          setTasks(generatedTasks);
          localStorage.setItem('userTasks', JSON.stringify(generatedTasks));
        }
      } catch (error) {
        console.error('Error merging tasks:', error);
        setTasks(generatedTasks);
      }
    } catch (error) {
      console.error('Dashboard stats fetch error:', error);
      // エラー時はデフォルト値を設定
      setStats({
        unreadEmails: 0,
        upcomingEvents: 0,
        groupCount: 0,
        recentMessages: 0
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await signOut({ redirect: true, callbackUrl: '/' });
    } catch (error) {
      console.error('Logout error:', error);
      setIsLoggingOut(false);
    }
  };

  const handleModalClose = () => {
    setShowLogoutModal(false);
  };

  const fetchSageAdvice = useCallback(async () => {
    console.log('[Dashboard] fetchSageAdvice called with tasks:', tasks.length);
    
    // セッション状態をチェック
    if (!session?.user?.email) {
      console.log('[Dashboard] No valid session, skipping sage advice fetch');
      setSageAdvice('ログインが必要です。認証を確認してください。');
      setShowAdvice(true);
      return;
    }
    
    if (tasks.length === 0) {
      console.log('[Dashboard] No tasks available, skipping advice fetch');
      return;
    }
    
    setIsLoadingAdvice(true);
    try {
      console.log('[Dashboard] Making request to sage advice API with tasks:', tasks);
      const response = await fetch('/api/dashboard/sage-advice', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ tasks }),
      });
      console.log('[Dashboard] Response received:', response.status, response.statusText);
      console.log('[Dashboard] Response headers:', Object.fromEntries(response.headers.entries()));

      if (response.ok) {
        const data = await response.json();
        setSageAdvice(data.advice);
        setShowAdvice(true);
      } else {
        const responseText = await response.text();
        console.error('Failed to fetch sage advice:', {
          status: response.status,
          statusText: response.statusText,
          responseText: responseText,
          headers: Object.fromEntries(response.headers.entries())
        });
        
        let errorData: { message?: string } = {};
        try {
          errorData = JSON.parse(responseText);
        } catch (e) {
          console.error('Failed to parse error response as JSON:', e);
        }
        
        // クォータ制限やその他のエラーの場合、適切なメッセージを設定
        if (response.status === 429) {
          setSageAdvice(errorData.message || '現在、AIアドバイス機能は一時的に利用できません。しばらく経ってから再度お試しください。');
        } else {
          setSageAdvice('アドバイスの生成中にエラーが発生しました。後でもう一度お試しください。');
        }
        setShowAdvice(true); // エラー時も再実行を防ぐ
      }
    } catch (error) {
      console.error('Error fetching sage advice:', error);
      setSageAdvice('ネットワークエラーが発生しました。インターネット接続を確認してください。');
      setShowAdvice(true); // エラー時も再実行を防ぐ
    } finally {
      setIsLoadingAdvice(false);
    }
  }, [tasks, session]);

  const fetchLifeSupportAdvice = useCallback(async () => {
    console.log('[Dashboard] fetchLifeSupportAdvice called with events:', events.length);
    
    // セッション状態をチェック
    if (!session?.user?.email) {
      console.log('[Dashboard] No valid session, skipping life support advice fetch');
      setLifeSupportAdvice('ログインが必要です。認証を確認してください。');
      setShowLifeSupport(true);
      return;
    }
    
    if (events.length === 0) {
      console.log('[Dashboard] No events available, skipping life support advice fetch');
      return;
    }
    
    setIsLoadingLifeSupport(true);
    try {
      console.log('[Dashboard] Making request to life support advice API with events:', events);
      const response = await fetch('/api/dashboard/life-support', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ events, tasks }),
      });
      console.log('[Dashboard] Life support response received:', response.status, response.statusText);

      if (response.ok) {
        const data = await response.json();
        setLifeSupportAdvice(data.advice);
        setShowLifeSupport(true);
      } else {
        const responseText = await response.text();
        console.error('Failed to fetch life support advice:', {
          status: response.status,
          statusText: response.statusText,
          responseText: responseText,
          headers: Object.fromEntries(response.headers.entries())
        });
        
        let errorData: { message?: string } = {};
        try {
          errorData = JSON.parse(responseText);
        } catch (e) {
          console.error('Failed to parse error response as JSON:', e);
        }
        
        if (response.status === 429) {
          setLifeSupportAdvice(errorData.message || '現在、生活サポート提案機能は一時的に利用できません。しばらく経ってから再度お試しください。');
        } else {
          setLifeSupportAdvice('生活サポート提案の生成中にエラーが発生しました。後でもう一度お試しください。');
        }
        setShowLifeSupport(true);
      }
    } catch (error) {
      console.error('Error fetching life support advice:', error);
      setLifeSupportAdvice('ネットワークエラーが発生しました。インターネット接続を確認してください。');
      setShowLifeSupport(true);
    } finally {
      setIsLoadingLifeSupport(false);
    }
  }, [events, tasks, session]);

  // タスクが設定された後に自動でアドバイスを取得（1回のみ）
  useEffect(() => {
    if (tasks.length > 0 && !isLoading && !isLoadingAdvice && !showAdvice && !hasTriedFetch.current) {
      hasTriedFetch.current = true;
      fetchSageAdvice();
    }
  }, [tasks.length, isLoading, isLoadingAdvice, showAdvice, fetchSageAdvice]);

  // イベントが設定された後に自動で生活サポート提案を取得（1回のみ）
  useEffect(() => {
    if (events.length > 0 && !isLoading && !isLoadingLifeSupport && !showLifeSupport && !hasTriedLifeSupportFetch.current) {
      hasTriedLifeSupportFetch.current = true;
      fetchLifeSupportAdvice();
    }
  }, [events.length, isLoading, isLoadingLifeSupport, showLifeSupport, fetchLifeSupportAdvice]);

  const quickActions: QuickAction[] = [
    {
      icon: <Mail className={styles.actionIcon} />,
      title: 'Gmail',
      description: 'メール確認とAI分析',
      href: '/mail',
      color: 'mail'
    },
    {
      icon: <Calendar className={styles.actionIcon} />,
      title: 'カレンダー',
      description: 'スケジュール管理',
      href: '/calendar',
      color: 'calendar'
    },
    {
      icon: <Users className={styles.actionIcon} />,
      title: 'グループ',
      description: 'チーム管理',
      href: '/groups',
      color: 'groups'
    },
    {
      icon: <MessageCircle className={styles.actionIcon} />,
      title: 'Sage AI',
      description: 'AI アシスタント',
      href: '/sage',
      color: 'sage'
    }
  ];

  const statCards = [
    {
      icon: <Mail className={styles.statIcon} />,
      title: '未読メール',
      value: stats.unreadEmails,
      color: 'mail'
    },
    {
      icon: <Clock className={styles.statIcon} />,
      title: '予定',
      value: stats.upcomingEvents,
      color: 'calendar'
    },
    {
      icon: <Users className={styles.statIcon} />,
      title: 'グループ',
      value: stats.groupCount,
      color: 'groups'
    },
    {
      icon: <CheckCircle2 className={styles.statIcon} />,
      title: '完了タスク',
      value: completedTasksCount,
      color: 'activity'
    }
  ];

  if (status === 'loading' || isLoading) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.spinner}></div>
        <p>読み込み中...</p>
      </div>
    );
  }

  if (!session) {
    return null;
  }

  return (
    <div className={styles.dashboard}>
      {/* ヘッダー */}
      <div className={styles.header}>
        <div className={styles.headerContent}>
          <div className={styles.userInfo}>
            <div className={styles.avatar}>
              {session.user?.image ? (
                <Image src={session.user.image} alt="プロフィール" className={styles.avatarImage} width={40} height={40} />
              ) : (
                <User className={styles.avatarIcon} />
              )}
            </div>
            <div className={styles.userText}>
              <h1 className={styles.welcomeText}>おかえりなさい</h1>
              <p className={styles.userName}>{session.user?.name}</p>
            </div>
          </div>
          <button 
            className={styles.settingsButton}
            onClick={() => setShowLogoutModal(true)}
          >
            <Settings className={styles.settingsIcon} />
          </button>
        </div>
      </div>

      {/* ナビゲーションバー */}
      <div className={styles.navigationBar}>
        {quickActions.map((action) => (
          <button
            key={action.href}
            className={styles.navButton}
            onClick={() => router.push(action.href)}
          >
            {action.icon}
            <span className={styles.navButtonText}>{action.title}</span>
          </button>
        ))}
      </div>

      {/* 統計カード（小さく横並び） */}
      <div className={styles.compactStatsGrid}>
        {statCards.map((stat) => (
          <div key={stat.title} className={styles.compactStatCard}>
            <div className={styles.compactStatIcon}>
              {stat.icon}
            </div>
            <div className={styles.compactStatContent}>
              <div className={styles.compactStatValue}>{stat.value}</div>
              <div className={styles.compactStatTitle}>{stat.title}</div>
            </div>
          </div>
        ))}
      </div>

      {/* コンテンツセクション */}
      <div className={styles.contentSections}>
        {/* 今日のタスク */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Clock className={styles.sectionIcon} />
              今日のタスク
            </h2>
            <button 
              className={styles.viewAllButton}
              onClick={() => router.push('/mail')}
            >
              すべて表示
              <ArrowRight className={styles.viewAllIcon} />
            </button>
          </div>
          <div className={styles.taskList}>
            {tasks.length === 0 ? (
              <div className={styles.emptyState}>
                <CheckCircle2 className={styles.emptyIcon} />
                <p>今日のタスクはありません</p>
              </div>
            ) : (
              tasks.slice(0, 4).map((task) => (
                <div key={task.id} className={`${styles.taskItem} ${styles[`task${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}`]} ${task.completed ? styles.taskCompleted : ''}`}>
                  <div className={styles.taskContent}>
                    <div className={styles.taskHeader}>
                      <div className={styles.taskTitleSection}>
                        <input
                          type="checkbox"
                          checked={task.completed}
                          onChange={() => toggleTaskCompletion(task.id)}
                          className={styles.taskCheckbox}
                        />
                        <h3 className={`${styles.taskTitle} ${task.completed ? styles.taskTitleCompleted : ''}`}>{task.title}</h3>
                      </div>
                      <span className={`${styles.priorityBadge} ${styles[`priority${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}`]}`}>
                        {task.priority === 'high' ? '高' : task.priority === 'medium' ? '中' : '低'}
                      </span>
                    </div>
                    {task.deadline && (
                      <p className={`${styles.taskDeadline} ${task.completed ? styles.taskDeadlineCompleted : ''}`}>
                        {new Date(task.deadline).toLocaleString('ja-JP', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                    )}
                  </div>
                  <div className={styles.taskSource}>
                    {task.source === 'email' ? <Mail className={styles.sourceIcon} /> : 
                     task.source === 'calendar' ? <Calendar className={styles.sourceIcon} /> :
                     <CheckCircle2 className={styles.sourceIcon} />}
                  </div>
                </div>
              ))
            )}
          </div>
          
          {/* 賢者からのアドバイス */}
          {tasks.length > 0 && (
            <div className={styles.sageAdviceSection}>
              <div className={styles.sageAdviceHeader}>
                <div className={styles.sageAdviceTitle}>
                  <Lightbulb className={styles.sageAdviceIcon} />
                  <span>賢者からのアドバイス</span>
                </div>
                {isLoadingAdvice && (
                  <div className={styles.loadingIndicator}>
                    <RefreshCw className={`${styles.adviceButtonIcon} ${styles.spinning}`} />
                    <span>生成中...</span>
                  </div>
                )}
              </div>
              
              {showAdvice && (
                <p className={styles.sageAdviceText}>
                  {sageAdvice || "現在、AIアドバイス機能は一時的に利用できません。しばらく経ってから再度お試しください。"}
                </p>
              )}
              
              {!showAdvice && !isLoadingAdvice && (
                <div className={styles.sageAdvicePlaceholder}>
                  <p>今日のタスクに基づいたアドバイスを自動生成しています...</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* メール概要 */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Mail className={styles.sectionIcon} />
              最近のメール
            </h2>
            <button 
              className={styles.viewAllButton}
              onClick={() => router.push('/mail')}
            >
              すべて表示
              <ArrowRight className={styles.viewAllIcon} />
            </button>
          </div>
          <div className={styles.emailList}>
            {needsAuth.email ? (
              <div className={styles.authRequired}>
                <Mail className={styles.emptyIcon} />
                <p>Gmailへのアクセス許可が必要です</p>
                <button 
                  className={styles.authButton}
                  onClick={() => router.push('/mail')}
                >
                  メールページで認証
                </button>
              </div>
            ) : emails.length === 0 ? (
              <div className={styles.emptyState}>
                <Mail className={styles.emptyIcon} />
                <p>メールがありません</p>
              </div>
            ) : (
              emails.slice(0, 4).map((email) => (
                <div key={email.id} className={styles.emailItem}>
                  <div className={styles.emailContent}>
                    <div className={styles.emailHeader}>
                      <h3 className={styles.emailSubject}>{email.subject}</h3>
                      <div className={styles.emailMeta}>
                        <span className={`${styles.priorityDot} ${styles[`priority-${email.priority}`]}`}></span>
                        <span className={styles.emailTime}>
                          {new Date(email.receivedAt).toLocaleString('ja-JP', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                      </div>
                    </div>
                    <div className={styles.emailFrom}>
                      <span className={styles.fromName}>{email.fromName}</span>
                      <span className={styles.fromEmail}>{email.fromEmail}</span>
                    </div>
                    <p className={styles.emailSnippet}>{email.snippet.slice(0, 80)}...</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* 今月の予定 */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Calendar className={styles.sectionIcon} />
              今月の予定
            </h2>
            <div className={styles.sectionHeaderActions}>
              {events.length > 4 && (
                <div className={styles.paginationControls}>
                  <button 
                    className={`${styles.paginationButton} ${currentEventPage === 0 ? styles.disabled : ''}`}
                    onClick={() => setCurrentEventPage(Math.max(0, currentEventPage - 1))}
                    disabled={currentEventPage === 0}
                  >
                    <ChevronLeft className={styles.paginationIcon} />
                  </button>
                  <span className={styles.paginationInfo}>
                    {currentEventPage + 1} / {Math.ceil(events.length / 4)}
                  </span>
                  <button 
                    className={`${styles.paginationButton} ${currentEventPage >= Math.ceil(events.length / 4) - 1 ? styles.disabled : ''}`}
                    onClick={() => setCurrentEventPage(Math.min(Math.ceil(events.length / 4) - 1, currentEventPage + 1))}
                    disabled={currentEventPage >= Math.ceil(events.length / 4) - 1}
                  >
                    <ChevronRight className={styles.paginationIcon} />
                  </button>
                </div>
              )}
              <button 
                className={styles.viewAllButton}
                onClick={() => router.push('/calendar')}
              >
                すべて表示
                <ArrowRight className={styles.viewAllIcon} />
              </button>
            </div>
          </div>
          <div className={styles.eventList}>
            {needsAuth.calendar ? (
              <div className={styles.authRequired}>
                <Calendar className={styles.emptyIcon} />
                <p>Google Calendarへのアクセス許可が必要です</p>
                <button 
                  className={styles.authButton}
                  onClick={() => router.push('/calendar')}
                >
                  カレンダーページで認証
                </button>
              </div>
            ) : events.length === 0 ? (
              <div className={styles.emptyState}>
                <Calendar className={styles.emptyIcon} />
                <p>今月の予定はありません</p>
              </div>
            ) : (
              events.slice(currentEventPage * 4, (currentEventPage + 1) * 4).map((event) => (
                <div key={event.id} className={styles.eventItem}>
                  <div className={styles.eventTime}>
                    <span className={styles.eventDate}>
                      {new Date(event.startTime).toLocaleDateString('ja-JP', {
                        month: 'short',
                        day: 'numeric'
                      })}
                    </span>
                    <span className={styles.eventStartTime}>
                      {new Date(event.startTime).toLocaleTimeString('ja-JP', {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </span>
                  </div>
                  <div className={styles.eventContent}>
                    <h3 className={styles.eventTitle}>{event.title}</h3>
                    {event.location && (
                      <p className={styles.eventLocation}>{event.location}</p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* 賢者からの提案 */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Lightbulb className={styles.sectionIcon} />
              賢者からの提案
            </h2>
          </div>
          <div className={styles.sageMainContent}>
            {events.length === 0 ? (
              <div className={styles.emptyState}>
                <Lightbulb className={styles.emptyIcon} />
                <p>予定が読み込まれたら、賢者からの提案を表示します</p>
              </div>
            ) : (
              <div className={styles.lifeSupportSection}>
                <div className={styles.lifeSupportHeader}>
                  <div className={styles.lifeSupportTitle}>
                    <Lightbulb className={styles.lifeSupportIcon} />
                    <span>生活サポート提案</span>
                  </div>
                  {isLoadingLifeSupport && (
                    <div className={styles.loadingIndicator}>
                      <RefreshCw className={`${styles.adviceButtonIcon} ${styles.spinning}`} />
                      <span>生成中...</span>
                    </div>
                  )}
                </div>
                
                {showLifeSupport && (
                  <p className={styles.lifeSupportText}>
                    {lifeSupportAdvice || "現在、生活サポート提案機能は一時的に利用できません。しばらく経ってから再度お試しください。"}
                  </p>
                )}
                
                {!showLifeSupport && !isLoadingLifeSupport && (
                  <div className={styles.lifeSupportPlaceholder}>
                    <p>あなたの予定を参考に生活をサポートする提案を生成しています...</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ログアウトモーダル */}
      <div className={`${styles.modalOverlay} ${showLogoutModal ? styles.visible : ''}`} onClick={handleModalClose}>
        <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
          <div className={styles.modalHeader}>
            <div className={styles.modalIcon}>
              {session.user?.image ? (
                <Image src={session.user.image} alt="プロフィール" width={48} height={48} />
              ) : (
                <User />
              )}
            </div>
            <div className={styles.modalUserInfo}>
              <h3>{session.user?.name}</h3>
              <p>{session.user?.email}</p>
            </div>
          </div>
          <div className={styles.modalActions}>
            <button 
              className={`${styles.modalButton} ${styles.cancelButton}`}
              onClick={handleModalClose}
              disabled={isLoggingOut}
            >
              キャンセル
            </button>
            <button 
              className={`${styles.modalButton} ${styles.logoutButton}`}
              onClick={handleLogout}
              disabled={isLoggingOut}
            >
              {isLoggingOut ? (
                <>
                  <div className={styles.spinner} style={{width: '16px', height: '16px', marginRight: '0.5rem'}}></div>
                  ログアウト中...
                </>
              ) : (
                <>
                  <LogOut style={{width: '16px', height: '16px', marginRight: '0.5rem'}} />
                  ログアウト
                </>
              )}
            </button>
          </div>
        </div>
      </div>

    </div>
  );
}