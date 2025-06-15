"use client";

import { useState, useEffect } from 'react';
import styles from './Home.module.css';

interface VoiceActor {
  id: string;
  name: string;
  description?: string;
}

interface SpeechRequest {
  text: string;
  voice_actor_id: string;
  speed?: number;
  volume?: number;
  format?: string;
}

export default function Home() {
  const [voiceActors, setVoiceActors] = useState<VoiceActor[]>([]);
  const [selectedVoiceActor, setSelectedVoiceActor] = useState<string>('');
  const [text, setText] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isLoadingVoices, setIsLoadingVoices] = useState<boolean>(true);
  const [audioUrl, setAudioUrl] = useState<string>('');
  const [speed, setSpeed] = useState<number>(1.0);
  const [volume, setVolume] = useState<number>(1.0);
  const [error, setError] = useState<string>('');

  // 音声キャラクター一覧を取得
  useEffect(() => {
    fetchVoiceActors();
  }, []);

  const fetchVoiceActors = async () => {
    try {
      const response = await fetch('/api/voice-actors');
      
      if (response.ok) {
        const data = await response.json();
        setVoiceActors(data.voiceActors || []);
        if (data.voiceActors && data.voiceActors.length > 0) {
          setSelectedVoiceActor(data.voiceActors[0].id);
        }
      } else {
        const errorData = await response.json();
        setError(errorData.error || '音声キャラクターの取得に失敗しました');
        console.error('Failed to fetch voice actors:', errorData);
      }
    } catch (err) {
      console.error('Error fetching voice actors:', err);
      setError('音声キャラクターの取得に失敗しました');
    } finally {
      setIsLoadingVoices(false);
    }
  };

  const handleSpeak = async () => {
    if (!text.trim() || !selectedVoiceActor) {
      setError('テキストとキャラクターを選択してください');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const response = await fetch('/api/synthesize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: text.trim(),
          voice_actor_id: selectedVoiceActor,
          speed: speed.toString(),
        }),
      });

      if (response.ok) {
        const blob = await response.blob();
        
        // ブロブのサイズとタイプを確認
        console.log('Audio blob size:', blob.size, 'type:', blob.type);
        
        if (blob.size === 0) {
          setError('音声ファイルが空です');
          return;
        }
        
        // 前の音声URLがあれば削除
        if (audioUrl) {
          URL.revokeObjectURL(audioUrl);
          setAudioUrl(''); // 一度空にする
        }
        
        // 明示的にMIMEタイプを設定してブロブを作成
        const audioBlob = new Blob([blob], { type: 'audio/wav' });
        const url = URL.createObjectURL(audioBlob);
        
        // 少し遅延を入れて確実に更新
        setTimeout(() => {
          setAudioUrl(url);
        }, 50);
      } else {
        const errorData = await response.json().catch(() => ({}));
        setError(errorData.error || '音声合成に失敗しました');
        console.error('Speech synthesis failed:', errorData);
      }
    } catch (err) {
      console.error('Error during speech synthesis:', err);
      setError('音声合成に失敗しました');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePlayAudio = () => {
    if (audioUrl) {
      const audio = new Audio(audioUrl);
      
      // 音声の読み込み完了を待ってから再生
      audio.addEventListener('loadeddata', () => {
        console.log('Audio loaded, duration:', audio.duration);
        audio.play().catch((err) => {
          console.error('Error playing audio:', err);
          setError('音声の再生に失敗しました');
        });
      });
      
      audio.addEventListener('error', (e) => {
        console.error('Audio error:', e);
        setError('音声ファイルの読み込みに失敗しました');
      });
      
      // 音声を読み込み開始
      audio.load();
    }
  };

  // audioUrlが変更された時に音声プレイヤーを更新
  useEffect(() => {
    if (audioUrl) {
      // 少し遅延を入れて確実に更新
      setTimeout(() => {
        const audioElements = document.querySelectorAll('audio');
        audioElements.forEach(audio => {
          audio.load(); // 音声を再読み込み
        });
      }, 100);
    }
  }, [audioUrl]);

  // コンポーネントのクリーンアップ
  useEffect(() => {
    return () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1 className={styles.title}>にじボイス 音声合成</h1>
        <p className={styles.description}>
          キャラクターを選んでテキストを音声に変換しよう！
        </p>
      </header>

      <main className={styles.main}>
        {isLoadingVoices ? (
          <div className={styles.loading}>音声キャラクターを読み込み中...</div>
        ) : (
          <>
            <div className={styles.section}>
              <label className={styles.label}>
                キャラクター選択
              </label>
              <select
                value={selectedVoiceActor}
                onChange={(e) => setSelectedVoiceActor(e.target.value)}
                className={styles.select}
              >
                {voiceActors.length === 0 ? (
                  <option value="">キャラクターが見つかりません</option>
                ) : (
                  voiceActors.map((actor) => (
                    <option key={actor.id} value={actor.id}>
                      {actor.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className={styles.section}>
              <label className={styles.label}>
                読み上げテキスト
              </label>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="ここにテキストを入力してください..."
                className={styles.textarea}
                rows={4}
              />
            </div>

            <div className={styles.controls}>
              <div className={styles.controlGroup}>
                <label className={styles.label}>
                  速度: {speed.toFixed(1)}
                </label>
                <input
                  type="range"
                  min="0.5"
                  max="2.0"
                  step="0.1"
                  value={speed}
                  onChange={(e) => setSpeed(parseFloat(e.target.value))}
                  className={styles.slider}
                />
              </div>
            </div>

            <div className={styles.buttonGroup}>
              <button
                onClick={handleSpeak}
                disabled={isLoading || !text.trim() || !selectedVoiceActor}
                className={`${styles.button} ${styles.primaryButton}`}
              >
                {isLoading ? '生成中...' : '音声生成'}
              </button>

              {audioUrl && (
                <button
                  onClick={handlePlayAudio}
                  className={`${styles.button} ${styles.secondaryButton}`}
                >
                  再生
                </button>
              )}
            </div>

            {error && (
              <div className={styles.error}>
                {error}
              </div>
            )}

            {audioUrl && (
              <div className={styles.audioSection}>
                <audio 
                  key={audioUrl} // keyを追加してコンポーネントを強制的に再レンダリング
                  controls 
                  className={styles.audioPlayer}
                  preload="metadata"
                  onLoadedMetadata={(e) => {
                    const audio = e.target as HTMLAudioElement;
                    console.log('Audio metadata loaded, duration:', audio.duration);
                  }}
                  onError={(e) => {
                    console.error('Audio element error:', e);
                    setError('音声の読み込みに失敗しました');
                  }}
                >
                  <source src={audioUrl} type="audio/wav" />
                  <source src={audioUrl} type="audio/mpeg" />
                  お使いのブラウザは音声再生に対応していません。
                </audio>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}