'use client';

import { useState, useEffect } from 'react';

export interface SageSettings {
  voiceEnabled: boolean;
  characterId: string | null;
  voiceSpeed: number;
  volume: number;
}

interface UseUserSageSettingsReturn {
  settings: SageSettings | null;
  loading: boolean;
  error: string | null;
  updateSettings: (settings: Partial<SageSettings>) => Promise<boolean>;
  refresh: () => Promise<void>;
}

const defaultSettings: SageSettings = {
  voiceEnabled: false,
  characterId: null,
  voiceSpeed: 1.0,
  volume: 1.0,
};

export function useUserSageSettings(): UseUserSageSettingsReturn {
  const [settings, setSettings] = useState<SageSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/users/sage-settings');
      
      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('認証が必要です');
        }
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || '設定の取得に失敗しました');
      }

      const data = await response.json();
      setSettings(data.settings || defaultSettings);

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '設定の取得に失敗しました';
      setError(errorMessage);
      console.error('Settings fetch error:', err);
      
      // エラー時はデフォルト設定を使用
      setSettings(defaultSettings);
    } finally {
      setLoading(false);
    }
  };

  const updateSettings = async (updates: Partial<SageSettings>): Promise<boolean> => {
    if (!settings) return false;

    try {
      setError(null);

      const response = await fetch('/api/users/sage-settings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updates),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || '設定の更新に失敗しました');
      }

      const data = await response.json();
      setSettings(data.settings);
      return true;

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '設定の更新に失敗しました';
      setError(errorMessage);
      console.error('Settings update error:', err);
      return false;
    }
  };

  const refresh = async () => {
    await fetchSettings();
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  return {
    settings,
    loading,
    error,
    updateSettings,
    refresh,
  };
}