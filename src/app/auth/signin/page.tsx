'use client';

import { signIn, getProviders } from 'next-auth/react';
import { useEffect, useState } from 'react';
import styles from './signin.module.css';

interface Provider {
  id: string;
  name: string;
  type: string;
  signinUrl: string;
  callbackUrl: string;
}

export default function SignInPage() {
  const [providers, setProviders] = useState<Record<string, Provider> | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const fetchProviders = async () => {
      const res = await getProviders();
      setProviders(res);
    };
    fetchProviders();
  }, []);

  const handleSignIn = async (providerId: string) => {
    setIsLoading(true);
    await signIn(providerId, { callbackUrl: '/' });
  };

  const getProviderIcon = (providerId: string) => {
    switch (providerId) {
      case 'google':
        return '🔍';
      case 'azure-ad':
        return '📧';
      case 'apple':
        return '🍎';
      default:
        return '🔐';
    }
  };

  const getProviderDescription = (providerId: string) => {
    switch (providerId) {
      case 'google':
        return 'Gmail・Google Calendar・Google Drive';
      case 'azure-ad':
        return 'Outlook・OneDrive・Microsoft Calendar';
      case 'apple':
        return 'iCloud・Apple Calendar・Apple Mail';
      default:
        return '';
    }
  };

  if (!providers) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>
          <div className={styles.spinner}></div>
          <p>プロバイダーを読み込み中...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.header}>
          <h1 className={styles.title}>アカウント連携</h1>
          <p className={styles.subtitle}>
            利用したいサービスを選択して連携してください
          </p>
        </div>

        <div className={styles.providersGrid}>
          {Object.values(providers).map((provider) => (
            <button
              key={provider.id}
              className={styles.providerButton}
              onClick={() => handleSignIn(provider.id)}
              disabled={isLoading}
            >
              <div className={styles.providerIcon}>
                {getProviderIcon(provider.id)}
              </div>
              <div className={styles.providerInfo}>
                <h3 className={styles.providerName}>{provider.name}</h3>
                <p className={styles.providerDescription}>
                  {getProviderDescription(provider.id)}
                </p>
              </div>
              <div className={styles.providerArrow}>→</div>
            </button>
          ))}
        </div>

        <div className={styles.notice}>
          <p>
            ※ 複数のサービスを連携することで、統合されたメール・カレンダー管理が可能になります
          </p>
        </div>
      </div>
      
      {isLoading && (
        <div className={styles.loadingOverlay}>
          <div className={styles.loadingCard}>
            <div className={styles.spinner}></div>
            <p>認証中...</p>
          </div>
        </div>
      )}
    </div>
  );
}