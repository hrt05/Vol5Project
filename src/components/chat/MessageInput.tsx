'use client';

import { useState, useRef, useEffect } from 'react';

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
    <div className="flex items-end space-x-3">
      {/* メッセージ入力エリア */}
      <div className="flex-1 relative">
        <textarea
          ref={textareaRef}
          value={message}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onCompositionStart={handleCompositionStart}
          onCompositionEnd={handleCompositionEnd}
          placeholder={placeholder}
          disabled={disabled}
          className="w-full min-h-[44px] max-h-[120px] px-4 py-3 pr-12 border border-gray-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed"
          maxLength={2000}
          rows={1}
        />
        
        {/* 文字数表示 */}
        <div className="absolute bottom-2 right-2 text-xs text-gray-400">
          {message.length}/2000
        </div>
      </div>

      {/* 追加機能ボタン群 */}
      <div className="flex items-center space-x-2">
        {/* スタンプボタン */}
        <button
          type="button"
          disabled={disabled}
          className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          title="スタンプ"
        >
          😊
        </button>

        {/* 日程調整ボタン */}
        <button
          type="button"
          disabled={disabled}
          className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          title="日程調整"
        >
          📅
        </button>

        {/* 送信ボタン */}
        <button
          onClick={handleSend}
          disabled={disabled || !message.trim() || isComposing}
          className={`p-2 rounded-lg transition-colors ${
            disabled || !message.trim() || isComposing
              ? 'text-gray-400 cursor-not-allowed'
              : 'text-white bg-blue-600 hover:bg-blue-700'
          }`}
          title="送信"
        >
          {disabled ? (
            <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-600 rounded-full animate-spin"></div>
          ) : (
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
              />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}