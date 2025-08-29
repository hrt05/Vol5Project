'use client';

import React, { useState } from 'react';
import { Users, Calendar, Mail, MessageSquare, Plus } from 'lucide-react';
import GroupManager from '@/components/GroupManager';
import { GroupCalendarView } from '@/components/calendar';
import GroupEmailView from '@/components/groups/GroupEmailView';
import ChatContainer from '@/components/chat/ChatContainer';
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
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [activeTab, setActiveTab] = useState<'calendar' | 'emails' | 'chat'>('calendar');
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
              <span className={styles.heroSubtitle}>
                チームコラボレーション
              </span>
            </h1>
            <p className={styles.heroDescription}>
              グループメンバーとカレンダーやメールを共有し、効率的にコラボレーションしましょう。
            </p>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className={styles.mainContent}>
        <div className={styles.contentWrapper}>
          {selectedGroup ? (
            <>
              {/* Tab Navigation */}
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
                  <button
                    onClick={() => setActiveTab('chat')}
                    className={`${styles.tabButton} ${
                      activeTab === 'chat' ? styles.tabActive : ''
                    }`}
                  >
                    <MessageSquare className={styles.tabIcon} />
                    <span className={styles.tabText}>チャット</span>
                  </button>
                </div>
              </div>

              {/* Tab Content */}
              <div className={styles.tabContent}>
                {activeTab === 'calendar' && (
                  <GroupCalendarView groupId={selectedGroup.id} />
                )}
                {activeTab === 'emails' && (
                  <GroupEmailView groupId={selectedGroup.id} />
                )}
                {activeTab === 'chat' && (
                  <ChatContainer groupId={selectedGroup.id} groupName={selectedGroup.name} />
                )}
              </div>
            </>
          ) : (
            <>
              {/* Group Selection */}
              <div className={styles.groupSelection}>
                <div className={styles.groupSelectionHeader}>
                  <div>
                    <h2 className={styles.sectionTitle}>グループを選択</h2>
                    <p className={styles.sectionDescription}>
                      管理するグループを選択してください
                    </p>
                  </div>
                  <button
                    onClick={() => setShowCreateForm(true)}
                    className={styles.createButton}
                  >
                    <Plus className={styles.createButtonIcon} />
                    新しいグループを作成
                  </button>
                </div>
                
                <GroupManager
                  onGroupSelect={setSelectedGroup}
                  onShowSettings={handleShowSettings}
                  onAddMember={handleAddMember}
                />
              </div>
            </>
          )}
        </div>
      </main>

      {/* Modals */}
      <CreateGroupFormContainer
        isOpen={showCreateForm}
        onClose={() => setShowCreateForm(false)}
      />

      {showSettingsModal && settingsGroup && (
        <GroupSettingsContainer
          isOpen={showSettingsModal}
          onClose={() => setShowSettingsModal(false)}
          group={settingsGroup}
        />
      )}

      <AddMemberFormContainer
        isOpen={showAddMemberForm}
        onClose={() => setShowAddMemberForm(false)}
        groupId={addMemberGroupId}
      />
    </div>
  );
}