'use client';

import { useState, useEffect } from 'react';
import { ChevronDown, Play, Pause } from 'lucide-react';
import Image from 'next/image';
import styles from './VoiceCharacterSelector.module.css';

interface VoiceActor {
  id: string;
  name: string;
  nameReading?: string;
  age?: number;
  gender?: string;
  birthMonth?: number;
  birthDay?: number;
  smallImageUrl?: string;
  mediumImageUrl?: string;
  largeImageUrl?: string;
  sampleVoiceUrl?: string;
  sampleScript?: string;
  recommendedVoiceSpeed?: number;
  recommendedEmotionalLevel?: number;
  recommendedSoundDuration?: number;
  voiceStyles?: Array<{
    id: number;
    style: string;
  }>;
  imageUrl?: string;
}

interface VoiceCharacterSelectorProps {
  selectedCharacterId: string | null;
  onCharacterSelect: (characterId: string) => void;
  disabled?: boolean;
  className?: string;
}

export default function VoiceCharacterSelector({
  selectedCharacterId,
  onCharacterSelect,
  disabled = false,
  className = ''
}: VoiceCharacterSelectorProps) {
  const [voiceActors, setVoiceActors] = useState<VoiceActor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [playingPreview, setPlayingPreview] = useState<string | null>(null);

  useEffect(() => {
    fetchVoiceActors();
  }, []);

  const fetchVoiceActors = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/voice-actors');
      
      if (!response.ok) {
        throw new Error('音声キャラクターの取得に失敗しました');
      }

      const data = await response.json();
      const actors = data.voiceActors || [];
      
      const actorsWithImages = actors.map((actor: VoiceActor) => ({
        ...actor,
        imageUrl: actor.largeImageUrl || actor.mediumImageUrl || actor.smallImageUrl || '/images/default-character.jpg'
      }));
      
      setVoiceActors(actorsWithImages);

    } catch (err) {
      console.error('Voice actors fetch error:', err);
      setError(err instanceof Error ? err.message : '音声キャラクターの取得に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  const selectedCharacter = voiceActors.find(actor => actor.id === selectedCharacterId);

  const handleCharacterSelect = (characterId: string) => {
    onCharacterSelect(characterId);
    setIsDropdownOpen(false);
  };

  const playPreview = async (characterId: string, sampleText?: string) => {
    if (playingPreview) {
      // 再生中の場合は停止
      setPlayingPreview(null);
      return;
    }

    try {
      setPlayingPreview(characterId);
      
      const text = sampleText || 'こんにちは。私があなたの賢者です。よろしくお願いします。';
      
      const response = await fetch('/api/synthesize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          text,
          voice_actor_id: characterId,
          speed: '1.0',
        }),
      });

      console.log('音声合成API応答:', {
        status: response.status,
        statusText: response.statusText,
        headers: Object.fromEntries(response.headers.entries())
      });

      if (response.ok) {
        const blob = await response.blob();
        console.log('音声ブロブ取得成功:', { size: blob.size, type: blob.type });
        const audioUrl = URL.createObjectURL(blob);
        const audio = new Audio(audioUrl);
        
        audio.onended = () => {
          setPlayingPreview(null);
          URL.revokeObjectURL(audioUrl);
        };
        
        audio.onerror = () => {
          console.error('音声再生エラー');
          setPlayingPreview(null);
          URL.revokeObjectURL(audioUrl);
        };
        
        await audio.play();
      } else {
        const responseText = await response.text();
        console.error('音声プレビュー生成失敗:', {
          status: response.status,
          statusText: response.statusText,
          responseText: responseText,
          characterId: characterId,
          text: text
        });
        setPlayingPreview(null);
      }
    } catch (error) {
      console.error('音声プレビューエラー:', error);
      setPlayingPreview(null);
    }
  };

  if (loading) {
    return (
      <div className={`${styles.characterSelector} ${className}`}>
        <div className={styles.loading}>
          <div className={styles.loadingSpinner} />
          <span>音声キャラクターを読み込み中...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`${styles.characterSelector} ${className}`}>
        <div className={styles.error}>
          <span className={styles.errorIcon}>⚠️</span>
          <span>{error}</span>
          <button onClick={fetchVoiceActors} className={styles.retryButton}>
            再試行
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`${styles.characterSelector} ${className}`}>
      <div className={styles.selectorHeader}>
        <h3 className={styles.title}>賢者キャラクター選択</h3>
        <p className={styles.description}>
          Sage応答時に使用する音声キャラクターを選択してください
        </p>
      </div>

      <div className={styles.dropdownContainer}>
        <button
          onClick={() => setIsDropdownOpen(!isDropdownOpen)}
          disabled={disabled}
          className={styles.characterSelectButton}
        >
          {selectedCharacter ? (
            <div className={styles.selectedCharacterPreview}>
              <Image
                src={selectedCharacter.imageUrl || '/images/default-character.jpg'}
                alt={selectedCharacter.name}
                width={40}
                height={40}
                className={styles.selectedCharacterImage}
              />
              <span className={styles.selectedCharacterName}>
                {selectedCharacter.name}
              </span>
            </div>
          ) : (
            'キャラクターを選択'
          )}
          <ChevronDown className={styles.selectButtonArrow} />
        </button>

        {/* キャラクター選択モーダル */}
        {isDropdownOpen && (
          <div className={styles.modalOverlay} onClick={() => setIsDropdownOpen(false)}>
            <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
              <div className={styles.modalHeader}>
                <h2 className={styles.modalTitle}>キャラクターを選択</h2>
                <button className={styles.closeButton} onClick={() => setIsDropdownOpen(false)}>
                  ×
                </button>
              </div>
              <div className={styles.characterScrollContainer}>
                <div className={styles.characterGrid}>
                  {voiceActors.map((actor) => (
                    <div
                      key={actor.id}
                      className={`${styles.characterCard} ${
                        selectedCharacterId === actor.id ? styles.selectedCard : ''
                      }`}
                      onClick={() => handleCharacterSelect(actor.id)}
                    >
                      <div className={styles.characterCardImage}>
                        <Image
                          src={actor.imageUrl || '/images/default-character.jpg'}
                          alt={actor.name}
                          width={60}
                          height={60}
                          className={styles.characterCardImg}
                        />
                      </div>
                      <div className={styles.characterCardInfo}>
                        <h3 className={styles.characterCardName}>{actor.name}</h3>
                        {actor.nameReading && (
                          <p className={styles.characterCardReading}>
                            {actor.nameReading}
                          </p>
                        )}
                        <div className={styles.characterCardDetails}>
                          {actor.age && (
                            <span className={styles.characterCardAge}>
                              {actor.age}歳
                            </span>
                          )}
                          {actor.gender && (
                            <span className={styles.characterCardGender}>
                              {actor.gender === 'FEMALE' ? '女性' : '男性'}
                            </span>
                          )}
                        </div>
                        {actor.voiceStyles && actor.voiceStyles.length > 0 && (
                          <div className={styles.characterCardStyles}>
                            {actor.voiceStyles.slice(0, 2).map((style) => (
                              <span key={style.id} className={styles.characterCardStyleTag}>
                                {style.style}
                              </span>
                            ))}
                            {actor.voiceStyles.length > 2 && (
                              <span className={styles.characterCardStyleTag}>
                                +{actor.voiceStyles.length - 2}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {selectedCharacter && (
        <div className={styles.selectedCharacterPreview}>
          <div className={styles.previewHeader}>
            <span className={styles.previewTitle}>選択中のキャラクター</span>
            <button
              onClick={() => playPreview(selectedCharacter.id, selectedCharacter.sampleScript)}
              disabled={disabled}
              className={styles.previewTestButton}
            >
              {playingPreview === selectedCharacter.id ? (
                <>
                  <Pause className={styles.previewIcon} />
                  停止
                </>
              ) : (
                <>
                  <Play className={styles.previewIcon} />
                  音声テスト
                </>
              )}
            </button>
          </div>
          
          {selectedCharacter.sampleScript && (
            <div className={styles.sampleScript}>
              「{selectedCharacter.sampleScript}」
            </div>
          )}
        </div>
      )}
    </div>
  );
}