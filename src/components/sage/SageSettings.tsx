'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Settings, Volume2, Bell, RefreshCw, Calendar, Mail, Users, MessageCircle } from 'lucide-react';
import VoiceToggle from './voice/VoiceToggle';
import VoiceCharacterSelector from './voice/VoiceCharacterSelector';
import { useUserSageSettings } from '@/hooks/useUserSageSettings';
import styles from './SageSettings.module.css';

export default function SageSettings() {
  const router = useRouter();
  const { settings, loading, error, updateSettings } = useUserSageSettings();
  const [activeTab, setActiveTab] = useState<'voice' | 'general' | 'notifications'>('voice');
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleVoiceToggle = async (enabled: boolean) => {
    if (!settings) return;

    setIsSaving(true);
    setSaveMessage(null);

    const success = await updateSettings({ voiceEnabled: enabled });
    
    if (success) {
      setSaveMessage({ type: 'success', text: '音声設定を更新しました' });
    } else {
      setSaveMessage({ type: 'error', text: '音声設定の更新に失敗しました' });
    }
    
    setIsSaving(false);
    
    // メッセージを3秒後に消去
    setTimeout(() => setSaveMessage(null), 3000);
  };

  const handleCharacterSelect = async (characterId: string) => {
    if (!settings) return;

    setIsSaving(true);
    setSaveMessage(null);

    const updates: Record<string, unknown> = { characterId };
    
    // 音声が無効で新しいキャラクターを選択した場合、自動的に有効にする
    if (!settings.voiceEnabled) {
      (updates as Record<string, unknown>).voiceEnabled = true;
    }

    const success = await updateSettings(updates);
    
    if (success) {
      setSaveMessage({ type: 'success', text: 'キャラクターを更新しました' });
    } else {
      setSaveMessage({ type: 'error', text: 'キャラクターの更新に失敗しました' });
    }
    
    setIsSaving(false);
    
    setTimeout(() => setSaveMessage(null), 3000);
  };

  const handleSpeedChange = async (speed: number) => {
    if (!settings) return;

    const success = await updateSettings({ voiceSpeed: speed });
    
    if (!success) {
      setSaveMessage({ type: 'error', text: '音声速度の更新に失敗しました' });
      setTimeout(() => setSaveMessage(null), 3000);
    }
  };

  const handleVolumeChange = async (volume: number) => {
    if (!settings) return;

    const success = await updateSettings({ volume });
    
    if (!success) {
      setSaveMessage({ type: 'error', text: '音量の更新に失敗しました' });
      setTimeout(() => setSaveMessage(null), 3000);
    }
  };

  if (loading) {
    return (
      <div className={styles.settingsContainer}>
        <div className={styles.loading}>
          <div className={styles.loadingSpinner} />
          <span>設定を読み込み中...</span>
        </div>
      </div>
    );
  }

  if (error || !settings) {
    return (
      <div className={styles.settingsContainer}>
        <div className={styles.error}>
          <span className={styles.errorIcon}>⚠️</span>
          <span>{error || '設定の読み込みに失敗しました'}</span>
        </div>
      </div>
    );
  }

  const quickActions = [
    {
      icon: <Mail className={styles.actionIcon} />,
      title: 'Gmail',
      description: 'メール確認とAI分析',
      href: '/mail',
      color: 'mail'
    },
    {
      icon: <Calendar className={styles.actionIcon} />,
      title: 'カレンダー',
      description: 'スケジュール管理',
      href: '/calendar',
      color: 'calendar'
    },
    {
      icon: <Users className={styles.actionIcon} />,
      title: 'グループ',
      description: 'チーム管理',
      href: '/groups',
      color: 'groups'
    },
    {
      icon: <MessageCircle className={styles.actionIcon} />,
      title: 'ダッシュボード',
      description: 'ホーム画面',
      href: '/',
      color: 'dashboard'
    }
  ];

  return (
    <div className={styles.settingsContainer}>
      {/* ヘッダー */}
      <div className={styles.header}>
        <div className={styles.headerContent}>
          <div className={styles.headerIcon}>
            <Settings className={styles.icon} />
          </div>
          <div>
            <h1 className={styles.title}>Sage設定</h1>
            <p className={styles.subtitle}>
              賢者の音声機能や動作を設定できます
            </p>
          </div>
        </div>

        {saveMessage && (
          <div className={`${styles.saveMessage} ${
            saveMessage.type === 'success' ? styles.success : styles.errorMessage
          }`}>
            {saveMessage.text}
          </div>
        )}
      </div>

      {/* ナビゲーションバー */}
      <div className={styles.navigationBar}>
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

      {/* タブナビゲーション */}
      <div className={styles.tabNavigation}>
        <button
          onClick={() => setActiveTab('voice')}
          className={`${styles.tabButton} ${activeTab === 'voice' ? styles.active : ''}`}
        >
          <Volume2 className={styles.tabIcon} />
          音声設定
        </button>
        <button
          onClick={() => setActiveTab('general')}
          className={`${styles.tabButton} ${activeTab === 'general' ? styles.active : ''}`}
        >
          <Settings className={styles.tabIcon} />
          一般設定
        </button>
        <button
          onClick={() => setActiveTab('notifications')}
          className={`${styles.tabButton} ${activeTab === 'notifications' ? styles.active : ''}`}
        >
          <Bell className={styles.tabIcon} />
          通知設定
        </button>
      </div>

      {/* タブコンテンツ */}
      <div className={styles.tabContent}>
        {activeTab === 'voice' && (
          <div className={styles.voiceSettings}>
            <VoiceToggle
              enabled={settings.voiceEnabled}
              onChange={handleVoiceToggle}
              disabled={isSaving}
              className={styles.settingSection}
            />

            <VoiceCharacterSelector
              selectedCharacterId={settings.characterId}
              onCharacterSelect={handleCharacterSelect}
              disabled={isSaving}
              className={styles.settingSection}
            />

            {settings.voiceEnabled && settings.characterId && (
              <div className={`${styles.settingSection} ${styles.voiceControls}`}>
                <h3 className={styles.sectionTitle}>音声パラメータ</h3>
                
                <div className={styles.controlGroup}>
                  <label className={styles.controlLabel}>
                    音声速度: {settings.voiceSpeed.toFixed(1)}x
                  </label>
                  <input
                    type="range"
                    min="0.5"
                    max="2.0"
                    step="0.1"
                    value={settings.voiceSpeed}
                    onChange={(e) => handleSpeedChange(parseFloat(e.target.value))}
                    disabled={isSaving}
                    className={styles.slider}
                  />
                  <div className={styles.sliderLabels}>
                    <span>遅い</span>
                    <span>普通</span>
                    <span>速い</span>
                  </div>
                </div>

                <div className={styles.controlGroup}>
                  <label className={styles.controlLabel}>
                    音量: {Math.round(settings.volume * 100)}%
                  </label>
                  <input
                    type="range"
                    min="0.0"
                    max="1.0"
                    step="0.1"
                    value={settings.volume}
                    onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                    disabled={isSaving}
                    className={styles.slider}
                  />
                  <div className={styles.sliderLabels}>
                    <span>小</span>
                    <span>中</span>
                    <span>大</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'general' && (
          <div className={styles.generalSettings}>
            <div className={styles.settingSection}>
              <h3 className={styles.sectionTitle}>一般設定</h3>
              <p className={styles.sectionDescription}>
                今後、Sageの動作や表示に関する設定項目を追加予定です。
              </p>
              
              <div className={styles.placeholderSetting}>
                <div className={styles.placeholderContent}>
                  <RefreshCw className={styles.placeholderIcon} />
                  <div>
                    <h4 className={styles.placeholderTitle}>AI応答モード</h4>
                    <p className={styles.placeholderDescription}>準備中</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'notifications' && (
          <div className={styles.notificationSettings}>
            <div className={styles.settingSection}>
              <h3 className={styles.sectionTitle}>通知設定</h3>
              <p className={styles.sectionDescription}>
                今後、Sageからの通知に関する設定項目を追加予定です。
              </p>
              
              <div className={styles.placeholderSetting}>
                <div className={styles.placeholderContent}>
                  <Bell className={styles.placeholderIcon} />
                  <div>
                    <h4 className={styles.placeholderTitle}>音声通知</h4>
                    <p className={styles.placeholderDescription}>準備中</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}