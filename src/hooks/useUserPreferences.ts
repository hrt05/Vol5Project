import { useState, useCallback } from 'react';
import { UserPreferences, TimeOfDay } from '@/types/calendar';

export const useUserPreferences = () => {
  const [userPreferences, setUserPreferences] = useState<UserPreferences>({
    categories: {},
    timePreferences: {},
    lastUpdated: new Date().toISOString()
  });

  const loadUserPreferences = useCallback(() => {
    try {
      const saved = localStorage.getItem('calendar_user_preferences');
      if (saved) {
        setUserPreferences(JSON.parse(saved));
      }
    } catch (error) {
      console.error('設定の読み込みに失敗:', error);
    }
  }, []);

  const saveUserPreferences = useCallback((prefs: UserPreferences) => {
    try {
      localStorage.setItem('calendar_user_preferences', JSON.stringify(prefs));
      setUserPreferences(prefs);
    } catch (error) {
      console.error('設定の保存に失敗:', error);
    }
  }, []);

  const handleSuggestionFeedback = useCallback((
    _suggestionId: string, 
    rating: 'positive' | 'negative', 
    category: string, 
    timeOfDay: TimeOfDay
  ) => {
    const newPrefs = { ...userPreferences };
    
    // カテゴリー好みを更新
    if (!newPrefs.categories[category]) {
      newPrefs.categories[category] = { score: 0, frequency: 0 };
    }
    
    const currentScore = newPrefs.categories[category].score;
    const frequency = newPrefs.categories[category].frequency + 1;
    
    // スコア更新（-1 to 1の範囲）
    const feedbackValue = rating === 'positive' ? 0.2 : -0.2;
    const newScore = Math.max(-1, Math.min(1, currentScore + feedbackValue));
    
    newPrefs.categories[category] = {
      score: newScore,
      frequency: frequency
    };
    
    // 時間帯好みを更新
    if (!newPrefs.timePreferences[category]) {
      newPrefs.timePreferences[category] = { morning: 0, afternoon: 0, evening: 0 };
    }
    
    const timeScore = newPrefs.timePreferences[category][timeOfDay];
    newPrefs.timePreferences[category][timeOfDay] = Math.max(-1, Math.min(1, timeScore + feedbackValue));
    
    newPrefs.lastUpdated = new Date().toISOString();
    saveUserPreferences(newPrefs);
  }, [userPreferences, saveUserPreferences]);

  return {
    userPreferences,
    loadUserPreferences,
    saveUserPreferences,
    handleSuggestionFeedback,
  };
};