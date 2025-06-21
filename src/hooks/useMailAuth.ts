'use client';

import { useCallback } from 'react';
import { useSession } from 'next-auth/react';

export interface UseMailAuthReturn {
  isAuthenticated: boolean;
  accessToken: string;
  initialize: (onSuccess?: (token: string) => void) => void;
  setError: (error: string) => void;
}

export const useMailAuth = (onError?: (error: string) => void): UseMailAuthReturn => {
  const { data: session } = useSession();
  
  const isAuthenticated = !!(session?.accessToken && session.accessToken !== null);
  const accessToken = session?.accessToken || '';
  
  console.log('useMailAuth - session:', !!session);
  console.log('useMailAuth - accessToken:', accessToken ? 'あり' : 'なし');
  console.log('useMailAuth - isAuthenticated:', isAuthenticated);

  const setError = useCallback((error: string) => {
    if (onError) {
      onError(error);
    }
  }, [onError]);

  const initialize = useCallback((onSuccess?: (token: string) => void) => {
    if (isAuthenticated && accessToken && accessToken !== '' && onSuccess) {
      onSuccess(accessToken);
    }
  }, [isAuthenticated, accessToken]);

  return {
    isAuthenticated,
    accessToken,
    initialize,
    setError
  };
};