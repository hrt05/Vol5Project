'use client';

import React, { useState } from 'react';
import { Brain, Clock, Lightbulb, Loader2, Plus, ThumbsUp, ThumbsDown, Coffee, Shuffle } from 'lucide-react';
import { FreeTimeSlot, GeminiAdvice, UserPreferences, TimeOfDay } from '@/types/calendar';
import { SUGGESTION_CATEGORIES } from '@/constants/calendar';
import styles from './GoogleCalendar.module.css';

interface SuggestionFeedback {
  suggestionId: string;
  rating: 'positive' | 'negative';
}

interface AIAdviceSectionProps {
  freeTimeSlots: FreeTimeSlot[];
  geminiAdvice: GeminiAdvice | null;
  loadingAdvice: boolean;
  isSignedIn: boolean;
  userPreferences: UserPreferences;
  addingToCalendar: string | null;
  diversityMode: boolean;
  onGetAdvice: () => void;
  onGetDiverseAdvice: () => void;
  onSuggestionFeedback: (suggestionId: string, rating: 'positive' | 'negative', category: string, timeOfDay: TimeOfDay) => void;
  onAddToCalendar: (suggestion: GeminiAdvice['freeTimeSlots'][0]['suggestions'][0], slot: FreeTimeSlot) => void;
  getTimeOfDay: (date: Date) => TimeOfDay;
}

const AIAdviceSection: React.FC<AIAdviceSectionProps> = ({
  freeTimeSlots,
  geminiAdvice,
  loadingAdvice,
  isSignedIn,
  userPreferences,
  addingToCalendar,
  diversityMode,
  onGetAdvice,
  onGetDiverseAdvice,
  onSuggestionFeedback,
  onAddToCalendar,
  getTimeOfDay,
}) => {
  const [feedbackState, setFeedbackState] = useState<Record<string, SuggestionFeedback>>({});
  const handleFeedbackToggle = (suggestionId: string, rating: 'positive' | 'negative', category: string, timeOfDay: TimeOfDay) => {
    const currentFeedback = feedbackState[suggestionId];
    
    if (currentFeedback && currentFeedback.rating === rating) {
      // 同じボタンを押した場合はオフにする（フィードバックを取り消す）
      const newState = { ...feedbackState };
      delete newState[suggestionId];
      setFeedbackState(newState);
      // 逆のフィードバックを送信して数値を元に戻す
      const reverseRating = rating === 'positive' ? 'negative' : 'positive';
      onSuggestionFeedback(suggestionId + '_reverse', reverseRating, category, timeOfDay);
    } else {
      // 異なるボタンを押した場合、前のフィードバックを取り消してから新しいものを適用
      if (currentFeedback) {
        // 前のフィードバックを取り消す
        const reverseRating = currentFeedback.rating === 'positive' ? 'negative' : 'positive';
        onSuggestionFeedback(suggestionId + '_reverse_prev', reverseRating, category, timeOfDay);
      }
      
      // 新しいフィードバックを設定
      setFeedbackState(prev => ({
        ...prev,
        [suggestionId]: { suggestionId, rating }
      }));
      onSuggestionFeedback(suggestionId, rating, category, timeOfDay);
    }
  };

  const getCategoryStyle = (category: string): string => {
    switch (category) {
      case 'productivity':
        return styles.categoryProductivity;
      case 'health':
        return styles.categoryHealth;
      case 'learning':
        return styles.categoryLearning;
      case 'social':
        return styles.categorySocial;
      case 'relaxation':
        return styles.categoryRelaxation;
      case 'wellness':
        return styles.categoryWellness;
      default:
        return styles.categoryProductivity;
    }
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
          <div className={styles.buttonGroup}>
            <button
              onClick={onGetAdvice}
              disabled={loadingAdvice}
              className={`${styles.button} ${styles.buttonPurple} ${loadingAdvice ? styles.buttonDisabled : ''}`}
            >
              {loadingAdvice ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <Lightbulb size={16} />}
              <span>通常提案</span>
            </button>
            <button
              onClick={onGetDiverseAdvice}
              disabled={loadingAdvice}
              className={`${styles.button} ${styles.buttonOrange} ${loadingAdvice ? styles.buttonDisabled : ''}`}
              title="普段とは違う新しい活動を提案します"
            >
              {loadingAdvice ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <Shuffle size={16} />}
              <span>いつもと違う提案</span>
            </button>
          </div>
        )}
      </div>

      {freeTimeSlots.length === 0 && isSignedIn && (
        <div className={styles.emptyState}>
          <Clock className={styles.emptyStateIcon} size={64} />
          <h3 className={styles.emptyStateTitle}>空き時間がありません</h3>
          <p className={styles.emptyStateText}>
            今週は予定がぎっしりですね
          </p>
        </div>
      )}

      {freeTimeSlots.length > 0 && !geminiAdvice && (
        <div className={styles.emptyState}>
          <Lightbulb className={styles.emptyStateIcon} size={64} />
          <h3 className={styles.emptyStateTitle}>空き時間を発見</h3>
          <p className={styles.emptyStateText}>
            {freeTimeSlots.length}個の空き時間があります
          </p>
          <div className={styles.freeTimeList}>
            {freeTimeSlots.map((slot, index) => (
              <div key={`slot-${slot.start.toISOString()}-${index}`} className={styles.freeTimeItem}>
                <span className={styles.freeTimeDate}>
                  {slot.start.toLocaleDateString('ja-JP', { month: 'short', day: 'numeric', weekday: 'short' })}
                </span>
                {' '}
                <span>
                  {slot.start.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })} - 
                  {slot.end.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}
                </span>
                {' '}
                <span className={styles.freeTimeDuration}>({slot.duration}分)</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {loadingAdvice && (
        <div className={styles.emptyState}>
          <Loader2 size={32} color="#7c3aed" style={{ animation: 'spin 1s linear infinite' }} />
          <p className={styles.emptyStateText}>AIがアドバイスを考えています...</p>
        </div>
      )}

      {geminiAdvice && (
        <div className={styles.adviceContainer}>
          <div className={styles.advicePanel}>
            <h3 className={styles.advicePanelTitle}>
              {diversityMode ? '🎲 多様性モード - 新しいチャレンジ' : '🧠 通常モード - あなた好みの提案'}
            </h3>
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
                    {slot.suggestions.map((suggestion, suggestionIndex) => {
                      const categoryInfo = SUGGESTION_CATEGORIES.find(c => c.id === suggestion.category);
                      const IconComponent = categoryInfo?.icon || Coffee;
                      const suggestionId = `${suggestion.title}-${slotIndex}-${suggestionIndex}`;
                      const isAdding = addingToCalendar === suggestionId;
                      
                      return (
                        <div key={suggestionIndex} className={styles.suggestion}>
                          <div className={styles.suggestionHeader}>
                            <div className={styles.suggestionTitle}>
                              <IconComponent size={16} color="#6b7280" />
                              <span className={styles.suggestionName}>{suggestion.title}</span>
                              <span className={styles.suggestionTime}>
                                {suggestion.estimatedTime}
                              </span>
                            </div>
                            
                            <div className={styles.suggestionActions}>
                              <button
                                onClick={() => handleFeedbackToggle(
                                  suggestionId, 
                                  'positive', 
                                  suggestion.category, 
                                  getTimeOfDay(correspondingSlot?.start || new Date())
                                )}
                                className={`${styles.feedbackButton} ${styles.feedbackButtonPositive} ${
                                  feedbackState[suggestionId]?.rating === 'positive' ? styles.feedbackButtonActive : ''
                                }`}
                                title="いいね"
                              >
                                <ThumbsUp size={12} />
                              </button>
                              <button
                                onClick={() => handleFeedbackToggle(
                                  suggestionId, 
                                  'negative', 
                                  suggestion.category, 
                                  getTimeOfDay(correspondingSlot?.start || new Date())
                                )}
                                className={`${styles.feedbackButton} ${styles.feedbackButtonNegative} ${
                                  feedbackState[suggestionId]?.rating === 'negative' ? styles.feedbackButtonActive : ''
                                }`}
                                title="よくない"
                              >
                                <ThumbsDown size={12} />
                              </button>
                              {correspondingSlot && (
                                <button
                                  onClick={() => onAddToCalendar(suggestion, correspondingSlot)}
                                  disabled={isAdding}
                                  className={`${styles.button} ${styles.buttonBlue} ${isAdding ? styles.buttonDisabled : ''}`}
                                  title="カレンダーに追加"
                                >
                                  {isAdding ? (
                                    <Loader2 size={12} style={{ animation: 'spin 1s linear infinite' }} />
                                  ) : (
                                    <Plus size={12} />
                                  )}
                                  <span>追加</span>
                                </button>
                              )}
                            </div>
                          </div>
                          
                          <p className={styles.suggestionDescription}>{suggestion.description}</p>
                          
                          {categoryInfo && (
                            <div className={styles.suggestionCategory}>
                              <span className={styles.categoryLabel}>カテゴリー:</span>
                              <span className={`${styles.categoryTag} ${getCategoryStyle(suggestion.category)}`}>
                                {categoryInfo.name}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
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
                    .map(([category, data]) => {
                      const categoryInfo = SUGGESTION_CATEGORIES.find(c => c.id === category);
                      return (
                        <span key={category} className={styles.learningTag}>
                          {categoryInfo?.name || category} ({(data.score * 100).toFixed(0)}%)
                        </span>
                      );
                    })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {!isSignedIn && (
        <div className={styles.emptyState}>
          <Brain className={styles.emptyStateIcon} size={64} />
          <h3 className={styles.emptyStateTitle}>AIアドバイス</h3>
          <p className={styles.emptyStateText}>
            カレンダーにログインしてAIアドバイスを取得
          </p>
        </div>
      )}
    </div>
  );
};

export default AIAdviceSection;