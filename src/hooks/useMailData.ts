'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import type { EmailData, TaskData } from '../types/email';
import { GeminiService } from '../services/geminiService';

export interface UseMailDataReturn {
  // データ
  emails: EmailData[];
  tasks: TaskData[];
  filteredEmails: EmailData[];
  filteredTasks: TaskData[];
  
  // 状態
  loading: boolean;
  error: string;
  isAnalyzing: boolean;
  
  // 検索・フィルター
  searchQuery: string;
  priorityFilter: 'all' | 'high' | 'medium' | 'low';
  showCompleted: boolean;
  completedTasks: Set<string>;
  
  // アクション
  setSearchQuery: (query: string) => void;
  setPriorityFilter: (priority: 'all' | 'high' | 'medium' | 'low') => void;
  setShowCompleted: (show: boolean) => void;
  toggleTaskCompletion: (taskId: string) => void;
  fetchEmails: (accessToken: string, count?: number) => Promise<void>;
  analyzeEmails: (count?: number) => Promise<void>;
  setError: (error: string) => void;
  
  // ユーティリティ
  highlightText: (text: string, query: string) => string;
}

export const useMailData = (): UseMailDataReturn => {
  const [emails, setEmails] = useState<EmailData[]>([]);
  const [tasks, setTasks] = useState<TaskData[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  
  // 検索・フィルター用のstate
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filteredEmails, setFilteredEmails] = useState<EmailData[]>([]);
  const [filteredTasks, setFilteredTasks] = useState<TaskData[]>([]);
  
  // タスク管理用のstate
  const [completedTasks, setCompletedTasks] = useState<Set<string>>(new Set());
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [showCompleted, setShowCompleted] = useState<boolean>(true);
  
  // Gemini API設定
  const geminiEnabled = !!process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  const geminiService = useMemo(() => new GeminiService(), []);

  // タスク抽出のキーワードパターン
  const taskKeywords = useMemo(() => [
    '対応してください', '対応をお願い', '確認してください', '確認をお願い', 'お願いします',
    '検討してください', '検討をお願い', '回答してください', '回答をお願い',
    '作成してください', '作成をお願い', '修正してください', '修正をお願い',
    '送付してください', '送付をお願い', '提出してください', '提出をお願い',
    'までに', '期限', 'deadline', 'due', '〜日まで', '〜時まで',
    '今日中', '明日まで', '今週中', '来週まで', '月末まで',
    'いかがでしょうか', 'どうでしょうか', 'はいかがですか',
    '教えてください', '知らせてください', '連絡してください',
    '緊急', '急ぎ', '至急', 'urgent', 'asap', '早急',
    '承認', '確認', 'approve', 'review', 'check',
    'action', 'todo', 'task', 'タスク', '課題', '宿題'
  ], []);

  // タスクの緊急度を判定
  const getTaskPriority = useCallback((subject: string, snippet: string, geminiAnalysis?: { urgencyLevel?: string }, deadline?: { hasDeadline?: boolean; daysRemaining?: number; isOverdue?: boolean }) => {
    if (geminiAnalysis?.urgencyLevel) {
      const geminiLevel = geminiAnalysis.urgencyLevel.toLowerCase();
      if (geminiLevel === 'high') {
        return { level: 'high', label: '緊急', color: 'priorityHigh' };
      } else if (geminiLevel === 'medium') {
        return { level: 'medium', label: '中', color: 'priorityMedium' };
      } else if (geminiLevel === 'low') {
        return { level: 'low', label: '通常', color: 'priorityLow' };
      }
    }

    if (deadline?.hasDeadline && deadline.daysRemaining !== undefined) {
      if (deadline.isOverdue || deadline.daysRemaining <= 1) {
        return { level: 'high', label: '緊急', color: 'priorityHigh' };
      } else if (deadline.daysRemaining <= 3) {
        return { level: 'medium', label: '中', color: 'priorityMedium' };
      }
    }

    const text = (subject + ' ' + snippet).toLowerCase();
    const urgentKeywords = ['緊急', '急ぎ', '至急', 'urgent', 'asap', '早急', '今日中'];
    const mediumKeywords = ['明日まで', '今週中', '期限', 'deadline', 'due'];
    
    if (urgentKeywords.some(keyword => text.includes(keyword))) {
      return { level: 'high', label: '緊急', color: 'priorityHigh' };
    } else if (mediumKeywords.some(keyword => text.includes(keyword))) {
      return { level: 'medium', label: '中', color: 'priorityMedium' };
    }
    return { level: 'low', label: '通常', color: 'priorityLow' };
  }, []);

  // メールからタスクを抽出
  const extractTasks = useCallback((emails: EmailData[]): TaskData[] => {
    const extractedTasks = emails.filter(email => {
      const searchText = (email.subject + ' ' + email.snippet).toLowerCase();
      const hasTaskKeywords = taskKeywords.some(keyword => searchText.includes(keyword));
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

    extractedTasks.sort((a, b) => {
      const priorityOrder = { 'high': 3, 'medium': 2, 'low': 1 };
      const aPriority = priorityOrder[a.priority.level];
      const bPriority = priorityOrder[b.priority.level];
      
      if (aPriority !== bPriority) {
        return bPriority - aPriority;
      }
      
      if (a.deadline?.daysRemaining !== undefined && b.deadline?.daysRemaining !== undefined) {
        return a.deadline.daysRemaining - b.deadline.daysRemaining;
      }
      
      return 0;
    });

    return extractedTasks;
  }, [taskKeywords, getTaskPriority]);

  // 検索フィルタリング関数
  const filterItems = useCallback((items: EmailData[], query: string): EmailData[] => {
    if (!query.trim()) return items;
    
    const searchTerms = query.toLowerCase().split(' ').filter(term => term.length > 0);
    
    return items.filter(item => {
      const searchableText = `${item.subject} ${item.from} ${item.snippet}`.toLowerCase();
      return searchTerms.every(term => searchableText.includes(term));
    });
  }, []);

  // タスクフィルタリング関数
  const filterTasks = useCallback((
    tasks: TaskData[], 
    query: string, 
    priorityFilter: string, 
    showCompleted: boolean, 
    completedTasks: Set<string>
  ): TaskData[] => {
    let filtered = tasks;
    
    if (query.trim()) {
      const searchTerms = query.toLowerCase().split(' ').filter(term => term.length > 0);
      filtered = filtered.filter(task => {
        const searchableText = `${task.subject} ${task.from} ${task.snippet}`.toLowerCase();
        return searchTerms.every(term => searchableText.includes(term));
      });
    }
    
    if (priorityFilter !== 'all') {
      filtered = filtered.filter(task => task.priority.level === priorityFilter);
    }
    
    if (!showCompleted) {
      filtered = filtered.filter(task => !completedTasks.has(task.id));
    }
    
    return filtered;
  }, []);

  // タスク完了状態の切り替え
  const toggleTaskCompletion = useCallback((taskId: string): void => {
    const newCompletedTasks = new Set(completedTasks);
    if (newCompletedTasks.has(taskId)) {
      newCompletedTasks.delete(taskId);
    } else {
      newCompletedTasks.add(taskId);
    }
    setCompletedTasks(newCompletedTasks);
  }, [completedTasks]);

  // 検索ハイライト関数
  const highlightText = useCallback((text: string, query: string): string => {
    if (!query.trim()) return text;
    
    const searchTerms = query.toLowerCase().split(' ').filter(term => term.length > 0);
    let highlightedText = text;
    
    searchTerms.forEach(term => {
      const regex = new RegExp(`(${term})`, 'gi');
      highlightedText = highlightedText.replace(regex, `<mark class="highlight">$1</mark>`);
    });
    
    return highlightedText;
  }, []);

  // メール取得
  const fetchEmails = useCallback(async (accessToken: string, count: number = 10): Promise<void> => {
    setLoading(true);
    setError('');
    
    try {
      // 1か月前の日付を計算
      const oneMonthAgo = new Date();
      oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
      const afterDate = oneMonthAgo.toISOString().split('T')[0]; // YYYY-MM-DD形式
      
      // 件数を5-50の範囲に制限
      const validCount = Math.max(5, Math.min(50, count));
      
      // 1か月前以降のメールを取得（調節可能な件数で）
      const listResponse = await fetch(`https://www.googleapis.com/gmail/v1/users/me/messages?maxResults=${validCount}&q=in:inbox after:${afterDate}`, {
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

      const emailPromises = messages.map(async (message: { id: string }) => {
        try {
          const detailResponse = await fetch(`https://www.googleapis.com/gmail/v1/users/me/messages/${message.id}?format=full`, {
            headers: { 'Authorization': `Bearer ${accessToken}` }
          });
          if (!detailResponse.ok) return null;
          
          const detail = await detailResponse.json();
          
          const getHeaderValue = (headers: Array<{ name: string; value: string }>, name: string): string | null => {
            const header = headers.find(h => 
              h.name && h.name.toLowerCase() === name.toLowerCase()
            );
            return header ? header.value : null;
          };
          
          const headers = detail.payload.headers || [];
          
          const subject = getHeaderValue(headers, 'Subject') || '件名なし';
          let from = getHeaderValue(headers, 'From') || '送信者不明';
          const date = getHeaderValue(headers, 'Date') || '';
          
          if (from && from.includes('<')) {
            const nameMatch = from.match(/^(.*?)\s*<.*>$/);
            if (nameMatch) {
              from = nameMatch[1].replace(/['"]/g, '').trim() || from;
            }
          }
          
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
      
      // メール取得完了（AI分析は手動実行に変更）
      setError(`✅ ${resolvedEmails.length}件のメールを取得しました！`);
      
      // タスクを抽出（未分析の状態で基本的なタスクを抽出）
      const extractedTasks = extractTasks(resolvedEmails);
      setTasks(extractedTasks);
      setError(prev => prev + ` (タスク: ${extractedTasks.length}件)`);
      
      if (geminiEnabled) {
        setError(prev => prev + ` AI分析を実行するには「AI分析実行」ボタンを押してください。`);
      }

    } catch (err) {
      setError('メールの取得に失敗しました: ' + (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [geminiEnabled, geminiService, extractTasks]);

  // データベースにタスクを保存
  const saveTasksToDatabase = useCallback(async (tasks: TaskData[]): Promise<void> => {
    try {
      const tasksToSave = tasks.map(task => ({
        title: task.subject,
        description: task.snippet,
        priority: task.priority.level,
        source: 'email',
        sourceId: task.id,
        deadline: task.deadline?.hasDeadline ? new Date(Date.now() + (task.deadline.daysRemaining || 7) * 24 * 60 * 60 * 1000) : null
      }));

      const response = await fetch('/api/tasks', {
        method: 'PUT', // 一括作成・更新
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tasks: tasksToSave
        }),
      });

      if (!response.ok) {
        throw new Error('タスクの保存に失敗しました');
      }

      const result = await response.json();
      console.log(`${result.count}件のタスクを保存しました`);
    } catch (error) {
      console.error('タスク保存エラー:', error);
    }
  }, []);

  // 手動AI分析実行
  const analyzeEmails = useCallback(async (count: number = 10): Promise<void> => {
    if (!geminiEnabled || emails.length === 0) {
      setError('AI分析の実行条件が満たされていません');
      return;
    }
    
    // 件数を1-30の範囲に制限
    const validCount = Math.max(1, Math.min(30, count));

    setIsAnalyzing(true);
    try {
      // 最新のメールから指定件数分のみ分析
      const emailsToAnalyze = emails.slice(0, validCount);
      const analyzedEmails = await geminiService.batchAnalyzeEmails(emailsToAnalyze);
      // 分析されたメールを元のメール配列に統合
      const updatedEmails = emails.map(email => {
        const analyzedEmail = analyzedEmails.find(ae => ae.id === email.id);
        return analyzedEmail || email;
      });
      setEmails(updatedEmails);
      
      // タスクを再抽出（AI分析結果を含む）
      const extractedTasks = extractTasks(updatedEmails);
      setTasks(extractedTasks);
      
      // データベースにタスクを保存
      await saveTasksToDatabase(extractedTasks);
      
      const deadlineCount = extractedTasks.filter(task => task.deadline?.hasDeadline).length;

      setError(`✅ AI分析が完了しました！ (タスク: ${extractedTasks.length}件, 期限付き: ${deadlineCount}件) ダッシュボードに反映されました。`);

    } catch (geminiError) {
      console.error('AI分析エラー:', geminiError);
      setError('AI分析に失敗しました。もう一度お試しください。');
    } finally {
      setIsAnalyzing(false);
    }
  }, [geminiEnabled, emails, extractTasks, geminiService, saveTasksToDatabase]);

  // 検索・フィルター処理
  useEffect(() => {
    setFilteredEmails(filterItems(emails, searchQuery));
    setFilteredTasks(filterTasks(tasks, searchQuery, priorityFilter, showCompleted, completedTasks));
  }, [emails, tasks, searchQuery, priorityFilter, showCompleted, completedTasks, filterItems, filterTasks]);

  return {
    // データ
    emails,
    tasks,
    filteredEmails,
    filteredTasks,
    
    // 状態
    loading,
    error,
    isAnalyzing,
    
    // 検索・フィルター
    searchQuery,
    priorityFilter,
    showCompleted,
    completedTasks,
    
    // アクション
    setSearchQuery,
    setPriorityFilter,
    setShowCompleted,
    toggleTaskCompletion,
    fetchEmails,
    analyzeEmails,
    setError,
    
    // ユーティリティ
    highlightText
  };
};