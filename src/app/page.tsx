'use client';

import { useSession } from 'next-auth/react';
import AuthButton from "@/components/auth/AuthButton";
import Dashboard from "@/components/dashboard/Dashboard";
import styles from "./page.module.css";
import { Suspense } from 'react';

function HomeContent() {
  const { data: session, status } = useSession();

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

  return <AuthButton />;
}

export default function Home() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <HomeContent />
    </Suspense>
  );
}
