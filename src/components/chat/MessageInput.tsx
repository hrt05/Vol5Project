'use client';

import { useState, useRef, useEffect } from 'react';
import { Send } from 'lucide-react';
import styles from './ChatContainer.module.css';

interface MessageInputProps {
  onSendMessage: (content: string, messageType?: string, metadata?: Record<string, unknown>) => void;
  onSageCommand?: (query: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

export default function MessageInput({ 
  onSendMessage, 
  onSageCommand,
  disabled = false, 
  placeholder = "メッセージを入力..." 
}: MessageInputProps) {
  const [message, setMessage] = useState('');
  const [isComposing, setIsComposing] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // テキストエリアの高さを自動調整
  const adjustTextareaHeight = () => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`;
    }
  };

  // メッセージ送信
  const handleSend = () => {
    if (message.trim() && !disabled && !isComposing) {
      // @sage コマンドをチェック
      if (message.trim().startsWith('@sage ') && onSageCommand) {
        const query = message.trim().substring(6).trim();
        if (query) {
          onSageCommand(query);
        } else {
          onSendMessage('⚠️ @sage の後に質問を入力してください。例: @sage 来週の会議はいつですか？');
        }
      } else {
        onSendMessage(message.trim());
      }
      
      setMessage('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
  };

  // Enterキーでの送信（Shift+Enterで改行）
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && !isComposing) {
      e.preventDefault();
      handleSend();
    }
  };

  // テキスト変更時の処理
  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setMessage(e.target.value);
    adjustTextareaHeight();
  };

  // 日本語入力の開始/終了を検知
  const handleCompositionStart = () => setIsComposing(true);
  const handleCompositionEnd = () => setIsComposing(false);

  // 初期化時にテキストエリアの高さを設定
  useEffect(() => {
    adjustTextareaHeight();
  }, []);

  return (
    <div className={styles.inputWrapper}>
      <textarea
        ref={textareaRef}
        value={message}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onCompositionStart={handleCompositionStart}
        onCompositionEnd={handleCompositionEnd}
        placeholder={placeholder}
        disabled={disabled}
        className={styles.messageInput}
        maxLength={2000}
        rows={1}
      />
      
      <button
        type="button"
        onClick={handleSend}
        disabled={disabled || !message.trim() || isComposing}
        className={styles.sendButton}
        title="送信"
      >
        <Send className={styles.sendIcon} />
        送信
      </button>
    </div>
  );
}