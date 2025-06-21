'use client';

import React from 'react';
import { Users, Calendar, Mail, Settings, UserPlus } from 'lucide-react';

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

interface GroupCardProps {
  group: Group;
  isSelected?: boolean;
  onSelect?: (groupId: string) => void;
  onAddMember?: (groupId: string) => void;
}

const GroupCard: React.FC<GroupCardProps> = ({
  group,
  isSelected = false,
  onSelect,
  onAddMember
}) => {
  return (
    <div
      className={`border rounded-lg p-4 cursor-pointer transition-colors ${
        isSelected
          ? 'border-blue-500 bg-blue-50'
          : 'border-gray-200 hover:border-gray-300'
      }`}
      onClick={() => onSelect?.(group.id)}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <h3 className="font-medium text-gray-900">{group.name}</h3>
          {group.description && (
            <p className="text-sm text-gray-600 mt-1">{group.description}</p>
          )}
          <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
            <span className="flex items-center gap-1">
              <Users className="w-3 h-3" />
              {group.members.length} メンバー
            </span>
            <span className="flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {group._count?.events || 0} イベント
            </span>
            <span className="flex items-center gap-1">
              <Mail className="w-3 h-3" />
              作成者: {group.owner.name}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={(e) => {
              e.stopPropagation();
              onAddMember?.(group.id);
            }}
            className="p-1 text-blue-400 hover:text-blue-600" 
            title="メンバーを追加"
          >
            <UserPlus className="w-4 h-4" />
          </button>
          <button className="p-1 text-gray-400 hover:text-gray-600">
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default GroupCard;