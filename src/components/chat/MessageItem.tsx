'use client';

import { useState, useRef, useEffect, type ReactElement } from 'react';
import { useSession } from 'next-auth/react';
import EmojiReactions from './EmojiReactions';
import ScheduleProposalCard from './ScheduleProposalCard';
import VoiceMessagePlayer from './VoiceMessagePlayer';
import type { ScheduleProposal } from '@/services/sageService';
import { formatJSTTime } from '@/lib/timezone';

interface ChatMessage {
  id: string;
  content: string;
  messageType: string;
  metadata?: Record<string, unknown>;
  isEdited: boolean;
  editedAt?: string;
  createdAt: string;
  voiceUrl?: string;
  voiceContent?: string;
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
  groupId?: string;
  onEditStart: () => void;
  onEditCancel: () => void;
  onEditSave: (newContent: string) => void;
  onDelete: () => void;
  onToggleReaction: (emoji: string) => void;
  onScheduleCreate?: (success: boolean, message: string) => void;
}

export default function MessageItem({
  message,
  isConsecutive,
  isEditing,
  groupId,
  onEditStart,
  onEditCancel,
  onEditSave,
  onDelete,
  onToggleReaction,
  onScheduleCreate
}: MessageItemProps): ReactElement {
  const { data: session } = useSession();
  const [editContent, setEditContent] = useState(message.content);
  const [showActions, setShowActions] = useState(false);
  const editTextareaRef = useRef<HTMLTextAreaElement>(null);
  
  // 現在のユーザーがメッセージ作成者かチェック
  const isCurrentUser = session?.user?.email ? 
    message.user.id === session.user.id : false;

  // Sageメッセージかチェック（Sage AIユーザーのemailで判定）
  const isSageMessage = message.user.name === '🧙‍♂️ 賢者 (Sage)' || message.user.id === 'sage';
  
  // DEBUG: Log message data in MessageItem
  console.log('=== MESSAGE ITEM DEBUG ===');
  console.log('message ID:', message.id);
  console.log('message user:', message.user);
  console.log('message user ID:', message.user.id);
  console.log('message user name:', message.user.name);
  console.log('isSageMessage:', isSageMessage);
  console.log('message.voiceUrl:', message.voiceUrl);
  console.log('message.voiceContent:', message.voiceContent);
  console.log('========================');

  // 編集可能時間チェック（5分以内）
  const canEdit = isCurrentUser && (() => {
    const messageTime = new Date(message.createdAt);
    const now = new Date();
    const timeDiff = now.getTime() - messageTime.getTime();
    return timeDiff < 5 * 60 * 1000; // 5分
  })();

  // メッセージ時刻の表示（日本時間）
  const formatTime = (dateString: string) => {
    return formatJSTTime(dateString);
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

        <div className="flex-1 min-w-0">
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

          <div className="relative">
            {isEditing ? (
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
              <div className="bg-gray-50 rounded-lg px-3 py-2 text-sm text-gray-900">
                {message.content.split('\n').map((line, index) => (
                  <span key={`${message.id}-line-${index}`}>
                    {line}
                    {index < message.content.split('\n').length - 1 && <br />}
                  </span>
                ))}
              </div>
            )}

            {!isEditing && showActions && (
              <div className="absolute top-0 right-0 -mt-2 -mr-2 flex space-x-1 bg-white border border-gray-200 rounded-lg shadow-sm">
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

          {/* 音声プレイヤー - Sageメッセージで音声URLがある場合 */}
          {isSageMessage && message.voiceUrl && (
            <div className="mt-3">
              <VoiceMessagePlayer
                voiceUrl={message.voiceUrl}
                voiceContent={message.voiceContent}
                autoPlay={false}
              />
            </div>
          )}

          {message.messageType === 'schedule_proposal' && 
           message.metadata && 
           'proposals' in message.metadata &&
           Array.isArray(message.metadata.proposals) && 
           groupId ? (
            <div className="mt-3 space-y-2">
              {(message.metadata.proposals as ScheduleProposal[]).map((proposal, index) => (
                <ScheduleProposalCard
                  key={`${message.id}-proposal-${index}`}
                  proposal={proposal}
                  groupId={groupId}
                  onScheduleCreate={onScheduleCreate}
                />
              ))}
            </div>
          ) : null}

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