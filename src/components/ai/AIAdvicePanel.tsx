'use client';

import React from 'react';
import { Brain, Lightbulb, Clock, Loader2 } from 'lucide-react';
import { 
  FreeTimeSlot, 
  GeminiAdvice, 
  UserPreferences, 
  CalendarEventResource,
  TimeOfDay 
} from '../../types/calendar';
import SuggestionCard from './SuggestionCard';
import FreeTimeSlots from '../calendar/FreeTimeSlots';
import LoadingSpinner from '../common/LoadingSpinner';
import styles from '../calendar/Calendar.module.css';

interface AIAdvicePanelProps {
  freeTimeSlots: FreeTimeSlot[];
  geminiAdvice: GeminiAdvice | null;
  loadingAdvice: boolean;
  userPreferences: UserPreferences;
  isAuthenticated: boolean;
  onGetAdvice: () => void;
  onFeedback: (suggestionId: string, rating: 'positive' | 'negative', category: string, timeOfDay: TimeOfDay) => void;
  onAddToCalendar: (eventData: CalendarEventResource) => Promise<boolean>;
  getTimeOfDay: (date: Date) => TimeOfDay;
}

const AIAdvicePanel: React.FC<AIAdvicePanelProps> = ({
  freeTimeSlots,
  geminiAdvice,
  loadingAdvice,
  userPreferences,
  isAuthenticated,
  onGetAdvice,
  onFeedback,
  onAddToCalendar,
  getTimeOfDay,
}) => {
  const getCategoryColor = (category: string): string => {
    const colors: { [key: string]: string } = {
      productivity: '1', // 青
      health: '2', // 緑
      learning: '3', // 紫
      social: '5', // 黄
      relaxation: '4', // 赤
      wellness: '6', // オレンジ
    };
    return colors[category] || '7';
  };

  const handleAddSuggestionToCalendar = async (
    suggestion: GeminiAdvice['freeTimeSlots'][0]['suggestions'][0], 
    slot: FreeTimeSlot
  ): Promise<boolean> => {
    // 提案の時間を計算（デフォルトは30分）
    const duration = parseInt(suggestion.estimatedTime) || 30;
    const endTime = new Date(slot.start.getTime() + duration * 60000);
    
    // 空き時間を超えないように調整
    const actualEndTime = endTime > slot.end ? slot.end : endTime;

    const eventData: CalendarEventResource = {
      summary: `💡 ${suggestion.title}`,
      description: `${suggestion.description}\n\nカテゴリー: ${suggestion.category}\nAIによる提案`,
      start: {
        dateTime: slot.start.toISOString(),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
      end: {
        dateTime: actualEndTime.toISOString(),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
      colorId: getCategoryColor(suggestion.category),
    };

    const success = await onAddToCalendar(eventData);
    
    if (success) {
      // 成功フィードバックを自動的に記録
      const suggestionId = `${suggestion.title}-${Date.now()}`;
      onFeedback(suggestionId, 'positive', suggestion.category, getTimeOfDay(slot.start));
    }
    
    return success;
  };

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <Brain size={32} color="#7c3aed" />
          <div>
            <h2 className={styles.title}>AIアドバイス</h2>
            <p className={styles.subtitle}>空き時間の活用提案</p>
          </div>
        </div>
        
        {freeTimeSlots.length > 0 && (
          <button
            onClick={onGetAdvice}
            disabled={loadingAdvice}
            className={`${styles.button} ${styles.buttonPurple} ${loadingAdvice ? styles.buttonDisabled : ''}`}
          >
            {loadingAdvice ? (
              <Loader2 size={16} className={styles.spinner} />
            ) : (
              <Lightbulb size={16} />
            )}
            <span>アドバイス取得</span>
          </button>
        )}
      </div>

      {!isAuthenticated && (
        <div className={styles.emptyState}>
          <Brain className={styles.emptyStateIcon} size={64} />
          <h3 className={styles.emptyStateTitle}>AIアドバイス</h3>
          <p className={styles.emptyStateText}>
            カレンダーにログインしてAIアドバイスを取得
          </p>
        </div>
      )}

      {isAuthenticated && freeTimeSlots.length === 0 && !loadingAdvice && (
        <div className={styles.emptyState}>
          <Clock className={styles.emptyStateIcon} size={64} />
          <h3 className={styles.emptyStateTitle}>空き時間がありません</h3>
          <p className={styles.emptyStateText}>
            今週は予定がぎっしりですね
          </p>
        </div>
      )}

      {isAuthenticated && freeTimeSlots.length > 0 && !geminiAdvice && !loadingAdvice && (
        <div className={styles.emptyState}>
          <Lightbulb className={styles.emptyStateIcon} size={64} />
          <h3 className={styles.emptyStateTitle}>空き時間を発見</h3>
          <p className={styles.emptyStateText}>
            {freeTimeSlots.length}個の空き時間があります
          </p>
          <FreeTimeSlots freeTimeSlots={freeTimeSlots} />
        </div>
      )}

      {loadingAdvice && (
        <LoadingSpinner message="AIがアドバイスを考えています..." />
      )}

      {geminiAdvice && (
        <div className={styles.adviceContainer}>
          <div className={styles.advicePanel}>
            <h3 className={styles.advicePanelTitle}>総合アドバイス</h3>
            <p className={styles.advicePanelText}>{geminiAdvice.summary}</p>
          </div>
          
          <div className={styles.adviceSection}>
            <h3 className={styles.adviceSectionTitle}>時間別提案</h3>
            {geminiAdvice.freeTimeSlots.map((slot, slotIndex) => {
              const correspondingSlot = freeTimeSlots[slotIndex];
              return (
                <div key={slotIndex} className={styles.timeSlot}>
                  <div className={styles.timeSlotHeader}>
                    <Clock size={16} color="#6b7280" />
                    <span className={styles.timeSlotTitle}>{slot.timeSlot}</span>
                    <span className={styles.timeSlotDuration}>({slot.duration})</span>
                  </div>
                  
                  <div className={styles.suggestions}>
                    {slot.suggestions.map((suggestion, suggestionIndex) => (
                      <SuggestionCard
                        key={suggestionIndex}
                        suggestion={suggestion}
                        slot={correspondingSlot}
                        slotIndex={slotIndex}
                        suggestionIndex={suggestionIndex}
                        onFeedback={onFeedback}
                        onAddToCalendar={handleAddSuggestionToCalendar}
                        getTimeOfDay={getTimeOfDay}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 学習状況の表示 */}
          {Object.keys(userPreferences.categories).length > 0 && (
            <div className={styles.learningPanel}>
              <h3 className={styles.learningTitle}>🧠 学習済みの好み</h3>
              <div className={styles.learningText}>
                <p>あなたのフィードバックから学習した好みを反映しています：</p>
                <div className={styles.learningTags}>
                  {Object.entries(userPreferences.categories)
                    .filter(([, data]) => data.score > 0.1)
                    .sort(([, a], [, b]) => b.score - a.score)
                    .slice(0, 3)
                    .map(([category, data]) => (
                      <span key={category} className={styles.learningTag}>
                        {category} ({(data.score * 100).toFixed(0)}%)
                      </span>
                    ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AIAdvicePanel;