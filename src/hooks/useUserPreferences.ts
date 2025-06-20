import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { UserPreferences, SuggestionFeedback, TimeOfDay } from '../types/calendar';

export const useUserPreferences = () => {
  const { data: session } = useSession();
  const [userPreferences, setUserPreferences] = useState<UserPreferences>({
    categories: {},
    timePreferences: {},
    lastUpdated: new Date().toISOString()
  });

  useEffect(() => {
    if (session?.user?.id) {
      loadUserPreferences();
    }
  }, [session?.user?.id]);

  const getStorageKey = () => {
    return `calendar_user_preferences_${session?.user?.id || 'anonymous'}`;
  };

  const loadUserPreferences = () => {
    try {
      const saved = localStorage.getItem(getStorageKey());
      if (saved) {
        setUserPreferences(JSON.parse(saved));
      }
    } catch (error) {
      console.error('設定の読み込みに失敗:', error);
    }
  };

  const saveUserPreferences = (prefs: UserPreferences) => {
    try {
      localStorage.setItem(getStorageKey(), JSON.stringify(prefs));
      setUserPreferences(prefs);
    } catch (error) {
      console.error('設定の保存に失敗:', error);
    }
  };

  const handleSuggestionFeedback = (
    suggestionId: string, 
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
  };

  const getPreferredCategories = (limit: number = 3) => {
    return Object.entries(userPreferences.categories)
      .filter(([, data]) => data.score > 0.1)
      .sort(([, a], [, b]) => b.score - a.score)
      .slice(0, limit);
  };

  const getCategoryScore = (category: string): number => {
    return userPreferences.categories[category]?.score || 0;
  };

  const getCategoryFrequency = (category: string): number => {
    return userPreferences.categories[category]?.frequency || 0;
  };

  const getTimePreference = (category: string, timeOfDay: TimeOfDay): number => {
    return userPreferences.timePreferences[category]?.[timeOfDay] || 0;
  };

  return {
    userPreferences,
    handleSuggestionFeedback,
    getPreferredCategories,
    getCategoryScore,
    getCategoryFrequency,
    getTimePreference,
    saveUserPreferences,
  };
};