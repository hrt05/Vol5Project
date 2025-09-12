'use client';

import { useSession, signOut } from 'next-auth/react';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Calendar, Mail, Users, MessageCircle, Settings, Clock, User, BarChart3, AlertCircle, Star, CheckCircle2, ArrowRight, LogOut } from 'lucide-react';
import Image from 'next/image';
import styles from './Dashboard.module.css';

interface DashboardStats {
  unreadEmails: number;
  upcomingEvents: number;
  groupCount: number;
  recentMessages: number;
}

interface TaskItem {
  id: string;
  title: string;
  priority: 'high' | 'medium' | 'low';
  deadline?: string;
  completed: boolean;
  source: 'email' | 'calendar' | 'manual';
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

  // プロバイダー情報を取得
  const provider = (session as any)?.provider || 'unknown';
  const isGoogleAuth = provider === 'google';
  const isAppleAuth = provider === 'apple-caldav';
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats>({
    unreadEmails: 0,
    upcomingEvents: 0,
    groupCount: 0,
    recentMessages: 0
  });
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

  useEffect(() => {
    if (status === 'authenticated' && session) {
      fetchDashboardStats();
    }
  }, [session, status]);

  const fetchDashboardStats = async () => {
    try {
      // 並列でAPIを呼び出し（新しいエンドポイントを使用）
      const [emailResponse, calendarResponse, groupResponse] = await Promise.all([
        fetch('/api/dashboard/emails').catch(e => ({ ok: false, error: e })),
        fetch('/api/dashboard/calendar').catch(e => ({ ok: false, error: e })),
        fetch('/api/groups').catch(e => ({ ok: false, error: e }))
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
        upcomingEvents: calendarData.todayCount || 0,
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

      // イベントプレビューデータを設定（今日のイベントを使用）
      if (calendarData.todayEvents && calendarData.todayEvents.length > 0) {
        const eventPreviews: EventPreview[] = calendarData.todayEvents.slice(0, 5).map((event: { id: string; title: string; startTime: string; endTime: string; location?: string }) => ({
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

      setTasks(generatedTasks);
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

  const quickActions: QuickAction[] = [
    {
      icon: <Mail className={styles.actionIcon} />,
      title: isAppleAuth ? 'iCloud Mail' : 'Gmail',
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
      icon: <BarChart3 className={styles.statIcon} />,
      title: '活動',
      value: stats.recentMessages,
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
        {quickActions.map((action, index) => (
          <button
            key={index}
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
        {statCards.map((stat, index) => (
          <div key={index} className={styles.compactStatCard}>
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
                <div key={task.id} className={`${styles.taskItem} ${styles[`task-${task.priority}`]}`}>
                  <div className={styles.taskContent}>
                    <div className={styles.taskHeader}>
                      <h3 className={styles.taskTitle}>{task.title}</h3>
                      <span className={`${styles.priorityBadge} ${styles[`priority-${task.priority}`]}`}>
                        {task.priority === 'high' ? '高' : task.priority === 'medium' ? '中' : '低'}
                      </span>
                    </div>
                    {task.deadline && (
                      <p className={styles.taskDeadline}>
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
                <p>{isAppleAuth ? 'iCloudメールへのアクセス許可が必要です' : 'Gmailへのアクセス許可が必要です'}</p>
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

        {/* 今日の予定 */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Calendar className={styles.sectionIcon} />
              本日の予定
            </h2>
            <button 
              className={styles.viewAllButton}
              onClick={() => router.push('/calendar')}
            >
              すべて表示
              <ArrowRight className={styles.viewAllIcon} />
            </button>
          </div>
          <div className={styles.eventList}>
            {needsAuth.calendar ? (
              <div className={styles.authRequired}>
                <Calendar className={styles.emptyIcon} />
                <p>{isAppleAuth ? 'iCloudカレンダーへのアクセス許可が必要です' : 'Google Calendarへのアクセス許可が必要です'}</p>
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
                <p>今日の予定はありません</p>
              </div>
            ) : (
              events.slice(0, 3).map((event) => (
                <div key={event.id} className={styles.eventItem}>
                  <div className={styles.eventTime}>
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

        {/* 重要なタスク */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <AlertCircle className={styles.sectionIcon} />
              重要なタスク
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
            {tasks.filter(t => t.priority === 'high').length === 0 ? (
              <div className={styles.emptyState}>
                <Star className={styles.emptyIcon} />
                <p>重要なタスクはありません</p>
              </div>
            ) : (
              tasks.filter(t => t.priority === 'high').slice(0, 3).map((task) => (
                <div key={task.id} className={`${styles.taskItem} ${styles.taskHigh}`}>
                  <div className={styles.taskContent}>
                    <div className={styles.taskHeader}>
                      <h3 className={styles.taskTitle}>{task.title}</h3>
                      <AlertCircle className={styles.urgentIcon} />
                    </div>
                    {task.deadline && (
                      <p className={styles.taskDeadline}>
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