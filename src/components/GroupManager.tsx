'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { Users, Plus, Settings, Calendar, Mail, UserPlus } from 'lucide-react';
import InviteResultModal from './InviteResultModal';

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
  const [createForm, setCreateForm] = useState({
    name: '',
    description: '',
    memberEmails: ['']
  });
  const [showAddMemberForm, setShowAddMemberForm] = useState(false);
  const [addMemberGroupId, setAddMemberGroupId] = useState('');
  const [addMemberForm, setAddMemberForm] = useState({
    memberEmails: [''],
    role: 'member'
  });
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

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const memberEmails = createForm.memberEmails.filter(email => email.trim() !== '');
      
      const response = await fetch('/api/groups', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: createForm.name,
          description: createForm.description,
          memberEmails
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setGroups([...groups, data.group]);
        
        // 招待結果を表示
        if (data.invites && data.invites.length > 0) {
          const successInvites = data.invites.filter((inv: {status: string}) => inv.status === 'invited');
          if (successInvites.length > 0) {
            setInviteResults(successInvites);
            setCurrentGroupName(data.group.name);
            setShowInviteModal(true);
          } else {
            alert('グループを作成しました');
          }
        } else {
          alert('グループを作成しました');
        }
        
        setShowCreateForm(false);
        setCreateForm({ name: '', description: '', memberEmails: [''] });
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

  const addEmailField = () => {
    setCreateForm({
      ...createForm,
      memberEmails: [...createForm.memberEmails, '']
    });
  };

  const updateEmailField = (index: number, value: string) => {
    const newEmails = [...createForm.memberEmails];
    newEmails[index] = value;
    setCreateForm({
      ...createForm,
      memberEmails: newEmails
    });
  };

  const removeEmailField = (index: number) => {
    if (createForm.memberEmails.length > 1) {
      const newEmails = createForm.memberEmails.filter((_, i) => i !== index);
      setCreateForm({
        ...createForm,
        memberEmails: newEmails
      });
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const memberEmails = addMemberForm.memberEmails.filter(email => email.trim() !== '');
      
      const response = await fetch(`/api/groups/${addMemberGroupId}/members`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          memberEmails,
          role: addMemberForm.role
        }),
      });

      if (response.ok) {
        const data = await response.json();
        console.log('メンバー追加APIレスポンス:', data);
        const successResults = data.results.filter((r: {status: string}) => r.status === 'invited');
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
        setAddMemberForm({ memberEmails: [''], role: 'member' });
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

  const addMemberEmailField = () => {
    setAddMemberForm({
      ...addMemberForm,
      memberEmails: [...addMemberForm.memberEmails, '']
    });
  };

  const updateMemberEmailField = (index: number, value: string) => {
    const newEmails = [...addMemberForm.memberEmails];
    newEmails[index] = value;
    setAddMemberForm({
      ...addMemberForm,
      memberEmails: newEmails
    });
  };

  const removeMemberEmailField = (index: number) => {
    if (addMemberForm.memberEmails.length > 1) {
      const newEmails = addMemberForm.memberEmails.filter((_, i) => i !== index);
      setAddMemberForm({
        ...addMemberForm,
        memberEmails: newEmails
      });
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

      {showCreateForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">新しいグループを作成</h3>
            <form onSubmit={handleCreateGroup}>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  グループ名 *
                </label>
                <input
                  type="text"
                  value={createForm.name}
                  onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  説明
                </label>
                <textarea
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={3}
                />
              </div>

              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  メンバーのメールアドレス
                </label>
                {createForm.memberEmails.map((email, index) => (
                  <div key={index} className="flex gap-2 mb-2">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => updateEmailField(index, e.target.value)}
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="member@example.com"
                    />
                    {createForm.memberEmails.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeEmailField(index)}
                        className="px-2 py-2 text-red-500 hover:text-red-700"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={addEmailField}
                  className="flex items-center gap-1 text-sm text-blue-500 hover:text-blue-700"
                >
                  <Plus className="w-3 h-3" />
                  メールアドレスを追加
                </button>
              </div>

              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="px-4 py-2 text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 disabled:opacity-50"
                >
                  作成
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAddMemberForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">メンバーを追加</h3>
            <form onSubmit={handleAddMember}>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  権限
                </label>
                <select
                  value={addMemberForm.role}
                  onChange={(e) => setAddMemberForm({ ...addMemberForm, role: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="member">メンバー</option>
                  <option value="admin">管理者</option>
                </select>
              </div>

              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  メンバーのメールアドレス
                </label>
                {addMemberForm.memberEmails.map((email, index) => (
                  <div key={index} className="flex gap-2 mb-2">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => updateMemberEmailField(index, e.target.value)}
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="member@example.com"
                    />
                    {addMemberForm.memberEmails.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeMemberEmailField(index)}
                        className="px-2 py-2 text-red-500 hover:text-red-700"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={addMemberEmailField}
                  className="flex items-center gap-1 text-sm text-blue-500 hover:text-blue-700"
                >
                  <Plus className="w-3 h-3" />
                  メールアドレスを追加
                </button>
              </div>

              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setShowAddMemberForm(false)}
                  className="px-4 py-2 text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 disabled:opacity-50"
                >
                  招待送信
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {groups.map((group) => (
          <div
            key={group.id}
            className={`border rounded-lg p-4 cursor-pointer transition-colors ${
              selectedGroupId === group.id
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-200 hover:border-gray-300'
            }`}
            onClick={() => onGroupSelect?.(group.id)}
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
                  onClick={() => {
                    setAddMemberGroupId(group.id);
                    setShowAddMemberForm(true);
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
        ))}

        {groups.length === 0 && !loading && (
          <div className="text-center py-8 text-gray-500">
            <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>まだグループがありません</p>
            <p className="text-sm">新しいグループを作成してメンバーを招待しましょう</p>
          </div>
        )}
      </div>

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