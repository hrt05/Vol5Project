'use client';

import { useState } from 'react';
import { Play, Pause } from 'lucide-react';
import styles from './SimpleVoicePlayer.module.css';

interface SimpleVoicePlayerProps {
  voiceUrl: string;
  className?: string;
}

export default function SimpleVoicePlayer({ 
  voiceUrl, 
  className = ''
}: SimpleVoicePlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
<<<<<<< Updated upstream
=======
  const audioRef = useRef<HTMLAudioElement | null>(null);
>>>>>>> Stashed changes

  // コンポーネント初期化時のログ
  console.log('🔊 [SimpleVoicePlayer] Component initialized with voiceUrl:', voiceUrl);

  const handlePlayPause = () => {
    console.log('🔊 [SimpleVoicePlayer] Play/pause clicked, voiceUrl:', voiceUrl);
    
    if (!voiceUrl) {
      console.error('🔊 [SimpleVoicePlayer] No voiceUrl provided');
      return;
    }

    if (isPlaying) {
      // 停止（Sageプレビューのパターン）
      setIsPlaying(false);
      return;
    }

    try {
      setIsLoading(true);
      
      // Sage設定画面と同じパターンで音声再生
      const audio = new Audio(voiceUrl);
      
      audio.onended = () => {
        setIsPlaying(false);
        setIsLoading(false);
      };
      
      audio.onerror = () => {
        console.error('🔊 [SimpleVoicePlayer] Audio playback error');
        setIsPlaying(false);
        setIsLoading(false);
      };
      
      // 即座に再生開始（Sageプレビューと同じ）
      audio.play()
        .then(() => {
          console.log('🔊 [SimpleVoicePlayer] Audio playing successfully');
          setIsPlaying(true);
          setIsLoading(false);
        })
        .catch((error) => {
          console.error('🔊 [SimpleVoicePlayer] Play failed:', error);
          setIsPlaying(false);
          setIsLoading(false);
        });
        
    } catch (error) {
      console.error('🔊 [SimpleVoicePlayer] Audio setup error:', error);
      setIsPlaying(false);
      setIsLoading(false);
    }
  };

  return (
    <span className={`${styles.simpleVoicePlayer} ${className}`}>
      <button
        onClick={handlePlayPause}
        disabled={isLoading}
        className={styles.playButton}
        title={isPlaying ? '停止' : '再生'}
      >
        {isLoading ? (
          <div className={styles.loadingSpinner} />
        ) : isPlaying ? (
          <Pause className={styles.icon} />
        ) : (
          <Play className={styles.icon} />
        )}
      </button>
    </span>
  );
}