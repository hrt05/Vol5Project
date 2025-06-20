'use client';

import React, { useState } from 'react';
import { ThumbsUp, ThumbsDown, Plus, Loader2, Code, Dumbbell, BookOpen, Users, Coffee, Heart } from 'lucide-react';
import { 
  GeminiAdvice, 
  FreeTimeSlot, 
  TimeOfDay, 
  SuggestionCategory 
} from '../../types/calendar';
import styles from '../calendar/Calendar.module.css';

interface SuggestionCardProps {
  suggestion: GeminiAdvice['freeTimeSlots'][0]['suggestions'][0];
  slot?: FreeTimeSlot;
  slotIndex: number;
  suggestionIndex: number;
  onFeedback: (suggestionId: string, rating: 'positive' | 'negative', category: string, timeOfDay: TimeOfDay) => void;
  onAddToCalendar: (suggestion: GeminiAdvice['freeTimeSlots'][0]['suggestions'][0], slot: FreeTimeSlot) => Promise<boolean>;
  getTimeOfDay: (date: Date) => TimeOfDay;
}

const SUGGESTION_CATEGORIES: SuggestionCategory[] = [
  { id: 'productivity', name: '生産性', icon: Code, color: 'blue' },
  { id: 'health', name: '健康', icon: Dumbbell, color: 'green' },
  { id: 'learning', name: '学習', icon: BookOpen, color: 'purple' },
  { id: 'social', name: '社交', icon: Users, color: 'yellow' },
  { id: 'relaxation', name: 'リラックス', icon: Coffee, color: 'pink' },
  { id: 'wellness', name: 'ウェルネス', icon: Heart, color: 'red' },
];

const SuggestionCard: React.FC<SuggestionCardProps> = ({
  suggestion,
  slot,
  slotIndex,
  suggestionIndex,
  onFeedback,
  onAddToCalendar,
  getTimeOfDay,
}) => {
  const [isAdding, setIsAdding] = useState<boolean>(false);

  const categoryInfo = SUGGESTION_CATEGORIES.find(c => c.id === suggestion.category);
  const IconComponent = categoryInfo?.icon || Coffee;
  const suggestionId = `${suggestion.title}-${slotIndex}-${suggestionIndex}`;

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

  const handleFeedback = (rating: 'positive' | 'negative') => {
    if (slot) {
      onFeedback(suggestionId, rating, suggestion.category, getTimeOfDay(slot.start));
    }
  };

  const handleAddToCalendar = async () => {
    if (!slot) return;
    
    setIsAdding(true);
    try {
      const success = await onAddToCalendar(suggestion, slot);
      if (success) {
        alert('カレンダーに追加されました！');
      } else {
        alert('カレンダーへの追加に失敗しました');
      }
    } catch (error) {
      console.error('カレンダー追加エラー:', error);
      alert('カレンダーへの追加に失敗しました');
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <div className={styles.suggestion}>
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
            onClick={() => handleFeedback('positive')}
            className={`${styles.feedbackButton} ${styles.feedbackButtonPositive}`}
            title="いいね"
          >
            <ThumbsUp size={12} />
          </button>
          
          <button
            onClick={() => handleFeedback('negative')}
            className={`${styles.feedbackButton} ${styles.feedbackButtonNegative}`}
            title="よくない"
          >
            <ThumbsDown size={12} />
          </button>
          
          {slot && (
            <button
              onClick={handleAddToCalendar}
              disabled={isAdding}
              className={`${styles.button} ${styles.buttonBlue} ${isAdding ? styles.buttonDisabled : ''}`}
              title="カレンダーに追加"
            >
              {isAdding ? (
                <Loader2 size={12} className={styles.spinner} />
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
};

export default SuggestionCard;