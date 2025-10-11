'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { MessageSquare } from 'lucide-react';
import MessageList from './MessageList';
import MessageInput from './MessageInput';
import styles from './ChatContainer.module.css';
// Chat functionality with AI integration

interface ChatMessage {
  id: string;
  content: string;
  messageType: string;
  metadata?: Record<string, unknown>;
  isEdited: boolean;
  editedAt?: string;
  createdAt: string;
  user: {
    id: string;
    name: string;
    image?: string;
  };
  reactions: Array<{
    id: string;
    emoji: string;
    user: {
      id: string;
      name: string;
    };
  }>;
}

interface ChatData {
  id: string;
  groupId: string;
  messages: ChatMessage[];
  group: {
    id: string;
    name: string;
    description?: string;
  };
}

interface ChatContainerProps {
  groupId: string;
  groupName: string;
}

export default function ChatContainer({ groupId, groupName }: ChatContainerProps) {
  const [, setChatData] = useState<ChatData | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const [lastMessageTime, setLastMessageTime] = useState<string | null>(null);
  const [sagePending, setSagePending] = useState(false);
  const [scheduleMessage, setScheduleMessage] = useState<string | null>(null);

  // メッセージ一覧の最下部にスクロール
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // チャットデータを初回取得
  const fetchChatData = useCallback(async () => {
    try {
      const response = await fetch(`/api/groups/${groupId}/chat`);
      if (!response.ok) {
        throw new Error('チャットデータの取得に失敗しました');
      }
      
      const data = await response.json();
      setChatData(data.chat);
      setMessages(data.chat.messages || []);
      
      if (data.chat.messages.length > 0) {
        setLastMessageTime(data.chat.messages[data.chat.messages.length - 1].createdAt);
      }
    } catch (error) {
      console.error('Chat fetch error:', error);
      setError('チャットの読み込みに失敗しました');
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  // 新しいメッセージをポーリングで取得
  const pollNewMessages = useCallback(async () => {
    if (!lastMessageTime) return;

    try {
      const response = await fetch(
        `/api/groups/${groupId}/chat/messages?since=${encodeURIComponent(lastMessageTime)}&limit=20`
      );
      
      if (response.ok) {
        const data = await response.json();
        if (data.messages && data.messages.length > 0) {
          setMessages(prev => {
            // 重複を防ぐために既存のメッセージIDをセットに保存
            const existingIds = new Set(prev.map(msg => msg.id));
            const newMessages = data.messages.filter((msg: ChatMessage) => !existingIds.has(msg.id));
            
            if (newMessages.length > 0) {
              return [...prev, ...newMessages];
            }
            return prev;
          });
          setLastMessageTime(data.messages[data.messages.length - 1].createdAt);
          
          // 新しいメッセージがあったらスクロール
          setTimeout(() => scrollToBottom(), 100);
        }
      }
    } catch (error) {
      console.error('Polling error:', error);
    }
  }, [groupId, lastMessageTime]);

  // メッセージ送信
  const sendMessage = async (content: string, messageType: string = 'text', metadata?: Record<string, unknown>) => {
    if (!content.trim() || sending) return;

    setSending(true);
    try {
      const response = await fetch(`/api/groups/${groupId}/chat/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: content.trim(),
          messageType,
          metadata
        }),
      });

      if (!response.ok) {
        throw new Error('メッセージの送信に失敗しました');
      }

      const data = await response.json();
      setMessages(prev => {
        // 重複チェック
        const existingIds = new Set(prev.map(msg => msg.id));
        if (!existingIds.has(data.message.id)) {
          return [...prev, data.message];
        }
        return prev;
      });
      setLastMessageTime(data.message.createdAt);
      
      // 送信後スクロール
      setTimeout(() => scrollToBottom(), 100);
    } catch (error) {
      console.error('Message send error:', error);
      setError('メッセージの送信に失敗しました');
    } finally {
      setSending(false);
    }
  };

  // Sage AI機能
  const handleSageCommand = async (query: string) => {
    if (sagePending || !query.trim()) return;

    setSagePending(true);
    try {
      // コンテキスト情報を取得
      const contextResponse = await fetch(`/api/groups/${groupId}/sage/context`);
      if (!contextResponse.ok) {
        throw new Error('コンテキスト情報の取得に失敗しました');
      }
      
      const { context } = await contextResponse.json();

      // 1. ユーザーのメッセージをDBに保存
      const userMessageResponse = await fetch(`/api/groups/${groupId}/chat/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: `@sage ${query}`,
          messageType: 'sage_query',
          metadata: { isUserQuery: true }
        }),
      });

      if (!userMessageResponse.ok) {
        throw new Error('ユーザーメッセージの保存に失敗しました');
      }

      const userMessageData = await userMessageResponse.json();
      setMessages(prev => {
        // 重複チェック
        const existingIds = new Set(prev.map(msg => msg.id));
        if (!existingIds.has(userMessageData.message.id)) {
          return [...prev, userMessageData.message];
        }
        return prev;
      });
      setLastMessageTime(userMessageData.message.createdAt);
      setTimeout(() => scrollToBottom(), 100);

      // 2. Sage AIに質問を送信
      const sageResponse = await fetch(`/api/groups/${groupId}/sage/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query,
          context
        }),
      });

      if (!sageResponse.ok) {
        throw new Error('Sage AIの応答取得に失敗しました');
      }

      const { response, voiceUrl, voiceContent, characterImage, characterId } = await sageResponse.json();
      
      // DEBUG: Log voice data received from Sage API
      console.log('=== SAGE VOICE DATA RECEIVED ===');
      console.log('voiceUrl:', voiceUrl);
      console.log('voiceContent:', voiceContent);
      console.log('response type:', response.type);
      console.log('response content:', response.content);
      console.log('================================');

      // 音声URLのログのみ（即座再生は削除）
      if (voiceUrl) {
        console.log('🔊 [VOICE GENERATED] Voice URL created successfully:', voiceUrl);
      } else {
        console.log('🔇 No voice URL received');
      }
      
      // 3. Sage AIの応答をDBに保存（音声データを含む）
      const messagePayload = {
        content: response.content,
        messageType: response.type === 'schedule_proposal' ? 'schedule_proposal' : 'sage_response',
        voiceUrl, // 音声URLを追加
        voiceContent, // 音声コンテンツを追加
        metadata: {
          sageResponse: response,
          proposals: response.proposals || [],
          isSageResponse: true,
          originalQuery: query,
          characterId,
          characterImage
        }
      };
      
      // DEBUG: Log data being sent to message API
      console.log('=== MESSAGE PAYLOAD TO API ===');
      console.log('payload:', messagePayload);
      console.log('voiceUrl in payload:', messagePayload.voiceUrl);
      console.log('voiceContent in payload:', messagePayload.voiceContent);
      console.log('=============================');
      
      const sageMessageResponse = await fetch(`/api/groups/${groupId}/chat/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(messagePayload),
      });

      if (!sageMessageResponse.ok) {
        throw new Error('Sage応答の保存に失敗しました');
      }

      const sageMessageData = await sageMessageResponse.json();
      
      // DEBUG: Log message data received from API
      console.log('=== MESSAGE DATA FROM API ===');
      console.log('sageMessageData:', sageMessageData);
      console.log('message:', sageMessageData.message);
      console.log('message.voiceUrl:', sageMessageData.message?.voiceUrl);
      console.log('message.voiceContent:', sageMessageData.message?.voiceContent);
      console.log('message.user.id:', sageMessageData.message?.user?.id);
      console.log('============================');
      
      setMessages(prev => {
        // 重複チェック
        const existingIds = new Set(prev.map(msg => msg.id));
        if (!existingIds.has(sageMessageData.message.id)) {
          return [...prev, sageMessageData.message];
        }
        return prev;
      });
      setLastMessageTime(sageMessageData.message.createdAt);
      setTimeout(() => scrollToBottom(), 100);

    } catch (error) {
      console.error('Sage command error:', error);
      
      // エラーメッセージを表示
      const errorMessage = {
        id: `error_${Date.now()}`,
        content: '申し訳ございません。AIアシスタントの応答中にエラーが発生しました。しばらく経ってからもう一度お試しください。',
        messageType: 'system',
        metadata: {},
        isEdited: false,
        createdAt: new Date().toISOString(),
        user: {
          id: 'system',
          name: 'システム',
          image: undefined
        },
        reactions: []
      };
      
      setMessages(prev => {
        // 重複チェック
        const existingIds = new Set(prev.map(msg => msg.id));
        if (!existingIds.has(errorMessage.id)) {
          return [...prev, errorMessage];
        }
        return prev;
      });
      setError('AI機能でエラーが発生しました');
    } finally {
      setSagePending(false);
    }
  };

  // スケジュール作成のハンドラー
  const handleScheduleCreate = (_success: boolean, message: string) => {
    setScheduleMessage(message);
    // 3秒後にメッセージを消去
    setTimeout(() => setScheduleMessage(null), 3000);
  };

  // メッセージ編集
  const editMessage = async (messageId: string, newContent: string) => {
    try {
      const response = await fetch(`/api/groups/${groupId}/chat/messages/${messageId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ content: newContent }),
      });

      if (!response.ok) {
        throw new Error('メッセージの編集に失敗しました');
      }

      const data = await response.json();
      setMessages(prev => 
        prev.map(msg => msg.id === messageId ? data.message : msg)
      );
    } catch (error) {
      console.error('Message edit error:', error);
      setError('メッセージの編集に失敗しました');
    }
  };

  // メッセージ削除
  const deleteMessage = async (messageId: string) => {
    try {
      const response = await fetch(`/api/groups/${groupId}/chat/messages/${messageId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('メッセージの削除に失敗しました');
      }

      setMessages(prev => prev.filter(msg => msg.id !== messageId));
    } catch (error) {
      console.error('Message delete error:', error);
      setError('メッセージの削除に失敗しました');
    }
  };

  // リアクション追加/削除
  const toggleReaction = async (messageId: string, emoji: string) => {
    try {
      const response = await fetch(`/api/groups/${groupId}/chat/messages/${messageId}/reactions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ emoji }),
      });

      if (!response.ok) {
        throw new Error('リアクションの操作に失敗しました');
      }

      const data = await response.json();
      
      // メッセージのリアクションを更新
      setMessages(prev => 
        prev.map(msg => {
          if (msg.id === messageId) {
            if (data.action === 'added') {
              return {
                ...msg,
                reactions: [...msg.reactions, data.reaction]
              };
            } else {
              return {
                ...msg,
                reactions: msg.reactions.filter(r => 
                  !(r.emoji === emoji && r.user.id === data.reaction?.user.id)
                )
              };
            }
          }
          return msg;
        })
      );
    } catch (error) {
      console.error('Reaction toggle error:', error);
      setError('リアクションの操作に失敗しました');
    }
  };

  // 初期化とポーリング設定
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const initializeChat = async () => {
      await fetchChatData();
    };

    initializeChat();

    // ポーリング開始（5秒間隔）
    pollingIntervalRef.current = setInterval(() => {
      pollNewMessages();
    }, 5000);

    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId]);

  // 初回メッセージ表示時にスクロール
  useEffect(() => {
    const hasMessages = messages.length > 0;
    if (hasMessages) {
      setTimeout(() => scrollToBottom(), 300);
    }
  }, [messages.length]);

  // エラー表示とクリア
  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  if (loading) {
    return (
      <div className={styles.chatContainer}>
        <div className={styles.loading}>
          <div className={styles.loadingSpinner}></div>
          <span>チャットを読み込み中...</span>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.chatContainer}>
      {/* エラー表示 */}
      {error && (
        <div className={`${styles.notification} ${styles.errorNotification}`}>
          <span>{error}</span>
          <button
            onClick={() => setError(null)}
            className={styles.notificationClose}
          >
            ×
          </button>
        </div>
      )}

      {/* スケジュール作成通知 */}
      {scheduleMessage && (
        <div className={`${styles.notification} ${styles.successNotification}`}>
          <span>{scheduleMessage}</span>
          <button
            onClick={() => setScheduleMessage(null)}
            className={styles.notificationClose}
          >
            ×
          </button>
        </div>
      )}

      {/* ヘッダー */}
      <div className={styles.chatHeader}>
        <div className={styles.headerIcon}>
          <MessageSquare />
        </div>
        <div>
          <h3 className={styles.headerTitle}>{groupName}</h3>
          <p className={styles.headerSubtitle}>グループチャット ・ {messages.length}件のメッセージ</p>
        </div>
      </div>

      {/* メッセージ一覧 */}
      <div className={styles.messagesContainer}>
        <MessageList
          messages={messages}
          groupId={groupId}
          onEditMessage={editMessage}
          onDeleteMessage={deleteMessage}
          onToggleReaction={toggleReaction}
          onScheduleCreate={handleScheduleCreate}
        />
        <div ref={messagesEndRef} />
      </div>

      {/* メッセージ入力 */}
      <div className={styles.inputContainer}>
        <MessageInput
          onSendMessage={sendMessage}
          onSageCommand={handleSageCommand}
          disabled={sending || sagePending}
          placeholder={`#general へメッセージを送信... (@sage で AI アシスタントを呼び出せます)`}
        />
        {sagePending && (
          <div className="mt-2 text-sm text-blue-600 flex items-center">
            <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-blue-600 mr-2"></div>
            🧙‍♂️ 賢者が考えています...
          </div>
        )}
      </div>
    </div>
  );
}
