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

  // localStorage 繝・・繧ｿ繧偵ョ繝ｼ繧ｿ繝吶・繧ｹ縺ｫ遘ｻ陦後☆繧矩未謨ｰ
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
    if (!session?.user) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      // 縺ｾ縺嗟ocalStorage縺九ｉ譌｢蟄倥ョ繝ｼ繧ｿ繧堤｢ｺ隱・
      const localData = localStorage.getItem('calendar_user_preferences');
      
      // 繝・・繧ｿ繝吶・繧ｹ縺九ｉ險ｭ螳壹ｒ蜿門ｾ・
      const response = await fetch('/api/user/preferences');
      
      if (response.ok) {
        const dbPreferences = await response.json();
        setUserPreferences(dbPreferences);
        
        // localStorage繝・・繧ｿ縺悟ｭ伜惠縺励．B縺ｫ繝・・繧ｿ縺後↑縺・ｴ蜷医・遘ｻ陦・
        if (localData && 
            (!dbPreferences.categories || Object.keys(dbPreferences.categories).length === 0)) {
          await migrateLocalStorageToDatabase(JSON.parse(localData));
        }
      } else if (localData) {
        // DB繧｢繧ｯ繧ｻ繧ｹ螟ｱ謨玲凾縺ｯlocalStorage繧偵ヵ繧ｩ繝ｼ繝ｫ繝舌ャ繧ｯ
        const parsedLocal = JSON.parse(localData);
        setUserPreferences(parsedLocal);
        // 繝舌ャ繧ｯ繧ｰ繝ｩ繧ｦ繝ｳ繝峨〒遘ｻ陦後ｒ隧ｦ陦・
        migrateLocalStorageToDatabase(parsedLocal).catch(console.error);
      }
    } catch (error) {
      console.error('險ｭ螳壹・隱ｭ縺ｿ霎ｼ縺ｿ縺ｫ螟ｱ謨・', error);
      setError('險ｭ螳壹・隱ｭ縺ｿ霎ｼ縺ｿ縺ｫ螟ｱ謨励＠縺ｾ縺励◆');
      
      // 繧ｨ繝ｩ繝ｼ譎ゅ・localStorage縺九ｉ隱ｭ縺ｿ霎ｼ縺ｿ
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
  }, [session, migrateLocalStorageToDatabase]);

  const saveUserPreferences = useCallback(async (prefs: UserPreferences) => {
    if (!session?.user) return;
    
    try {
      // 繝・・繧ｿ繝吶・繧ｹ縺ｫ菫晏ｭ・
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
        // 繝舌ャ繧ｯ繧｢繝・・縺ｨ縺励※localStorage縺ｫ繧ゆｿ晏ｭ・
        localStorage.setItem('calendar_user_preferences', JSON.stringify(savedPrefs));
      } else {
        throw new Error('Database save failed');
      }
    } catch (error) {
      console.error('險ｭ螳壹・菫晏ｭ倥↓螟ｱ謨・', error);
      setError('險ｭ螳壹・菫晏ｭ倥↓螟ｱ謨励＠縺ｾ縺励◆');
      
      // 繝輔か繝ｼ繝ｫ繝舌ャ繧ｯ: localStorage縺ｫ菫晏ｭ・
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
    
    // 繧ｫ繝・ざ繝ｪ繝ｼ螂ｽ縺ｿ繧呈峩譁ｰ
    if (!newPrefs.categories[category]) {
      newPrefs.categories[category] = { score: 0, frequency: 0 };
    }
    
    const currentScore = newPrefs.categories[category].score;
    const frequency = newPrefs.categories[category].frequency + 1;
    
    // 繧ｹ繧ｳ繧｢譖ｴ譁ｰ・・1 to 1縺ｮ遽・峇・・
    const feedbackValue = rating === 'positive' ? 0.2 : -0.2;
    const newScore = Math.max(-1, Math.min(1, currentScore + feedbackValue));
    
    newPrefs.categories[category] = {
      score: newScore,
      frequency: frequency
    };
    
    // 譎る俣蟶ｯ螂ｽ縺ｿ繧呈峩譁ｰ
    if (!newPrefs.timePreferences[category]) {
      newPrefs.timePreferences[category] = { morning: 0, afternoon: 0, evening: 0 };
    }
    
    const timeScore = newPrefs.timePreferences[category][timeOfDay];
    newPrefs.timePreferences[category][timeOfDay] = Math.max(-1, Math.min(1, timeScore + feedbackValue));
    
    newPrefs.lastUpdated = new Date().toISOString();
    saveUserPreferences(newPrefs);
  }, [userPreferences, saveUserPreferences]);
  
  // 繧ｻ繝・す繝ｧ繝ｳ螟画峩譎ゅ↓險ｭ螳壹ｒ閾ｪ蜍戊ｪｭ縺ｿ霎ｼ縺ｿ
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

