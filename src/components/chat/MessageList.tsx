'use client';

import { useState } from 'react';
import MessageItem from './MessageItem';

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

interface MessageListProps {
  messages: ChatMessage[];
  groupId?: string;
  onEditMessage: (messageId: string, newContent: string) => void;
  onDeleteMessage: (messageId: string) => void;
  onToggleReaction: (messageId: string, emoji: string) => void;
  onScheduleCreate?: (success: boolean, message: string) => void;
}

export default function MessageList({
  messages,
  groupId,
  onEditMessage,
  onDeleteMessage,
  onToggleReaction,
  onScheduleCreate
}: MessageListProps) {
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);

  // 日付によるメッセージのグループ化
  const groupedMessages = messages.reduce((groups: { [key: string]: ChatMessage[] }, message) => {
    const date = new Date(message.createdAt).toLocaleDateString('ja-JP', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'long'
    });
    
    if (!groups[date]) {
      groups[date] = [];
    }
    groups[date].push(message);
    return groups;
  }, {});

  // 連続する同一ユーザーのメッセージを検出
  const isConsecutiveMessage = (currentMessage: ChatMessage, prevMessage: ChatMessage | null): boolean => {
    if (!prevMessage) return false;
    
    const currentTime = new Date(currentMessage.createdAt);
    const prevTime = new Date(prevMessage.createdAt);
    const timeDiff = currentTime.getTime() - prevTime.getTime();
    
    // 同じユーザーで5分以内のメッセージは連続メッセージとして扱う
    return prevMessage.user.id === currentMessage.user.id && timeDiff < 5 * 60 * 1000;
  };

  const handleEditStart = (messageId: string) => {
    setEditingMessageId(messageId);
  };

  const handleEditCancel = () => {
    setEditingMessageId(null);
  };

  const handleEditSave = (messageId: string, newContent: string) => {
    onEditMessage(messageId, newContent);
    setEditingMessageId(null);
  };

  const handleDelete = (messageId: string) => {
    if (window.confirm('このメッセージを削除しますか？')) {
      onDeleteMessage(messageId);
    }
  };

  // デバッグ: 重複IDチェック
  const ids = messages.map(m => m.id);
  const duplicateIds = ids.filter((id, index) => ids.indexOf(id) !== index);
  if (duplicateIds.length > 0) {
    console.warn('MessageList: Found duplicate message IDs:', duplicateIds);
    console.warn('MessageList: All message IDs:', ids);
  }

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-gray-500">
        <div className="text-center">
          <div className="text-6xl mb-4">💬</div>
          <p className="text-lg mb-2">チャットを始めましょう！</p>
          <p className="text-sm">最初のメッセージを送信してください。</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {Object.entries(groupedMessages).map(([date, dayMessages]) => (
        <div key={date}>
          {/* 日付区切り */}
          <div className="flex items-center justify-center my-6">
            <div className="bg-gray-100 text-gray-600 text-xs px-3 py-1 rounded-full">
              {date}
            </div>
          </div>

          {/* その日のメッセージ */}
          {dayMessages.map((message, index) => {
            const prevMessage = index > 0 ? dayMessages[index - 1] : null;
            const isConsecutive = isConsecutiveMessage(message, prevMessage);

            return (
              <MessageItem
                key={message.id}
                message={message}
                isConsecutive={isConsecutive}
                isEditing={editingMessageId === message.id}
                groupId={groupId}
                onEditStart={() => handleEditStart(message.id)}
                onEditCancel={handleEditCancel}
                onEditSave={(newContent) => handleEditSave(message.id, newContent)}
                onDelete={() => handleDelete(message.id)}
                onToggleReaction={(emoji) => onToggleReaction(message.id, emoji)}
                onScheduleCreate={onScheduleCreate}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}