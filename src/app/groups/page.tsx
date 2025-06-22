'use client';

import React, { useState } from 'react';
import { Users, Calendar, Mail, Sparkles, TrendingUp, UserCheck, MessageSquare, Plus } from 'lucide-react';
import Link from 'next/link';
import GroupManager from '@/components/GroupManager';
import { GroupCalendarView } from '@/components/calendar';
import GroupEmailView from '@/components/groups/GroupEmailView';
import CreateGroupFormContainer from '@/components/groups/CreateGroupFormContainer';
import GroupSettingsContainer from '@/components/groups/GroupSettingsContainer';
import AddMemberFormContainer from '@/components/groups/AddMemberFormContainer';
import styles from './groups.module.css';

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

export default function GroupsPage() {
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
<<<<<<< HEAD
  const [activeTab, setActiveTab] = useState<'calendar' | 'emails'>('calendar');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [settingsGroup, setSettingsGroup] = useState<Group | null>(null);
  const [showAddMemberForm, setShowAddMemberForm] = useState(false);
  const [addMemberGroupId, setAddMemberGroupId] = useState('');

  const handleShowSettings = (group: Group) => {
    setSettingsGroup(group);
    setShowSettingsModal(true);
  };

  const handleAddMember = (groupId: string) => {
    setAddMemberGroupId(groupId);
    setShowAddMemberForm(true);
  };
=======
  const [activeTab, setActiveTab] = useState<'calendar' | 'emails' | 'chat'>('calendar');
>>>>>>> 5629574922e093019f76fb2ba98a1b47df8828ac

  return (
    <div className={styles.pageContainer}>
      {/* Modern Hero Section */}
      <div className={styles.heroSection}>
        <div className={styles.heroContent}>
          <div className={styles.heroText}>
            <div className={styles.heroIcon}>
              <Users className={styles.heroIconSvg} />
            </div>
            <h1 className={styles.heroTitle}>
              グループ管理
              <span className={styles.heroGradient}>プラットフォーム</span>
            </h1>
            <p className={styles.heroSubtitle}>
              みんなと一緒に、チームの力を最大限に引き出す
            </p>
            
            {/* Create Team Button */}
            <button
              onClick={() => setShowCreateForm(true)}
              className={styles.createTeamButton}
            >
              <Plus size={20} />
              新しいチームを作成
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className={styles.mainGrid}>
        {/* Sidebar - Group Manager */}
        <aside className={styles.sidebar}>
          <GroupManager
            onGroupSelect={setSelectedGroupId}
            selectedGroupId={selectedGroupId}
            onCreateGroup={() => setShowCreateForm(true)}
            onShowSettings={handleShowSettings}
            onAddMember={handleAddMember}
          />
        </aside>

        {/* Main Content Area */}
        <main className={styles.mainContent}>
          <div className={styles.contentWrapper}>
            {selectedGroupId ? (
<<<<<<< HEAD
              <>
                {/* Simple Tab Navigation */}
                <div className={styles.tabNavigation}>
                  <div className={styles.tabList}>
                    <button
                      onClick={() => setActiveTab('calendar')}
                      className={`${styles.tabButton} ${
                        activeTab === 'calendar' ? styles.tabActive : ''
                      }`}
                    >
                      <Calendar className={styles.tabIcon} />
                      <span className={styles.tabText}>カレンダー</span>
                    </button>
                    <button
                      onClick={() => setActiveTab('emails')}
                      className={`${styles.tabButton} ${
                        activeTab === 'emails' ? styles.tabActive : ''
                      }`}
                    >
                      <Mail className={styles.tabIcon} />
                      <span className={styles.tabText}>メール</span>
                    </button>
=======
              <div>
                {/* Tab Navigation */}
                <div className="bg-white rounded-lg shadow-md mb-4">
                  <div className="border-b border-gray-200">
                    <nav className="-mb-px flex">
                      <button
                        onClick={() => setActiveTab('calendar')}
                        className={`py-3 px-6 text-sm font-medium border-b-2 ${
                          activeTab === 'calendar'
                            ? 'border-blue-500 text-blue-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                        }`}
                      >
                        📅 カレンダー
                      </button>
                      <button
                        onClick={() => setActiveTab('emails')}
                        className={`py-3 px-6 text-sm font-medium border-b-2 ${
                          activeTab === 'emails'
                            ? 'border-blue-500 text-blue-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                        }`}
                      >
                        📧 メール
                      </button>
                      <button
                        onClick={() => setActiveTab('chat')}
                        className={`py-3 px-6 text-sm font-medium border-b-2 ${
                          activeTab === 'chat'
                            ? 'border-blue-500 text-blue-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                        }`}
                      >
                        💬 チャット
                      </button>
                    </nav>
>>>>>>> 5629574922e093019f76fb2ba98a1b47df8828ac
                  </div>
                </div>

                {/* Tab Content */}
<<<<<<< HEAD
                <div className={styles.tabContent}>
                  {activeTab === 'calendar' ? (
                    <GroupCalendarView
                      groupId={selectedGroupId}
                      startTime={new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()}
                      endTime={new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()}
                    />
                  ) : (
                    <GroupEmailView groupId={selectedGroupId} />
                  )}
                </div>
              </>
=======
                {activeTab === 'calendar' ? (
                  <GroupCalendarView
                    groupId={selectedGroupId}
                    startTime={new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()}
                    endTime={new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()}
                  />
                ) : activeTab === 'emails' ? (
                  <GroupEmailView groupId={selectedGroupId} />
                ) : (
                  <div className="bg-white rounded-lg shadow-md p-6">
                    <div className="text-center">
                      <div className="text-6xl mb-4">💬</div>
                      <h3 className="text-lg font-medium text-gray-900 mb-2">
                        グループチャット
                      </h3>
                      <p className="text-gray-600 mb-6">
                        グループメンバーとリアルタイムでコミュニケーションできます
                      </p>
                      <Link
                        href={`/groups/${selectedGroupId}/chat`}
                        className="inline-flex items-center px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                      >
                        <span className="mr-2">💬</span>
                        チャットを開く
                      </Link>
                    </div>
                  </div>
                )}
              </div>
>>>>>>> 5629574922e093019f76fb2ba98a1b47df8828ac
            ) : (
              <div className={styles.emptyState}>
                <div className={styles.emptyStateContent}>
                  <div className={styles.emptyIcon}>
                    <Users className={styles.emptyIconSvg} />
                  </div>
                  <h3 className={styles.emptyTitle}>チームを選択</h3>
                  <p className={styles.emptyDescription}>
                    左側からチームを選択してください
                  </p>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
      
      {/* Floating Create Group Form */}
      <CreateGroupFormContainer
        isOpen={showCreateForm}
        onClose={() => setShowCreateForm(false)}
      />
      
      {/* Floating Group Settings Modal */}
      <GroupSettingsContainer
        isOpen={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
        group={settingsGroup}
      />
      
      {/* Floating Add Member Form */}
      <AddMemberFormContainer
        isOpen={showAddMemberForm}
        onClose={() => setShowAddMemberForm(false)}
        groupId={addMemberGroupId}
      />
    </div>
  );
}