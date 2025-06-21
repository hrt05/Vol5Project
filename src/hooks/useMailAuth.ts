'use client';

import { useState, useCallback } from 'react';

// Google API の型定義拡張
interface TokenClient {
  requestAccessToken: (options: { prompt: string }) => void;
}

declare global {
  interface Window {
    tokenClient?: TokenClient;
  }
}

export interface UseMailAuthReturn {
  isAuthenticated: boolean;
  accessToken: string;
  initialize: (onSuccess?: (token: string) => void) => void;
  signIn: () => void;
  signOut: () => void;
  setError: (error: string) => void;
}

export const useMailAuth = (onError?: (error: string) => void): UseMailAuthReturn => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [accessToken, setAccessToken] = useState<string>('');

  const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const SCOPES = 'https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/calendar';

  const setError = useCallback((error: string) => {
    if (onError) {
      onError(error);
    }
  }, [onError]);

  const initializeGIS = useCallback((onSuccess?: (token: string) => void): void => {
    try {
      if (!CLIENT_ID) {
        setError('Google Client IDが設定されていません。環境変数NEXT_PUBLIC_GOOGLE_CLIENT_IDを確認してください。');
        return;
      }

      if (window.google && window.google.accounts) {
        window.tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: CLIENT_ID,
          scope: SCOPES,
          callback: (response: { access_token?: string; error?: string }) => {
            if (response.access_token) {
              setAccessToken(response.access_token);
              setIsAuthenticated(true);
              setError('');
              
              if (onSuccess) {
                onSuccess(response.access_token);
              }
            } else {
              setError('認証に失敗しました');
            }
          }
        });
      } else {
        setError('Google Identity Services が読み込まれていません');
      }
    } catch {
      setError('Google Identity Services の初期化に失敗しました');
    }
  }, [CLIENT_ID, SCOPES, setError]);

  const initialize = useCallback((onSuccess?: (token: string) => void) => {
    const initializeAPIs = async (): Promise<void> => {
      const waitForGIS = (): Promise<void> => new Promise((resolve, reject) => {
        let attempts = 0;
        const interval = setInterval(() => {
          if (window.google && window.google.accounts) {
            clearInterval(interval);
            resolve();
          } else if (++attempts > 50) {
            clearInterval(interval);
            reject(new Error('Google Identity Servicesの読み込みがタイムアウトしました。'));
          }
        }, 100);
      });

      try {
        await waitForGIS();
        initializeGIS(onSuccess);
      } catch {
        setError('Google APIの初期化に失敗しました');
      }
    };
    initializeAPIs();
  }, [initializeGIS, setError]);

  const signIn = useCallback((): void => {
    try {
      if (window.tokenClient) {
        window.tokenClient.requestAccessToken({ prompt: 'consent' });
      } else {
        setError('認証クライアントが初期化されていません');
      }
    } catch {
      setError('サインインに失敗しました');
    }
  }, [setError]);

  const signOut = useCallback((): void => {
    try {
      if (accessToken) {
        window.google.accounts.oauth2.revoke(accessToken);
      }
      setAccessToken('');
      setIsAuthenticated(false);
      setError('');
    } catch {
      setError('サインアウトに失敗しました');
    }
  }, [accessToken, setError]);

  // 環境変数のチェック
  if (!CLIENT_ID) {
    console.error('NEXT_PUBLIC_GOOGLE_CLIENT_ID が設定されていません');
  }

  return {
    isAuthenticated,
    accessToken,
    initialize,
    signIn,
    signOut,
    setError
  };
};