'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Calendar, Mail, MessageSquare, Plus, Users, BarChart3, Settings, User, MessageCircle, ArrowLeft } from 'lucide-react';
import Image from 'next/image';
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

interface GroupStats {
  totalGroups: number;
  totalMembers: number;
  activeChats: number;
  sharedEvents: number;
}

export default function GroupsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [activeTab, setActiveTab] = useState<'calendar' | 'emails' | 'chat'>('calendar');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [settingsGroup, setSettingsGroup] = useState<Group | null>(null);
  const [showAddMemberForm, setShowAddMemberForm] = useState(false);
  const [addMemberGroupId, setAddMemberGroupId] = useState('');
  const [stats, setStats] = useState<GroupStats>({
    totalGroups: 0,
    totalMembers: 0,
    activeChats: 0,
    sharedEvents: 0
  });
  const [isLoading, setIsLoading] = useState(true);

  // 認証チェック
  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/?error=authentication_required');
    }
  }, [status, router]);

  // 統計データ取得
  useEffect(() => {
    if (status === 'authenticated' && session) {
      fetchGroupStats();
    }
  }, [session, status]);

  const fetchGroupStats = async () => {
    try {
      const response = await fetch('/api/groups');
      if (response.ok) {
        const data = await response.json();
        const groups = data.groups || [];
        
        const totalMembers = groups.reduce((acc: number, group: Group) => 
          acc + (group.members?.length || 0), 0
        );
        const sharedEvents = groups.reduce((acc: number, group: Group) => 
          acc + (group._count?.events || 0), 0
        );

        setStats({
          totalGroups: groups.length,
          totalMembers,
          activeChats: groups.length, // チャット数はグループ数と同じとして仮設定
          sharedEvents
        });
      }
    } catch (error) {
      console.error('Group stats fetch error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleBackToHome = () => {
    router.push('/');
  };

  const handleShowSettings = (group: Group) => {
    setSettingsGroup(group);
    setShowSettingsModal(true);
  };

  const handleAddMember = (groupId: string) => {
    setAddMemberGroupId(groupId);
    setShowAddMemberForm(true);
  };

  const quickActions = [
    {
      icon: <Mail className={styles.actionIcon} />,
      title: 'Gmail',
      href: '/mail',
    },
    {
      icon: <Calendar className={styles.actionIcon} />,
      title: 'カレンダー',
      href: '/calendar',
    },
    {
      icon: <MessageCircle className={styles.actionIcon} />,
      title: 'Sage AI',
      href: '/sage',
    }
  ];

  const statCards = [
    {
      icon: <Users className={styles.statIcon} />,
      title: 'グループ数',
      value: stats.totalGroups,
    },
    {
      icon: <User className={styles.statIcon} />,
      title: 'メンバー数',
      value: stats.totalMembers,
    },
    {
      icon: <MessageSquare className={styles.statIcon} />,
      title: 'アクティブチャット',
      value: stats.activeChats,
    },
    {
      icon: <Calendar className={styles.statIcon} />,
      title: '共有予定',
      value: stats.sharedEvents,
    }
  ];

  if (status === 'loading' || isLoading) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.spinner}></div>
        <p>読み込み中...</p>
      </div>
    );
  }

  if (!session) {
    return null;
  }

  return (
    <div className={styles.dashboard}>
      {/* ヘッダー */}
      <div className={styles.header}>
        <div className={styles.headerContent}>
          <button onClick={handleBackToHome} className={styles.backButton}>
            <ArrowLeft style={{ width: '16px', height: '16px' }} />
            ダッシュボード
          </button>
          <div className={styles.userInfo}>
            <div className={styles.avatar}>
              {session.user?.image ? (
                <Image src={session.user.image} alt="プロフィール" className={styles.avatarImage} width={40} height={40} />
              ) : (
                <User className={styles.avatarIcon} />
              )}
            </div>
            <div className={styles.userText}>
              <h1 className={styles.welcomeText}>グループ管理</h1>
              <p className={styles.userName}>{session.user?.name}</p>
            </div>
          </div>
          <button className={styles.settingsButton}>
            <Settings className={styles.settingsIcon} />
          </button>
        </div>
      </div>

      {/* ナビゲーションバー */}
      <div className={styles.navigationBar}>
        <div className={styles.activeNavItem}>
          <Users className={styles.navIcon} />
          <span className={styles.navText}>グループ</span>
        </div>
        {quickActions.map((action, index) => (
          <button
            key={index}
            className={styles.navButton}
            onClick={() => router.push(action.href)}
          >
            {action.icon}
            <span className={styles.navButtonText}>{action.title}</span>
          </button>
        ))}
      </div>

      {/* 統計カード */}
      <div className={styles.compactStatsGrid}>
        {statCards.map((stat, index) => (
          <div key={index} className={styles.compactStatCard}>
            <div className={styles.compactStatIcon}>
              {stat.icon}
            </div>
            <div className={styles.compactStatContent}>
              <div className={styles.compactStatValue}>{stat.value}</div>
              <div className={styles.compactStatTitle}>{stat.title}</div>
            </div>
          </div>
        ))}
      </div>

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
        <div className={styles.contentSections}>
          <div className={styles.section}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>
                <Users className={styles.sectionIcon} />
                グループ管理
              </h2>
              <button
                onClick={() => setShowCreateForm(true)}
                className={styles.createButton}
              >
                <Plus className={styles.createButtonIcon} />
                新しいグループを作成
              </button>
            </div>
            <div style={{ padding: '2rem' }}>
              <GroupManager
                onGroupSelect={setSelectedGroup}
                onShowSettings={handleShowSettings}
                onAddMember={handleAddMember}
              />
            </div>
          </div>
        </div>
      )}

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