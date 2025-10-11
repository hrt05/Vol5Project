'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Play, Pause, Volume2, VolumeX } from 'lucide-react';
import styles from './VoiceMessagePlayer.module.css';

interface VoiceMessagePlayerProps {
  voiceUrl: string;
  voiceContent?: string;
  autoPlay?: boolean;
  className?: string;
}

export default function VoiceMessagePlayer({ 
  voiceUrl, 
  voiceContent,
  autoPlay = false,
  className = ''
}: VoiceMessagePlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [duration, setDuration] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isMuted, setIsMuted] = useState(false);
  
  const audioRef = useRef<HTMLAudioElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  
  // Voice player initialization
  console.log('🔊 [VoiceMessagePlayer] Initialized with URL:', voiceUrl);

  const handlePlayClick = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;

    try {
      if (isPlaying) {
        audio.pause();
      } else {
        setIsLoading(true);
        await audio.play();
      }
    } catch (error) {
      console.error('Play error:', error);
      setError('音声の再生に失敗しました');
      setIsLoading(false);
    }
  }, [isPlaying]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleLoadedMetadata = () => {
      setDuration(audio.duration);
      setError(null);
    };

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
    };

    const handleEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };

    const handlePlay = () => {
      setIsPlaying(true);
      setIsLoading(false);
    };

    const handlePause = () => {
      setIsPlaying(false);
    };

    const handleError = () => {
      console.error('🔊 [VoiceMessagePlayer] Audio error');
      setError('音声の再生に失敗しました');
      setIsLoading(false);
      setIsPlaying(false);
    };

    const handleLoadStart = () => {
      setIsLoading(true);
      setError(null);
    };

    const handleCanPlay = () => {
      setIsLoading(false);
      if (autoPlay && !isPlaying) {
        handlePlayClick();
      }
    };

    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('error', handleError);
    audio.addEventListener('loadstart', handleLoadStart);
    audio.addEventListener('canplay', handleCanPlay);

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('error', handleError);
      audio.removeEventListener('loadstart', handleLoadStart);
      audio.removeEventListener('canplay', handleCanPlay);
    };
  }, [voiceUrl, autoPlay, isPlaying, handlePlayClick]);

  const handlePlayClick = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    try {
      if (isPlaying) {
        audio.pause();
      } else {
        setIsLoading(true);
        await audio.play();
      }
    } catch (error) {
      console.error('Play error:', error);
      setError('音声の再生に失敗しました');
      setIsLoading(false);
    }
  };

  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    const progressBar = progressRef.current;
    if (!audio || !progressBar || !duration) return;

    const rect = progressBar.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const progressWidth = rect.width;
    const newTime = (clickX / progressWidth) * duration;
    
    audio.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const handleMuteToggle = () => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.muted = !audio.muted;
    setIsMuted(audio.muted);
  };

  const formatTime = (time: number): string => {
    if (!isFinite(time)) return '0:00';
    
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const progressPercentage = duration > 0 ? (currentTime / duration) * 100 : 0;

  // Google Cloud StorageのURLをプロキシ経由で再生するためのURL変換
  const getPlayableUrl = (url: string): string => {
    if (url.startsWith('https://storage.googleapis.com/')) {
      // Google Cloud StorageのURLの場合はプロキシ経由
      return `/api/audio-proxy?url=${encodeURIComponent(url)}`;
    }
    return url; // BlobURLの場合はそのまま
  };

  return (
    <div className={`${styles.voicePlayer} ${className}`}>
      <audio
        ref={audioRef}
        src={getPlayableUrl(voiceUrl)}
        preload="metadata"
        crossOrigin="anonymous"
      />
      
      <div className={styles.playerControls}>
        {/* 再生/停止ボタン */}
        <button
          onClick={handlePlayClick}
          disabled={isLoading || !!error}
          className={`${styles.playButton} ${isPlaying ? styles.playing : ''}`}
          aria-label={isPlaying ? '停止' : '再生'}
        >
          {isLoading ? (
            <div className={styles.loadingSpinner} />
          ) : isPlaying ? (
            <Pause className={styles.icon} />
          ) : (
            <Play className={styles.icon} />
          )}
        </button>

        {/* 進捗バー */}
        <div className={styles.progressSection}>
          <div 
            ref={progressRef}
            className={styles.progressBar}
            onClick={handleProgressClick}
          >
            <div 
              className={styles.progressFill}
              style={{ width: `${progressPercentage}%` }}
            />
          </div>
          
          <div className={styles.timeDisplay}>
            <span className={styles.currentTime}>
              {formatTime(currentTime)}
            </span>
            <span className={styles.separator}>/</span>
            <span className={styles.duration}>
              {formatTime(duration)}
            </span>
          </div>
        </div>

        {/* ミュートボタン */}
        <button
          onClick={handleMuteToggle}
          className={styles.muteButton}
          aria-label={isMuted ? 'ミュート解除' : 'ミュート'}
        >
          {isMuted ? (
            <VolumeX className={styles.icon} />
          ) : (
            <Volume2 className={styles.icon} />
          )}
        </button>
      </div>

      {/* 音声内容表示 */}
      {voiceContent && (
        <div className={styles.voiceContent}>
          <Volume2 className={styles.voiceIcon} />
          <span className={styles.voiceText}>「{voiceContent}」</span>
        </div>
      )}

      {/* エラー表示 */}
      {error && (
        <div className={styles.errorMessage}>
          <span className={styles.errorIcon}>⚠️</span>
          <span className={styles.errorText}>{error}</span>
        </div>
      )}
    </div>
  );
}
