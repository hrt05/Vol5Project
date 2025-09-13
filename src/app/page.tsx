'use client';

import { useSession } from 'next-auth/react';
import AuthButton from "@/components/auth/AuthButton";
import Dashboard from "@/components/dashboard/Dashboard";
import styles from "./page.module.css";
import { Suspense } from 'react';

function HomeContent() {
  const { data: session, status } = useSession();

  // デバッグログを追加
  console.log('=== HomeContent デバッグ ===');
  console.log('Status:', status);
  console.log('Session:', session);
  console.log('User:', session?.user);
  console.log('Provider:', session?.provider);
  console.log('Has AppleCalDAV data:', !!(session?.appleCalDavEmail && session?.appleCalDavPassword));

  if (status === 'loading') {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.spinner}></div>
        <p>読み込み中...</p>
      </div>
    );
  }

  if (session) {
    console.log('✅ セッション存在 - ダッシュボード表示');
    return <Dashboard />;
  }

  console.log('❌ セッションなし - ログインボタン表示');
  return <AuthButton />;
}

export default function Home() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <HomeContent />
    </Suspense>
  );
}
