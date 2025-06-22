'use client';

import React, { useState } from 'react';
import GroupSettingsModal from './GroupSettingsModal';

interface Group {
  id: string;
  name: string;
  description?: string;
  owner: {
    id: string;
    name: string;
    email: string;
  };
  members: Array<{
    id: string;
    role: string;
    user: {
      id: string;
      name: string;
      email: string;
    };
  }>;
  _count?: {
    events: number;
  };
}

interface GroupSettingsContainerProps {
  isOpen: boolean;
  onClose: () => void;
  group: Group | null;
}

const GroupSettingsContainer: React.FC<GroupSettingsContainerProps> = ({ 
  isOpen, 
  onClose, 
  group 
}) => {
  const [loading, setLoading] = useState(false);

  const handleUpdateGroup = async (data: { name: string; description: string }) => {
    if (!group) return;
    
    setLoading(true);
    try {
      const response = await fetch(`/api/groups/${group.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (response.ok) {
        alert('グループを更新しました');
        onClose();
        // ページをリロードしてグループリストを更新
        window.location.reload();
      } else {
        const errorData = await response.json();
        alert(errorData.error || 'グループの更新に失敗しました');
      }
    } catch {
      alert('グループの更新中にエラーが発生しました');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteGroup = async (groupId: string) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/groups/${groupId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        alert('グループを削除しました');
        onClose();
        // ページをリロードしてグループリストを更新
        window.location.reload();
      } else {
        const errorData = await response.json();
        alert(errorData.error || 'グループの削除に失敗しました');
      }
    } catch {
      alert('グループの削除中にエラーが発生しました');
    } finally {
      setLoading(false);
    }
  };

  return (
    <GroupSettingsModal
      isOpen={isOpen}
      onClose={onClose}
      group={group}
      onUpdateGroup={handleUpdateGroup}
      onDeleteGroup={handleDeleteGroup}
      loading={loading}
    />
  );
};

export default GroupSettingsContainer;