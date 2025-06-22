'use client';

import React, { useState } from 'react';
import { Users, Calendar, Mail, Sparkles, TrendingUp, UserCheck, MessageSquare, Plus } from 'lucide-react';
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
                  </div>
                </div>

                {/* Tab Content */}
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