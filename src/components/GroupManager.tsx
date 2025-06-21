'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { Users, Plus } from 'lucide-react';
import InviteResultModal from './InviteResultModal';
import { GroupList, CreateGroupForm, AddMemberForm } from './groups';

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

interface GroupManagerProps {
  onGroupSelect?: (groupId: string) => void;
  selectedGroupId?: string;
}

const GroupManager: React.FC<GroupManagerProps> = ({ onGroupSelect, selectedGroupId }) => {
  const { status } = useSession();
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showAddMemberForm, setShowAddMemberForm] = useState(false);
  const [addMemberGroupId, setAddMemberGroupId] = useState('');
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteResults, setInviteResults] = useState<Array<{email: string; token: string; status: string}>>([]);
  const [currentGroupName, setCurrentGroupName] = useState('');

  useEffect(() => {
    if (status === 'authenticated') {
      fetchGroups();
    }
  }, [status]);

  const fetchGroups = async () => {
    try {
      const response = await fetch('/api/groups');
      if (response.ok) {
        const data = await response.json();
        setGroups(data.groups);
      } else {
        setError('グループの取得に失敗しました');
      }
    } catch {
      setError('グループの取得中にエラーが発生しました');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateGroup = async (data: {
    name: string;
    description: string;
    memberEmails: string[];
  }) => {
    setLoading(true);

    try {
      const memberEmails = data.memberEmails.filter(email => email.trim() !== '');
      
      const response = await fetch('/api/groups', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: data.name,
          description: data.description,
          memberEmails
        }),
      });

      if (response.ok) {
        const responseData = await response.json();
        setGroups([...groups, responseData.group]);
        
        // 招待結果を表示
        if (responseData.invites && responseData.invites.length > 0) {
          const successInvites = responseData.invites.filter((inv: {status: string}) => inv.status === 'invited');
          if (successInvites.length > 0) {
            setInviteResults(successInvites);
            setCurrentGroupName(responseData.group.name);
            setShowInviteModal(true);
          } else {
            alert('グループを作成しました');
          }
        } else {
          alert('グループを作成しました');
        }
        
        setShowCreateForm(false);
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'グループの作成に失敗しました');
      }
    } catch {
      setError('グループの作成中にエラーが発生しました');
    } finally {
      setLoading(false);
    }
  };


  const handleAddMember = async (data: {
    memberEmails: string[];
    role: string;
  }) => {
    setLoading(true);

    try {
      const memberEmails = data.memberEmails.filter(email => email.trim() !== '');
      
      const response = await fetch(`/api/groups/${addMemberGroupId}/members`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          memberEmails,
          role: data.role
        }),
      });

      if (response.ok) {
        const responseData = await response.json();
        console.log('メンバー追加APIレスポンス:', responseData);
        const successResults = responseData.results.filter((r: {status: string}) => r.status === 'invited');
        const successCount = successResults.length;
        console.log('招待成功結果:', successResults);
        
        // 招待URLを表示
        if (successCount > 0) {
          const selectedGroup = groups.find(g => g.id === addMemberGroupId);
          setInviteResults(successResults);
          setCurrentGroupName(selectedGroup?.name || 'グループ');
          setShowInviteModal(true);
        } else {
          alert('招待可能な新規メンバーがいませんでした');
        }
        
        setShowAddMemberForm(false);
        fetchGroups(); // グループ一覧を更新
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'メンバーの追加に失敗しました');
      }
    } catch {
      setError('メンバーの追加中にエラーが発生しました');
    } finally {
      setLoading(false);
    }
  };


  if (status === 'loading') {
    return (
      <div className="flex items-center justify-center p-4">
        <div className="text-gray-500">読み込み中...</div>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return (
      <div className="flex items-center justify-center p-4">
        <div className="text-gray-500">ログインが必要です</div>
      </div>
    );
  }

  if (loading && groups.length === 0) {
    return (
      <div className="flex items-center justify-center p-4">
        <div className="text-gray-500">グループを読み込み中...</div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <Users className="w-5 h-5" />
          グループ管理
        </h2>
        <button
          onClick={() => setShowCreateForm(true)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
        >
          <Plus className="w-4 h-4" />
          新規作成
        </button>
      </div>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      <CreateGroupForm
        isOpen={showCreateForm}
        onClose={() => setShowCreateForm(false)}
        onSubmit={handleCreateGroup}
        loading={loading}
      />

      <AddMemberForm
        isOpen={showAddMemberForm}
        onClose={() => setShowAddMemberForm(false)}
        onSubmit={handleAddMember}
        loading={loading}
      />

      <GroupList
        groups={groups}
        loading={loading}
        selectedGroupId={selectedGroupId}
        onGroupSelect={onGroupSelect}
        onAddMember={(groupId) => {
          setAddMemberGroupId(groupId);
          setShowAddMemberForm(true);
        }}
      />

      <InviteResultModal
        isOpen={showInviteModal}
        onClose={() => setShowInviteModal(false)}
        inviteResults={inviteResults}
        groupName={currentGroupName}
      />
    </div>
  );
};

export default GroupManager;