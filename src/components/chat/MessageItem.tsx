'use client';

import { useState, useRef, useEffect, type ReactElement } from 'react';
import { useSession } from 'next-auth/react';
import Image from 'next/image';
import EmojiReactions from './EmojiReactions';
import ScheduleProposalCard from './ScheduleProposalCard';
import VoiceMessagePlayer from './VoiceMessagePlayer';
import type { ScheduleProposal } from '@/services/sageService';
import { formatJSTTime } from '@/lib/timezone';
import styles from './ChatContainer.module.css';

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
  
  // 賢者メッセージの場合、メタデータからキャラクター画像を取得（フォールバック用）
  const sageCharacterImage = isSageMessage && message.metadata?.characterImage 
    ? message.metadata.characterImage as string 
    : null;
  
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
      className={`${styles.messageItem} ${isConsecutive ? styles.consecutive : styles.notConsecutive}`}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
    >
      <div className={`${styles.messageContainer} ${isCurrentUser ? styles.currentUser : ''}`}>
        {/* アバター */}
        <div className={`${styles.messageAvatar} ${isConsecutive ? styles.consecutive : ''} ${
          isSageMessage ? styles.sageUser : isCurrentUser ? styles.currentUserAvatar : styles.regularUser
        }`}>
          {(isSageMessage && sageCharacterImage) || message.user.image ? (
            <Image
              src={(isSageMessage && sageCharacterImage) || message.user.image || ''}
              alt={message.user.name}
              width={32}
              height={32}
              className={styles.avatarImage}
            />
          ) : (
            message.user.name.charAt(0).toUpperCase()
          )}
        </div>

        <div className={`${styles.messageContent} ${isCurrentUser ? styles.currentUser : ''}`}>
          {!isConsecutive && (
            <div className={`${styles.messageHeader} ${isCurrentUser ? styles.currentUser : ''}`}>
              <span className={`${styles.userName} ${isSageMessage ? styles.sageUser : ''}`}>
                {message.user.name}
              </span>
              <span className={styles.messageTime}>
                {formatTime(message.createdAt)}
                {message.isEdited && (
                  <span className={styles.editedLabel}>(編集済み)</span>
                )}
              </span>
            </div>
          )}

          <div className="relative">
            {isEditing ? (
              <div className={styles.editContainer}>
                <textarea
                  ref={editTextareaRef}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className={styles.editTextarea}
                  maxLength={2000}
                />
                <div className={styles.editActions}>
                  <button
                    onClick={handleSave}
                    disabled={!editContent.trim()}
                    className={`${styles.editButton} ${styles.save}`}
                  >
                    保存
                  </button>
                  <button
                    onClick={() => {
                      setEditContent(message.content);
                      onEditCancel();
                    }}
                    className={`${styles.editButton} ${styles.cancel}`}
                  >
                    キャンセル
                  </button>
                </div>
              </div>
            ) : (
              <div className={`${styles.messageBubble} ${
                isSageMessage ? styles.sageUser : isCurrentUser ? styles.currentUser : styles.regularUser
              }`}>
                {message.content.split('\n').map((line, index) => (
                  <span key={`${message.id}-line-${index}`}>
                    {line}
                    {index < message.content.split('\n').length - 1 && <br />}
                  </span>
                ))}
              </div>
            )}

            {!isEditing && showActions && (
              <div className={styles.messageActions}>
                <button
                  onClick={() => onToggleReaction('👍')}
                  className={styles.actionButton}
                  title="いいね"
                >
                  👍
                </button>
                <button
                  onClick={() => onToggleReaction('❤️')}
                  className={styles.actionButton}
                  title="ハート"
                >
                  ❤️
                </button>
                <button
                  onClick={() => onToggleReaction('😄')}
                  className={styles.actionButton}
                  title="笑顔"
                >
                  😄
                </button>
                
                {isCurrentUser && (
                  <>
                    {canEdit && (
                      <button
                        onClick={onEditStart}
                        className={styles.actionButton}
                        title="編集"
                      >
                        ✏️
                      </button>
                    )}
                    <button
                      onClick={onDelete}
                      className={`${styles.actionButton} ${styles.delete}`}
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
            <div className={`${styles.voicePlayer} ${isCurrentUser ? styles.currentUser : ''}`}>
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
            <div className={`${styles.scheduleProposals} ${isCurrentUser ? styles.currentUser : ''}`}>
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
            <div className={`${styles.reactions} ${isCurrentUser ? styles.currentUser : ''}`}>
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