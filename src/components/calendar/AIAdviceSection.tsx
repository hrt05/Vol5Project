'use client';

import React, { useState } from 'react';
import { GraduationCap, Clock, Lightbulb, Loader2, Plus, ThumbsUp, ThumbsDown, Coffee, Shuffle, ChevronLeft, ChevronRight } from 'lucide-react';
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
  const [currentPage, setCurrentPage] = useState(0);
  const SUGGESTIONS_PER_PAGE = 2;

  // ページネーション用の計算
  const getAllSuggestions = () => {
    if (!geminiAdvice) return [];
    return geminiAdvice.freeTimeSlots.flatMap((slot, slotIndex) => 
      slot.suggestions.map((suggestion, suggestionIndex) => ({
        ...suggestion,
        slotIndex,
        suggestionIndex,
        correspondingSlot: freeTimeSlots[slotIndex],
        timeSlot: slot.timeSlot,
        duration: slot.duration
      }))
    );
  };

  const allSuggestions = getAllSuggestions();
  const totalPages = Math.ceil(allSuggestions.length / SUGGESTIONS_PER_PAGE);
  const currentSuggestions = allSuggestions.slice(
    currentPage * SUGGESTIONS_PER_PAGE,
    (currentPage + 1) * SUGGESTIONS_PER_PAGE
  );

  const goToNextPage = () => {
    setCurrentPage(prev => (prev + 1) % totalPages);
  };

  const goToPrevPage = () => {
    setCurrentPage(prev => (prev - 1 + totalPages) % totalPages);
  };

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
          <GraduationCap size={32} color="#333333" />
          <div>
            <h2 className={styles.title}>賢者からの提案</h2>
            <p className={styles.subtitle}>空き時間を有効活用する知恵</p>
          </div>
        </div>
        
        {freeTimeSlots.length > 0 && (
          <div className={styles.buttonGroup}>
            <button
              onClick={onGetAdvice}
              disabled={loadingAdvice}
              className={`${styles.button} ${styles.buttonPurple} ${loadingAdvice ? styles.buttonDisabled : ''}`}
            >
              {loadingAdvice ? <Loader2 size={16} className={styles.spinAnimation} /> : <Lightbulb size={16} />}
              <span>賢者の提案</span>
            </button>
            <button
              onClick={onGetDiverseAdvice}
              disabled={loadingAdvice}
              className={`${styles.button} ${styles.buttonOrange} ${loadingAdvice ? styles.buttonDisabled : ''}`}
              title="普段とは違う新しい知恵を授けます"
            >
              {loadingAdvice ? <Loader2 size={16} className={styles.spinAnimation} /> : <Shuffle size={16} />}
              <span>新たな知恵</span>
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
          <Loader2 size={32} color="#7c3aed" className={styles.spinAnimation} />
          <p className={styles.emptyStateText}>賢者が最適な提案を考えています...</p>
        </div>
      )}

      {geminiAdvice && (
        <div className={styles.adviceContainer}>
          <div className={styles.advicePanel}>
            <h3 className={styles.advicePanelTitle}>
              {diversityMode ? (
                <>
                  <Shuffle size={16} /> 多様性モード - 新しいチャレンジ
                </>
              ) : (
                <>
                  <GraduationCap size={16} /> 通常モード - あなた好みの提案
                </>
              )}
            </h3>
            <p className={styles.advicePanelText}>{geminiAdvice.summary}</p>
          </div>
          
          <div className={styles.adviceSection}>
            <h3 className={styles.adviceSectionTitle}>時間別提案</h3>
            {false && geminiAdvice?.freeTimeSlots?.map((slot, slotIndex) => {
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

            {/* 新しいフラットリストの提案表示 */}
            <div className={styles.suggestions}>
              {currentSuggestions.map((item) => {
                const categoryInfo = SUGGESTION_CATEGORIES.find(c => c.id === item.category);
                const IconComponent = categoryInfo?.icon || Coffee;
                const suggestionId = `${item.title}-${item.slotIndex}-${item.suggestionIndex}`;
                const correspondingSlot = item.correspondingSlot;
                const isAdding = addingToCalendar === suggestionId;
                return (
                  <div key={suggestionId} className={styles.suggestion}>
                    <div className={styles.timeSlotHeader}>
                      <Clock size={16} color="#6b7280" />
                      <span className={styles.timeSlotTitle}>{item.timeSlot}</span>
                      <span className={styles.timeSlotDuration}>({item.duration})</span>
                    </div>
                    <div className={styles.suggestionHeader}>
                      <div className={styles.suggestionTitle}>
                        <IconComponent size={16} color="#6b7280" />
                        <span className={styles.suggestionName}>{item.title}</span>
                        <span className={styles.suggestionTime}>{item.estimatedTime}</span>
                      </div>
                      <div className={styles.suggestionActions}>
                        <button
                          onClick={() => handleFeedbackToggle(
                            suggestionId,
                            'positive',
                            item.category,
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
                            item.category,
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
                            onClick={() => onAddToCalendar(item, correspondingSlot)}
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
                    <p className={styles.suggestionDescription}>{item.description}</p>
                    {categoryInfo && (
                      <div className={styles.suggestionCategory}>
                        <span className={styles.categoryLabel}>カテゴリー:</span>
                        <span className={`${styles.categoryTag} ${getCategoryStyle(item.category)}`}>
                          {categoryInfo.name}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className={styles.eventsHeader}>
                <div className={styles.paginationControls}>
                  <button
                    onClick={goToPrevPage}
                    disabled={currentPage === 0}
                    className={`${styles.paginationButton} ${currentPage === 0 ? styles.paginationButtonDisabled : ''}`}
                    aria-label="前のページ"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <div className={styles.paginationInfo}>
                    {`${currentPage + 1} / ${totalPages}`}
                  </div>
                  <button
                    onClick={goToNextPage}
                    disabled={currentPage >= totalPages - 1}
                    className={`${styles.paginationButton} ${currentPage >= totalPages - 1 ? styles.paginationButtonDisabled : ''}`}
                    aria-label="次のページ"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 学習状況の表示 */}
          {Object.keys(userPreferences.categories).length > 0 && (
            <div className={styles.learningPanel}>
              <h3 className={styles.learningTitle}><GraduationCap size={16} /> 学習済みの好み</h3>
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
          <GraduationCap className={styles.emptyStateIcon} size={64} />
          <h3 className={styles.emptyStateTitle}>賢者からの提案</h3>
          <p className={styles.emptyStateText}>
            カレンダーにログインして賢者の知恵を受け取る
          </p>
        </div>
      )}
    </div>
  );
};

export default AIAdviceSection;
