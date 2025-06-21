'use client';

import { useState, useRef, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import EmojiReactions from './EmojiReactions';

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

interface MessageItemProps {
  message: ChatMessage;
  isConsecutive: boolean;
  isEditing: boolean;
  onEditStart: () => void;
  onEditCancel: () => void;
  onEditSave: (newContent: string) => void;
  onDelete: () => void;
  onToggleReaction: (emoji: string) => void;
}

export default function MessageItem({
  message,
  isConsecutive,
  isEditing,
  onEditStart,
  onEditCancel,
  onEditSave,
  onDelete,
  onToggleReaction
}: MessageItemProps) {
  const { data: session } = useSession();
  const [editContent, setEditContent] = useState(message.content);
  const [showActions, setShowActions] = useState(false);
  const editTextareaRef = useRef<HTMLTextAreaElement>(null);
  
  // 現在のユーザーがメッセージ作成者かチェック
  const isCurrentUser = session?.user?.email ? 
    message.user.id === session.user.id : false;

  // 編集可能時間チェック（5分以内）
  const canEdit = isCurrentUser && (() => {
    const messageTime = new Date(message.createdAt);
    const now = new Date();
    const timeDiff = now.getTime() - messageTime.getTime();
    return timeDiff < 5 * 60 * 1000; // 5分
  })();

  // メッセージ時刻の表示
  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString('ja-JP', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // 編集開始時にテキストエリアにフォーカス
  useEffect(() => {
    if (isEditing && editTextareaRef.current) {
      editTextareaRef.current.focus();
      editTextareaRef.current.setSelectionRange(
        editTextareaRef.current.value.length,
        editTextareaRef.current.value.length
      );
    }
  }, [isEditing]);

  // 編集保存
  const handleSave = () => {
    if (editContent.trim() && editContent.trim() !== message.content) {
      onEditSave(editContent.trim());
    } else {
      onEditCancel();
    }
  };

  // Enterキーでの保存（Shift+Enterで改行）
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSave();
    } else if (e.key === 'Escape') {
      setEditContent(message.content);
      onEditCancel();
    }
  };

  return (
    <div 
      className={`group relative ${isConsecutive ? 'mt-1' : 'mt-4'}`}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
    >
      <div className="flex items-start space-x-3">
        {/* アバター */}
        <div className={`flex-shrink-0 ${isConsecutive ? 'invisible' : ''}`}>
          {message.user.image ? (
            <div
              className="w-8 h-8 rounded-full bg-cover bg-center"
              style={{ backgroundImage: `url(${message.user.image})` }}
              title={message.user.name}
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white text-sm font-medium">
              {message.user.name.charAt(0).toUpperCase()}
            </div>
          )}
        </div>

        {/* メッセージ内容 */}
        <div className="flex-1 min-w-0">
          {/* ユーザー名と時刻 */}
          {!isConsecutive && (
            <div className="flex items-baseline space-x-2 mb-1">
              <span className="text-sm font-medium text-gray-900">
                {message.user.name}
              </span>
              <span className="text-xs text-gray-500">
                {formatTime(message.createdAt)}
                {message.isEdited && (
                  <span className="ml-1 text-gray-400">(編集済み)</span>
                )}
              </span>
            </div>
          )}

          {/* メッセージ本文 */}
          <div className="relative">
            {isEditing ? (
              // 編集モード
              <div className="space-y-2">
                <textarea
                  ref={editTextareaRef}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="w-full min-h-[60px] p-2 border border-gray-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  maxLength={2000}
                />
                <div className="flex space-x-2">
                  <button
                    onClick={handleSave}
                    disabled={!editContent.trim()}
                    className="px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    保存
                  </button>
                  <button
                    onClick={() => {
                      setEditContent(message.content);
                      onEditCancel();
                    }}
                    className="px-3 py-1 bg-gray-500 text-white text-sm rounded hover:bg-gray-600"
                  >
                    キャンセル
                  </button>
                </div>
              </div>
            ) : (
              // 表示モード
              <div className="bg-gray-50 rounded-lg px-3 py-2 text-sm text-gray-900">
                {message.content.split('\n').map((line, index) => (
                  <span key={index}>
                    {line}
                    {index < message.content.split('\n').length - 1 && <br />}
                  </span>
                ))}
              </div>
            )}

            {/* メッセージアクション */}
            {!isEditing && showActions && (
              <div className="absolute top-0 right-0 -mt-2 -mr-2 flex space-x-1 bg-white border border-gray-200 rounded-lg shadow-sm">
                {/* リアクションボタン */}
                <button
                  onClick={() => onToggleReaction('👍')}
                  className="p-1 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded text-sm"
                  title="いいね"
                >
                  👍
                </button>
                <button
                  onClick={() => onToggleReaction('❤️')}
                  className="p-1 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded text-sm"
                  title="ハート"
                >
                  ❤️
                </button>
                <button
                  onClick={() => onToggleReaction('😄')}
                  className="p-1 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded text-sm"
                  title="笑顔"
                >
                  😄
                </button>
                
                {/* 編集・削除ボタン（作成者のみ） */}
                {isCurrentUser && (
                  <>
                    {canEdit && (
                      <button
                        onClick={onEditStart}
                        className="p-1 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded text-xs"
                        title="編集"
                      >
                        ✏️
                      </button>
                    )}
                    <button
                      onClick={onDelete}
                      className="p-1 text-gray-500 hover:text-red-600 hover:bg-gray-100 rounded text-xs"
                      title="削除"
                    >
                      🗑️
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* リアクション表示 */}
          {message.reactions.length > 0 && (
            <div className="mt-2">
              <EmojiReactions
                reactions={message.reactions}
                onToggleReaction={onToggleReaction}
                currentUserId={session?.user?.id}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}