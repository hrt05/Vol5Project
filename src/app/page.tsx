'use client';

import { useSearchParams } from 'next/navigation';
import AuthButton from "@/components/auth/AuthButton";
import styles from "./page.module.css";
import { Suspense } from 'react';

function HomeContent() {
  const searchParams = useSearchParams();
  const error = searchParams.get('error');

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