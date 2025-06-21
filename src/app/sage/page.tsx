'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Settings, Volume2, Mic, Save } from 'lucide-react';
import styles from './sage.module.css';

interface VoiceSettings {
  language: string;
  voice: string;
  speed: number;
  pitch: number;
  volume: number;
}

export default function SagePage() {
  const { status } = useSession();
  const router = useRouter();
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>({
    language: 'ja-JP',
    voice: 'ja-JP-Standard-A',
    speed: 1.0,
    pitch: 0,
    volume: 0.8
  });
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  // 認証チェック
  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/?error=authentication_required');
    }
  }, [status, router]);

  // 利用可能な音声を取得
  useEffect(() => {
    const loadVoices = () => {
      const voices = speechSynthesis.getVoices();
      setAvailableVoices(voices);
    };

    loadVoices();
    speechSynthesis.addEventListener('voiceschanged', loadVoices);

    return () => {
      speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, []);

  // ホームに戻る
  const handleBackToHome = () => {
    router.push('/');
  };

  // 音声設定の更新
  const updateVoiceSetting = (key: keyof VoiceSettings, value: string | number) => {
    setVoiceSettings(prev => ({
      ...prev,
      [key]: value
    }));
  };

  // 音声テスト
  const testVoice = () => {
    const utterance = new SpeechSynthesisUtterance('こんにちは。これは音声テストです。');
    const selectedVoice = availableVoices.find(voice => voice.name === voiceSettings.voice);
    
    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }
    utterance.rate = voiceSettings.speed;
    utterance.pitch = voiceSettings.pitch;
    utterance.volume = voiceSettings.volume;
    
    speechSynthesis.speak(utterance);
  };

  // 設定保存
  const saveSettings = async () => {
    setIsSaving(true);
    try {
      // ローカルストレージに保存
      localStorage.setItem('sageVoiceSettings', JSON.stringify(voiceSettings));
      setSaveMessage('設定が保存されました！');
      setTimeout(() => setSaveMessage(''), 3000);
    } catch {
      setSaveMessage('設定の保存に失敗しました');
      setTimeout(() => setSaveMessage(''), 3000);
    } finally {
      setIsSaving(false);
    }
  };

  // 設定読み込み
  useEffect(() => {
    const saved = localStorage.getItem('sageVoiceSettings');
    if (saved) {
      try {
        setVoiceSettings(JSON.parse(saved));
      } catch (error) {
        console.error('設定の読み込みに失敗:', error);
      }
    }
  }, []);

  // ローディング中の表示
  if (status === 'loading') {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.spinner}></div>
        <p>認証情報を確認中...</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <button onClick={handleBackToHome} className={styles.backButton}>
          ← ホームに戻る
        </button>
        <h1 className={styles.title}>
          <Settings className={styles.titleIcon} />
          賢者の設定
        </h1>
        <p className={styles.subtitle}>音声設定とサービス設定を管理します</p>
      </div>

      {saveMessage && (
        <div className={`${styles.message} ${saveMessage.includes('失敗') ? styles.error : styles.success}`}>
          {saveMessage}
        </div>
      )}

      <div className={styles.content}>
        {/* 音声設定セクション */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>
            <Volume2 className={styles.sectionIcon} />
            音声設定
          </h2>
          
          <div className={styles.settingGrid}>
            {/* 言語選択 */}
            <div className={styles.settingItem}>
              <label className={styles.label}>言語</label>
              <select
                value={voiceSettings.language}
                onChange={(e) => updateVoiceSetting('language', e.target.value)}
                className={styles.select}
              >
                <option value="ja-JP">日本語</option>
                <option value="en-US">English (US)</option>
                <option value="en-GB">English (UK)</option>
              </select>
            </div>

            {/* 音声選択 */}
            <div className={styles.settingItem}>
              <label className={styles.label}>音声</label>
              <select
                value={voiceSettings.voice}
                onChange={(e) => updateVoiceSetting('voice', e.target.value)}
                className={styles.select}
              >
                {availableVoices
                  .filter(voice => voice.lang.startsWith(voiceSettings.language))
                  .map((voice) => (
                    <option key={voice.name} value={voice.name}>
                      {voice.name}
                    </option>
                  ))}
              </select>
            </div>

            {/* 速度調整 */}
            <div className={styles.settingItem}>
              <label className={styles.label}>速度: {voiceSettings.speed}</label>
              <input
                type="range"
                min="0.5"
                max="2.0"
                step="0.1"
                value={voiceSettings.speed}
                onChange={(e) => updateVoiceSetting('speed', parseFloat(e.target.value))}
                className={styles.slider}
              />
            </div>

            {/* ピッチ調整 */}
            <div className={styles.settingItem}>
              <label className={styles.label}>ピッチ: {voiceSettings.pitch}</label>
              <input
                type="range"
                min="-1"
                max="1"
                step="0.1"
                value={voiceSettings.pitch}
                onChange={(e) => updateVoiceSetting('pitch', parseFloat(e.target.value))}
                className={styles.slider}
              />
            </div>

            {/* 音量調整 */}
            <div className={styles.settingItem}>
              <label className={styles.label}>音量: {Math.round(voiceSettings.volume * 100)}%</label>
              <input
                type="range"
                min="0"
                max="1"
                step="0.1"
                value={voiceSettings.volume}
                onChange={(e) => updateVoiceSetting('volume', parseFloat(e.target.value))}
                className={styles.slider}
              />
            </div>
          </div>

          <div className={styles.buttonGroup}>
            <button onClick={testVoice} className={styles.testButton}>
              <Mic className={styles.buttonIcon} />
              音声テスト
            </button>
            <button 
              onClick={saveSettings} 
              disabled={isSaving}
              className={styles.saveButton}
            >
              <Save className={styles.buttonIcon} />
              {isSaving ? '保存中...' : '設定を保存'}
            </button>
          </div>
        </section>

        {/* サービス設定セクション */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>
            <Settings className={styles.sectionIcon} />
            サービス設定
          </h2>
          
          <div className={styles.serviceGrid}>
            <div className={styles.serviceItem}>
              <h3>通知設定</h3>
              <p>メールやカレンダーの通知設定を管理します</p>
              <button className={styles.configButton}>設定</button>
            </div>
            
            <div className={styles.serviceItem}>
              <h3>AI設定</h3>
              <p>Gemini AIの動作設定を管理します</p>
              <button className={styles.configButton}>設定</button>
            </div>
            
            <div className={styles.serviceItem}>
              <h3>データ同期</h3>
              <p>Google サービスとの同期設定を管理します</p>
              <button className={styles.configButton}>設定</button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}