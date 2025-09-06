'use client';

import { useSession } from 'next-auth/react';
import { useSearchParams } from 'next/navigation';
import AuthButton from "@/components/auth/AuthButton";
import Dashboard from "@/components/dashboard/Dashboard";
import styles from "./page.module.css";
import { Suspense } from 'react';

function HomeContent() {
  const { data: session, status } = useSession();
  const searchParams = useSearchParams();
  const error = searchParams.get('error');

  if (status === 'loading') {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.spinner}></div>
        <p>読み込み中...</p>
      </div>
    );
  }

  if (session) {
    return <Dashboard />;
  }

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        {error === 'authentication_required' && (
          <div className={styles.errorMessage}>
            認証が必要です。ログインしてください。
          </div>
        )}
        {error === 'token_expired' && (
          <div className={styles.errorMessage}>
            アクセストークンの有効期限が切れています。再度ログインしてください。
          </div>
        )}
        <AuthButton />
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <HomeContent />
    </Suspense>
  );
}