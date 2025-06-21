// src/components/AudioPlayer.tsx
import { useEffect } from 'react';
import styles from '../../app/schedule/Schedule.module.css';

interface AudioPlayerProps {
  audioUrl: string;
}

export default function AudioPlayer({ audioUrl }: AudioPlayerProps) {
  useEffect(() => {
    // コンポーネントのクリーンアップ
    return () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);

  return (
    <div className={styles.audioSection}>
      <h3 className={styles.sectionTitle}>🎤 音声案内</h3>
      <div className={styles.audioPlayerContainer}>
        <audio 
          key={audioUrl}
          controls 
          className={styles.audioPlayer}
          autoPlay
          onError={(e) => {
            console.error('Audio playback error:', e);
          }}
        >
          <source src={audioUrl} type="audio/wav" />
          <source src={audioUrl} type="audio/mpeg" />
          お使いのブラウザは音声再生に対応していません。
        </audio>
        <p className={styles.audioNote}>
          🔊 自動再生されない場合は、再生ボタンをクリックしてください
        </p>
      </div>
    </div>
  );
}