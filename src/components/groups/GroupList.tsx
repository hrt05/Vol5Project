'use client';

import React from 'react';
import { Users } from 'lucide-react';
import GroupCard from './GroupCard';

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

interface GroupListProps {
  groups: Group[];
  loading: boolean;
  selectedGroupId?: string;
  onGroupSelect?: (groupId: string) => void;
  onAddMember?: (groupId: string) => void;
}

const GroupList: React.FC<GroupListProps> = ({
  groups,
  loading,
  selectedGroupId,
  onGroupSelect,
  onAddMember
}) => {
  if (loading && groups.length === 0) {
    return (
      <div className="flex items-center justify-center p-4">
        <div className="text-gray-500">グループを読み込み中...</div>
      </div>
    );
  }

  if (groups.length === 0 && !loading) {
    return (
      <div className="text-center py-8 text-gray-500">
        <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
        <p>まだグループがありません</p>
        <p className="text-sm">新しいグループを作成してメンバーを招待しましょう</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <GroupCard
          key={group.id}
          group={group}
          isSelected={selectedGroupId === group.id}
          onSelect={onGroupSelect}
          onAddMember={onAddMember}
        />
      ))}
    </div>
  );
};

export default GroupList;