import { useState, useCallback, useEffect } from 'react';
import { UserPreferences, TimeOfDay } from '@/types/calendar';
import { useSession } from 'next-auth/react';

export const useUserPreferences = () => {
  const { data: session } = useSession();
  const [userPreferences, setUserPreferences] = useState<UserPreferences>({
    categories: {},
    timePreferences: {},
    lastUpdated: new Date().toISOString()
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

<<<<<<< Updated upstream
  // localStorage データをデータベースに移行する関数
  const migrateLocalStorageToDatabase = useCallback(async (localPrefs: UserPreferences) => {
    try {
      const response = await fetch('/api/user/preferences/migrate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(localPrefs),
      });
      
      if (response.ok) {
        const result = await response.json();
        if (result.migrated) {
          console.log('LocalStorage data migrated to database successfully');
          setUserPreferences(result.preferences);
        }
      }
    } catch (error) {
      console.error('Migration failed:', error);
    }
  }, []);

  const loadUserPreferences = useCallback(async () => {
=======
  const loadUserPreferences = useCallback(async () => {
>>>>>>> Stashed changes
    if (!session?.user) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      // まずlocalStorageから既存データを確認
      const localData = localStorage.getItem('calendar_user_preferences');
      
      // データベースから設定を取得
      const response = await fetch('/api/user/preferences');
      
      if (response.ok) {
        const dbPreferences = await response.json();
        setUserPreferences(dbPreferences);
        
        // localStorageデータが存在し、DBにデータがない場合は移行
        if (localData && 
            (!dbPreferences.categories || Object.keys(dbPreferences.categories).length === 0)) {
          await migrateLocalStorageToDatabase(JSON.parse(localData));
        }
      } else if (localData) {
        // DBアクセス失敗時はlocalStorageをフォールバック
        const parsedLocal = JSON.parse(localData);
        setUserPreferences(parsedLocal);
        // バックグラウンドで移行を試行
        migrateLocalStorageToDatabase(parsedLocal).catch(console.error);
      }
    } catch (error) {
      console.error('設定の読み込みに失敗:', error);
      setError('設定の読み込みに失敗しました');
      
      // エラー時はlocalStorageから読み込み
      try {
        const saved = localStorage.getItem('calendar_user_preferences');
        if (saved) {
          setUserPreferences(JSON.parse(saved));
        }
      } catch (fallbackError) {
        console.error('localStorage fallback failed:', fallbackError);
      }
    } finally {
      setIsLoading(false);
    }
<<<<<<< Updated upstream
  }, [session, migrateLocalStorageToDatabase]);
=======
  }, [session, migrateLocalStorageToDatabase]);
>>>>>>> Stashed changes

  const saveUserPreferences = useCallback(async (prefs: UserPreferences) => {
    if (!session?.user) return;
    
    try {
      // データベースに保存
      const response = await fetch('/api/user/preferences', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(prefs),
      });
      
      if (response.ok) {
        const savedPrefs = await response.json();
        setUserPreferences(savedPrefs);
        // バックアップとしてlocalStorageにも保存
        localStorage.setItem('calendar_user_preferences', JSON.stringify(savedPrefs));
      } else {
        throw new Error('Database save failed');
      }
    } catch (error) {
      console.error('設定の保存に失敗:', error);
      setError('設定の保存に失敗しました');
      
      // フォールバック: localStorageに保存
      try {
        localStorage.setItem('calendar_user_preferences', JSON.stringify(prefs));
        setUserPreferences(prefs);
      } catch (fallbackError) {
        console.error('localStorage fallback save failed:', fallbackError);
      }
    }
  }, [session]);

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
  
  // セッション変更時に設定を自動読み込み
  useEffect(() => {
    if (session?.user) {
      loadUserPreferences();
    }
  }, [session, loadUserPreferences]);

  return {
    userPreferences,
    isLoading,
    error,
    loadUserPreferences,
    saveUserPreferences,
    handleSuggestionFeedback,
  };
};
