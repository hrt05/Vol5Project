'use client';

import { useSession } from 'next-auth/react';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

/**
 * プロバイダー認証統合hook
 * Google OAuth と Apple CalDAV の両方に対応
 */

export type Provider = 'google' | 'apple-caldav' | 'unknown';

export interface ProviderAuthState {
  // プロバイダー情報
  provider: Provider;
  isGoogle: boolean;
  isAppleCalDAV: boolean;

  // 認証状態
  isAuthenticated: boolean;
  isLoading: boolean;

  // Google OAuth用
  hasGoogleAuth: boolean;
  googleAccessToken: string | null;

  // Apple CalDAV用
  hasAppleCalDAVAuth: boolean;
  appleCalDAVEmail: string | null;
  appleCalDAVPassword: string | null;

  // エラー
  error: string | null;
}

export interface UseProviderAuthOptions {
  /**
   * 認証が必要な場合、自動的にホームページにリダイレクトするか
   * @default true
   */
  requireAuth?: boolean;

  /**
   * 特定のプロバイダーのみ許可するか
   * @default undefined (すべて許可)
   */
  requiredProvider?: Provider;

  /**
   * エラー時のコールバック
   */
  onError?: (error: string) => void;
}

/**
 * プロバイダー認証統合hook
 * @param options オプション設定
 * @returns プロバイダー認証状態
 */
export function useProviderAuth(options: UseProviderAuthOptions = {}): ProviderAuthState {
  const { requireAuth = true, requiredProvider, onError } = options;
  const { data: session, status } = useSession();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  // プロバイダー判定
  const provider: Provider = (session as any)?.provider || 'unknown';
  const isGoogle = provider === 'google';
  const isAppleCalDAV = provider === 'apple-caldav';

  // Google OAuth認証情報
  const googleAccessToken = isGoogle ? (session as any)?.accessToken || null : null;
  const hasGoogleAuth = isGoogle && !!googleAccessToken;

  // Apple CalDAV認証情報（セッションから取得）
  const appleCalDAVEmail = isAppleCalDAV ? ((session as any)?.appleCalDavEmail || session?.user?.email || null) : null;
  const appleCalDAVPassword = isAppleCalDAV ? ((session as any)?.appleCalDavPassword || null) : null;
  const hasAppleCalDAVAuth = isAppleCalDAV && !!appleCalDAVEmail && !!appleCalDAVPassword;

  // 認証状態
  const isAuthenticated = status === 'authenticated' && (hasGoogleAuth || hasAppleCalDAVAuth);
  const isLoading = status === 'loading';

  // 認証チェック
  useEffect(() => {
    if (status === 'loading') return;

    // 未認証の場合
    if (status === 'unauthenticated') {
      if (requireAuth) {
        const errorMsg = 'Authentication required';
        setError(errorMsg);
        if (onError) onError(errorMsg);
        router.push('/?error=authentication_required');
      }
      return;
    }

    // 認証済みだが、プロバイダーが不明
    if (status === 'authenticated' && provider === 'unknown') {
      const errorMsg = 'Unknown provider';
      setError(errorMsg);
      if (onError) onError(errorMsg);
      return;
    }

    // Google認証の場合、アクセストークンをチェック
    if (isGoogle && !googleAccessToken) {
      const errorMsg = 'Google access token expired';
      setError(errorMsg);
      if (onError) onError(errorMsg);
      if (requireAuth) {
        router.push('/?error=token_expired');
      }
      return;
    }

    // Apple CalDAV認証の場合、認証情報をチェック
    if (isAppleCalDAV && (!appleCalDAVEmail || !appleCalDAVPassword)) {
      const errorMsg = 'Apple CalDAV credentials missing';
      setError(errorMsg);
      if (onError) onError(errorMsg);
      if (requireAuth) {
        router.push('/?error=caldav_auth_required');
      }
      return;
    }

    // 特定のプロバイダーが必要な場合
    if (requiredProvider && provider !== requiredProvider) {
      const errorMsg = `Provider mismatch: expected ${requiredProvider}, got ${provider}`;
      setError(errorMsg);
      if (onError) onError(errorMsg);
      return;
    }

    // すべてのチェックをパス
    setError(null);
  }, [status, provider, googleAccessToken, appleCalDAVEmail, appleCalDAVPassword, requireAuth, requiredProvider, isGoogle, isAppleCalDAV, router, onError]);

  return {
    // プロバイダー情報
    provider,
    isGoogle,
    isAppleCalDAV,

    // 認証状態
    isAuthenticated,
    isLoading,

    // Google OAuth用
    hasGoogleAuth,
    googleAccessToken,

    // Apple CalDAV用
    hasAppleCalDAVAuth,
    appleCalDAVEmail,
    appleCalDAVPassword,

    // エラー
    error
  };
}

/**
 * プロバイダー名を取得するヘルパー関数
 * @param provider プロバイダー種別
 * @returns プロバイダー表示名
 */
export function getProviderDisplayName(provider: Provider): string {
  switch (provider) {
    case 'google':
      return 'Google';
    case 'apple-caldav':
      return 'Apple CalDAV';
    default:
      return 'Unknown';
  }
}

/**
 * プロバイダーアイコンの絵文字を取得するヘルパー関数
 * @param provider プロバイダー種別
 * @returns プロバイダーアイコン
 */
export function getProviderIcon(provider: Provider): string {
  switch (provider) {
    case 'google':
      return '🔵'; // Google色
    case 'apple-caldav':
      return '🍎'; // Apple
    default:
      return '❓';
  }
}
