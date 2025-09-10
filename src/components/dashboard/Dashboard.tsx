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
  isAllDay?: boolean;
}

interface SageSuggestion {
  suggestion: string;
  generatedAt: string;
  needsAuth: boolean;
}

interface LifestyleAdvice {
  suggestion: string;
  generatedAt: string;
  isLoading: boolean;
}

interface TaskInsight {
  suggestion: string;
  generatedAt: string;
  isLoading: boolean;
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
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [emails, setEmails] = useState<EmailPreview[]>([]);
  const [events, setEvents] = useState<EventPreview[]>([]);
  const [monthlyEvents, setMonthlyEvents] = useState<EventPreview[]>([]);
  const [sageSuggestion, setSageSuggestion] = useState<SageSuggestion | null>(null);
  const [lifestyleAdvice, setLifestyleAdvice] = useState<LifestyleAdvice>({
    suggestion: "",
    generatedAt: "",
    isLoading: true
  });
  const [taskInsight, setTaskInsight] = useState<TaskInsight>({
    suggestion: "",
    generatedAt: "",
    isLoading: true
  });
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
      // 初回読み込み時のみライフスタイルアドバイスを生成
      if (lifestyleAdvice.suggestion === "") {
        generateInitialLifestyleAdvice();
      }
    }
  }, [session, status]);

  const fetchDashboardStats = async () => {
    try {
      // 並列でAPIを呼び出し（新しいエンドポイントを使用）
      const [emailResponse, calendarResponse, groupResponse, taskResponse, sageResponse] = await Promise.all([
        fetch('/api/dashboard/emails').catch(e => ({ ok: false, error: e })),
        fetch('/api/dashboard/calendar').catch(e => ({ ok: false, error: e })),
        fetch('/api/groups').catch(e => ({ ok: false, error: e })),
        fetch('/api/tasks?limit=20').catch(e => ({ ok: false, error: e })),
        fetch('/api/dashboard/sage').catch(e => ({ ok: false, error: e }))
      ]);

      const emailData = (emailResponse.ok && 'json' in emailResponse) 
        ? await emailResponse.json() 
        : { emails: [], count: 0 };
      const calendarData = (calendarResponse.ok && 'json' in calendarResponse)
        ? await calendarResponse.json() 
        : { events: [], todayEvents: [], upcomingEvents: [], count: 0, todayCount: 0, upcomingCount: 0 };
      const groupData = (groupResponse.ok && 'json' in groupResponse)
        ? await groupResponse.json() 
        : { groups: [], length: 0 };
      const taskData = (taskResponse.ok && 'json' in taskResponse)
        ? await taskResponse.json() 
        : { tasks: [], count: 0 };
      const sageData = (sageResponse.ok && 'json' in sageResponse)
        ? await sageResponse.json() 
        : { suggestion: "今日も素晴らしい一日をお過ごしください！", generatedAt: new Date().toISOString(), needsAuth: false };

      // 認証状態を確認
      setNeedsAuth({
        email: emailData.needsAuth || false,
        calendar: calendarData.needsAuth || sageData.needsAuth || false
      });

      // Sage提案データを設定
      setSageSuggestion({
        suggestion: sageData.suggestion,
        generatedAt: sageData.generatedAt,
        needsAuth: sageData.needsAuth || false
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
        const eventPreviews: EventPreview[] = calendarData.todayEvents.slice(0, 5).map((event: { id: string; title: string; startTime: string; endTime: string; location?: string; isAllDay?: boolean }) => ({
          id: event.id,
          title: event.title,
          startTime: event.startTime,
          endTime: event.endTime,
          location: event.location,
          isAllDay: event.isAllDay
        }));
        setEvents(eventPreviews);
      } else {
        setEvents([]);
      }

      // 今月の予定データを設定
      if (calendarData.upcomingEvents && calendarData.upcomingEvents.length > 0) {
        const monthlyEventPreviews: EventPreview[] = calendarData.upcomingEvents.slice(0, 8).map((event: { id: string; title: string; startTime: string; endTime: string; location?: string; isAllDay?: boolean }) => ({
          id: event.id,
          title: event.title,
          startTime: event.startTime,
          endTime: event.endTime,
          location: event.location,
          isAllDay: event.isAllDay
        }));
        setMonthlyEvents(monthlyEventPreviews);
      } else {
        setMonthlyEvents([]);
      }

      // データベースからタスクを取得（優先）
      let finalTasks: TaskItem[] = [];
      
      if (taskData.tasks && taskData.tasks.length > 0) {
        // データベースからのタスクがある場合はそれを使用
        finalTasks = taskData.tasks.map((task: any) => ({
          id: task.id,
          title: task.title,
          priority: task.priority,
          deadline: task.deadline,
          completed: task.completed,
          source: task.source
        }));
      } else {
        // フォールバック：メールとカレンダーから自動生成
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
        
        finalTasks = generatedTasks;
      }

      setTasks(finalTasks);
      
      // タスクに基づいてAI提案を生成
      generateTaskInsight(finalTasks);
      
      // ライフスタイルアドバイスは初回読み込み時のみ生成（手動更新のみ対応）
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

  const generateTaskInsight = async (taskList: TaskItem[]) => {
    setTaskInsight(prev => ({ ...prev, isLoading: true }));
    
    try {
      if (taskList.length === 0) {
        setTaskInsight({
          suggestion: "今日はタスクが完了していますね！新しい目標を立てたり、スキルアップの時間に充てるのはいかがでしょうか。",
          generatedAt: new Date().toISOString(),
          isLoading: false
        });
        return;
      }

      const highPriorityTasks = taskList.filter(task => task.priority === 'high');
      const mediumPriorityTasks = taskList.filter(task => task.priority === 'medium');
      const totalTasks = taskList.length;

      let suggestion = "";
      
      if (highPriorityTasks.length > 0) {
        suggestion = `高優先度のタスクが${highPriorityTasks.length}件あります。まず「${highPriorityTasks[0].title}」から取り組むことをお勧めします。`;
        if (highPriorityTasks.length > 1) {
          suggestion += `その後、「${highPriorityTasks[1].title}」にも注力しましょう。`;
        }
      } else if (mediumPriorityTasks.length > 0) {
        suggestion = `中優先度のタスクが中心ですね。「${mediumPriorityTasks[0].title}」から段階的に進めていきましょう。`;
      } else {
        suggestion = `低優先度のタスクが中心です。余裕を持って取り組めそうですね。`;
      }

      if (totalTasks > 3) {
        suggestion += ` 全体で${totalTasks}件のタスクがあるので、優先順位を意識して効率的に進めていきましょう。`;
      }

      setTaskInsight({
        suggestion,
        generatedAt: new Date().toISOString(),
        isLoading: false
      });
    } catch (error) {
      console.error('Task insight generation error:', error);
      setTaskInsight({
        suggestion: "タスクの分析中にエラーが発生しました。後ほど再度お試しください。",
        generatedAt: new Date().toISOString(),
        isLoading: false
      });
    }
  };

  const generateInitialLifestyleAdvice = async () => {
    setLifestyleAdvice(prev => ({ ...prev, isLoading: true }));
    
    try {
      // 初回読み込み時の基本アドバイス
      const timeOfDay = (() => {
        const currentHour = new Date().getHours();
        if (currentHour >= 5 && currentHour < 12) return "朝";
        else if (currentHour >= 12 && currentHour < 18) return "午後";
        else return "夜";
      })();

      const welcomeAdvices = [
        `${timeOfDay}の時間ですね。今日も素晴らしい一日になりそうです！まずは今日のタスクと予定を確認して、計画的に進めていきましょう。`,
        `こんにちは！今日のダッシュボードへようこそ。あなたの時間を有効活用できるよう、タスクの優先順位を意識して取り組むことをお勧めします。`,
        `今日も一歩ずつ前進していきましょう。無理をせず、自分のペースを大切にしながら、充実した一日を過ごしてください。`,
        `新しい一日の始まりですね！今日の予定とタスクをバランス良く進めて、仕事と休息のメリハリをつけることが大切です。`
      ];

      const randomAdvice = welcomeAdvices[Math.floor(Math.random() * welcomeAdvices.length)];

      setLifestyleAdvice({
        suggestion: randomAdvice,
        generatedAt: new Date().toISOString(),
        isLoading: false
      });
    } catch (error) {
      console.error('Initial lifestyle advice generation error:', error);
      setLifestyleAdvice({
        suggestion: "今日も一歩ずつ、自分のペースで進んでいきましょう。",
        generatedAt: new Date().toISOString(),
        isLoading: false
      });
    }
  };

  const generateLifestyleAdvice = async (taskList: TaskItem[], emailList: EmailPreview[], eventList: EventPreview[]) => {
    setLifestyleAdvice(prev => ({ ...prev, isLoading: true }));
    
    try {
      const now = new Date();
      const currentHour = now.getHours();
      
      // 時間帯の判定
      let timeOfDay = "";
      if (currentHour >= 5 && currentHour < 12) {
        timeOfDay = "朝";
      } else if (currentHour >= 12 && currentHour < 18) {
        timeOfDay = "午後";
      } else {
        timeOfDay = "夜";
      }

      // データ分析
      const highPriorityTasks = taskList.filter(task => task.priority === 'high').length;
      const totalTasks = taskList.length;
      const emailCount = emailList.length;
      const eventCount = eventList.length;
      const highPriorityEmails = emailList.filter(email => email.priority === 'high').length;

      // アドバイステンプレート配列
      const adviceTemplates = [
        // タスク中心のアドバイス
        () => {
          if (highPriorityTasks > 2) {
            return `${timeOfDay}の時間帯ですが、高優先度タスクが${highPriorityTasks}件あります。集中力の高い時間を活用して、重要なタスクから順番に取り組むことをお勧めします。`;
          } else if (totalTasks > 5) {
            return `今日は${totalTasks}件のタスクがありますね。効率的に進めるため、似たような作業をまとめて処理することで、集中力を維持しやすくなります。`;
          } else if (totalTasks === 0) {
            return `今日はタスクが完了していますね！新しいスキルを学んだり、リラックスの時間に充てるのはいかがでしょうか。バランスの取れた生活が大切です。`;
          }
          return `今日のタスクは適度な量ですね。焦らず着実に進めていきましょう。途中で休憩を取ることも大切です。`;
        },

        // メールとスケジュール総合アドバイス
        () => {
          if (highPriorityEmails > 0 && eventCount > 0) {
            return `重要なメール${highPriorityEmails}件と予定が${eventCount}件あります。メールの返信は予定の合間時間を活用し、一日の終わりに整理する時間を設けることをお勧めします。`;
          } else if (emailCount > 10) {
            return `メールが多く届いていますね。全てに即座に返信する必要はありません。重要度に応じて対応時間を決めることで、ストレスを軽減できます。`;
          } else if (eventCount > 3) {
            return `今日は予定が詰まっていますね。予定の間に5分程度の余裕を持たせることで、心にゆとりを保てます。移動時間も考慮に入れましょう。`;
          }
          return `今日のメールと予定のバランスは良好ですね。計画的に進めることで、効率的な一日になりそうです。`;
        },

        // 時間帯別ライフスタイルアドバイス
        () => {
          if (timeOfDay === "朝" && totalTasks > 0) {
            return `おはようございます！朝は集中力が高い時間帯です。今日の重要なタスクを最初に片付けることで、一日を有意義にスタートできます。適度な朝食も忘れずに。`;
          } else if (timeOfDay === "午後" && totalTasks > 2) {
            return `午後の時間ですね。エネルギーが下がりやすい時間帯なので、軽い運動や深呼吸でリフレッシュしながらタスクに取り組みましょう。`;
          } else if (timeOfDay === "夜") {
            return `夜の時間ですね。今日一日お疲れさまでした。残りのタスクがあれば明日に回すことも大切です。良質な睡眠で明日に備えましょう。`;
          }
          return `今の時間帯に合わせて、無理のないペースで過ごすことが大切ですね。自分のリズムを大切にしてください。`;
        },

        // ワークライフバランスアドバイス
        () => {
          const totalActivities = totalTasks + emailCount + eventCount;
          if (totalActivities > 15) {
            return `今日は活動量が多いですね。すべてをこなそうとせず、本当に重要なものに焦点を当てることが大切です。完璧を求めすぎず、80%の完成度でも十分です。`;
          } else if (totalActivities < 5) {
            return `今日は比較的ゆったりとした一日ですね。この時間を活用して、普段できない読書や散歩、趣味の時間に充てるのはいかがでしょうか。`;
          }
          return `今日の活動量はちょうど良いバランスです。仕事と休息のメリハリをつけて、充実した一日にしましょう。`;
        }
      ];

      // ランダムにアドバイスを選択
      const randomAdvice = adviceTemplates[Math.floor(Math.random() * adviceTemplates.length)]();

      setLifestyleAdvice({
        suggestion: randomAdvice,
        generatedAt: new Date().toISOString(),
        isLoading: false
      });
    } catch (error) {
      console.error('Lifestyle advice generation error:', error);
      setLifestyleAdvice({
        suggestion: "今日も一歩ずつ、自分のペースで進んでいきましょう。小さな成果も大切な前進です。",
        generatedAt: new Date().toISOString(),
        isLoading: false
      });
    }
  };

  const handleLifestyleAdviceRefresh = () => {
    generateLifestyleAdvice(tasks, emails, events);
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

      {/* 上段コンテンツセクション */}
      <div className={styles.contentSectionsTop}>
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
              <>
                {tasks.slice(0, 4).map((task) => (
                  <div key={task.id} className={`${styles.emailItem} ${styles[`taskPriority${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}`]}`}>
                    <div className={styles.emailContent}>
                      <div className={styles.emailHeader}>
                        <h3 className={styles.emailSubject}>{task.title}</h3>
                        <div className={styles.emailMeta}>
                          <span className={`${styles.priorityDot} ${styles[`priority-${task.priority}`]}`}></span>
                          <span className={styles.emailTime}>
                            {task.deadline ? new Date(task.deadline).toLocaleString('ja-JP', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            }) : '期限なし'}
                          </span>
                        </div>
                      </div>
                      <div className={styles.emailFrom}>
                        <span className={styles.fromName}>
                          {task.source === 'email' ? 'メールから' : task.source === 'calendar' ? 'カレンダーから' : '手動'}
                        </span>
                        <span className={styles.fromEmail}>
                          優先度: {task.priority === 'high' ? '高' : task.priority === 'medium' ? '中' : '低'}
                        </span>
                      </div>
                      <p className={styles.emailSnippet}>
                        {task.source === 'email' ? 'メールから抽出されたタスクです' : 
                         task.source === 'calendar' ? 'カレンダーイベントです' : 
                         '手動で追加されたタスクです'}
                      </p>
                    </div>
                  </div>
                ))}
                
                {/* AI賢者からの提案（破線枠） */}
                <div className={styles.taskInsightContainer}>
                  <div className={styles.insightHeader}>
                    <MessageCircle className={styles.insightIcon} />
                    <h4 className={styles.insightTitle}>賢者からのアドバイス</h4>
                  </div>
                  <div className={styles.insightContent}>
                    {taskInsight.isLoading ? (
                      <div className={styles.insightLoading}>
                        <div className={styles.spinner}></div>
                        <p>タスクを分析中...</p>
                      </div>
                    ) : (
                      <div className={styles.insightText}>
                        <p>{taskInsight.suggestion}</p>
                        <span className={styles.insightTime}>
                          {new Date(taskInsight.generatedAt).toLocaleString('ja-JP', {
                            hour: '2-digit',
                            minute: '2-digit'
                          })} 更新
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </>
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
      </div>

      {/* 下段コンテンツセクション */}
      <div className={`${styles.contentSectionsBottom} ${monthlyEvents.length > 0 ? styles.equalHeight : ''}`}>
        {/* 今月の予定 */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Calendar className={styles.sectionIcon} />
              今月の予定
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
                <p>Google Calendarへのアクセス許可が必要です</p>
                <button 
                  className={styles.authButton}
                  onClick={() => router.push('/calendar')}
                >
                  カレンダーページで認証
                </button>
              </div>
            ) : monthlyEvents.length === 0 ? (
              <div className={styles.emptyState}>
                <Calendar className={styles.emptyIcon} />
                <p>今月の予定はありません</p>
              </div>
            ) : (
              monthlyEvents.map((event) => (
                <div key={event.id} className={styles.eventItem}>
                  <div className={styles.eventTime}>
                    {event.isAllDay ? (
                      <span className={styles.eventAllDay}>終日</span>
                    ) : (
                      <span className={styles.eventStartTime}>
                        {new Date(event.startTime).toLocaleString('ja-JP', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                    )}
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
              <MessageCircle className={styles.sectionIcon} />
              賢者からの提案
            </h2>
            <button 
              className={styles.viewAllButton}
              onClick={() => router.push('/sage')}
            >
              詳細設定
              <ArrowRight className={styles.viewAllIcon} />
            </button>
          </div>
          <div className={styles.sageSuggestionContainer}>
            {lifestyleAdvice.isLoading ? (
              <div className={styles.loadingState}>
                <div className={styles.spinner}></div>
                <p>今日の生活スタイルを分析中...</p>
              </div>
            ) : (
              <div className={styles.sageSuggestion}>
                <div className={styles.suggestionContent}>
                  <p className={styles.suggestionText}>
                    {lifestyleAdvice.suggestion}
                  </p>
                  <div className={styles.suggestionMeta}>
                    <span className={styles.suggestionTime}>
                      {new Date(lifestyleAdvice.generatedAt).toLocaleString('ja-JP', {
                        hour: '2-digit',
                        minute: '2-digit'
                      })} 更新
                    </span>
                    <button 
                      className={styles.refreshButton}
                      onClick={handleLifestyleAdviceRefresh}
                      title="アドバイスを更新"
                    >
                      <span className={styles.refreshIcon}>⟲</span>
                    </button>
                  </div>
                </div>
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