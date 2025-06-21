"use client";

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import styles from './Schedule.module.css';
import LoginSection from '@/components/dayAi/LoginSection';
import UserHeader from '@/components/dayAi/UserHeader';
import CharacterSelector from '@/components/dayAi/CharacterSelector';
import EventsList from '@/components/dayAi/EventsList';
import AISummary from '@/components/dayAi/AISummary';
import AudioPlayer from '@/components/dayAi/AudioPlayer';
import ErrorDisplay from '@/components/dayAi/ErrorDisplay';

interface VoiceActor {
  id: string;
  name: string;
  nameReading?: string;
  largeImageUrl?: string;
  mediumImageUrl?: string;
  smallImageUrl?: string;
  imageUrl?: string;
}

interface CalendarEvent {
  id: string;
  summary: string;
  start: {
    dateTime?: string;
    date?: string;
  };
  end: {
    dateTime?: string;
    date?: string;
  };
  description?: string;
  location?: string;
}

interface DailySummary {
  summary: string;
  eventCount: number;
  nextEvent?: CalendarEvent;
  timeUntilNext?: string;
}

export default function DailySchedule() {
  const { data: session, status } = useSession();
  const [voiceActors, setVoiceActors] = useState<VoiceActor[]>([]);
  const [selectedVoiceActor, setSelectedVoiceActor] = useState<string>('');
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [dailySummary, setDailySummary] = useState<DailySummary | null>(null);
  const [audioUrl, setAudioUrl] = useState<string>('');
  const [isLoadingCalendar, setIsLoadingCalendar] = useState<boolean>(false);
  const [isLoadingSummary, setIsLoadingSummary] = useState<boolean>(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState<boolean>(false);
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
        const actors = data.voiceActors || [];
        
        const actorsWithImages = actors.map((actor: VoiceActor) => ({
          ...actor,
          imageUrl: actor.largeImageUrl || actor.mediumImageUrl || actor.smallImageUrl
        }));
        
        setVoiceActors(actorsWithImages);
        if (actorsWithImages.length > 0) {
          setSelectedVoiceActor(actorsWithImages[0].id);
        }
      }
    } catch (err) {
      console.error('Error fetching voice actors:', err);
    }
  };

  // カレンダーイベントを取得
  const fetchCalendarEvents = async () => {
    if (!session) return;

    setIsLoadingCalendar(true);
    setError('');

    try {
      const response = await fetch('/api/calendar/events');
      if (response.ok) {
        const data = await response.json();
        setEvents(data.events || []);
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'カレンダーの取得に失敗しました');
      }
    } catch (err) {
      console.error('Error fetching calendar events:', err);
      setError('カレンダーの取得に失敗しました');
    } finally {
      setIsLoadingCalendar(false);
    }
  };

  // Geminiで一日のサマリーを生成
  const generateDailySummary = async () => {
    if (events.length === 0) {
      setError('カレンダーイベントがありません');
      return;
    }

    setIsLoadingSummary(true);
    setError('');

    try {
      const response = await fetch('/api/ai/daily-summary', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ events }),
      });

      if (response.ok) {
        const data = await response.json();
        setDailySummary(data);
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'サマリーの生成に失敗しました');
      }
    } catch (err) {
      console.error('Error generating summary:', err);
      setError('サマリーの生成に失敗しました');
    } finally {
      setIsLoadingSummary(false);
    }
  };

  // 音声を生成
  const generateAudio = async () => {
    if (!dailySummary || !selectedVoiceActor) {
      setError('サマリーとキャラクターを選択してください');
      return;
    }

    setIsGeneratingAudio(true);
    setError('');

    try {
      const response = await fetch('/api/synthesize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: dailySummary.summary,
          voice_actor_id: selectedVoiceActor,
          speed: '1.0',
        }),
      });

      if (response.ok) {
        const blob = await response.blob();
        
        if (audioUrl) {
          URL.revokeObjectURL(audioUrl);
        }
        
        const audioBlob = new Blob([blob], { type: 'audio/wav' });
        const url = URL.createObjectURL(audioBlob);
        setAudioUrl(url);
      } else {
        const errorData = await response.json().catch(() => ({}));
        setError(errorData.error || '音声生成に失敗しました');
      }
    } catch (err) {
      console.error('Error generating audio:', err);
      setError('音声生成に失敗しました');
    } finally {
      setIsGeneratingAudio(false);
    }
  };

  // 全ての処理を一括実行
  const handleGenerateFullSummary = async () => {
    await fetchCalendarEvents();
    // カレンダー取得完了後にサマリー生成
    setTimeout(() => {
      if (events.length > 0) {
        generateDailySummary();
      }
    }, 1000);
  };

  const selectedCharacter = voiceActors.find(actor => actor.id === selectedVoiceActor);

  if (status === "loading") {
    return <div className={styles.loading}>読み込み中...</div>;
  }

  if (!session) {
    return <LoginSection />;
  }

  return (
    <div className={styles.container}>
      <UserHeader session={session} />

      <main className={styles.main}>
        <CharacterSelector
          voiceActors={voiceActors}
          selectedVoiceActor={selectedVoiceActor}
          setSelectedVoiceActor={setSelectedVoiceActor}
          selectedCharacter={selectedCharacter}
        />

        <div className={styles.actionSection}>
          <button
            onClick={handleGenerateFullSummary}
            disabled={isLoadingCalendar || isLoadingSummary}
            className={`${styles.button} ${styles.primaryButton} ${styles.largeButton}`}
          >
            {isLoadingCalendar || isLoadingSummary 
              ? '分析中...' 
              : '今日のスケジュールを分析'}
          </button>
        </div>

        {events.length > 0 && (
          <EventsList events={events} />
        )}

        {dailySummary && (
          <AISummary
            dailySummary={dailySummary}
            onGenerateAudio={generateAudio}
            isGeneratingAudio={isGeneratingAudio}
          />
        )}

        {audioUrl && (
          <AudioPlayer audioUrl={audioUrl} />
        )}

        {error && (
          <ErrorDisplay error={error} />
        )}
      </main>
    </div>
  );
}