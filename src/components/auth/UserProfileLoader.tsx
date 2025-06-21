"use client";
import { useState, useEffect } from "react";
import type { Session } from "next-auth";
import UserProfile from "./UserProfile";
import UltimateAudioManager from "@/utils/ultimateAudioManager";
import styles from "@/app/page.module.css";

type UserProfileLoaderProps = {
  session: Session;
};

export default function UserProfileLoader({ session }: UserProfileLoaderProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [showGreeting, setShowGreeting] = useState(true);

  useEffect(() => {
    const audioManager = UltimateAudioManager.getInstance();

    console.log('UserProfileLoader mounted, audio status:', audioManager.getStatus());

    // 音声再生を開始（既に再生中でなければ）
    if (!audioManager.isCurrentlyPlaying()) {
      console.log('音声再生を開始します');
      audioManager.playRandomAudio();
    } else {
      console.log('音声は既に再生中またはロック中です');
    }

    // 3秒後にグリーティングを非表示にしてUserProfileを表示
    const timer = setTimeout(() => {
      setShowGreeting(false);
      setIsLoading(false);
    }, 3000);

    return () => {
      clearTimeout(timer);
      console.log('UserProfileLoader unmounted');
    };
  }, []);

  if (isLoading && showGreeting) {
    return (
      <div className={styles.greetingContainer}>
        <div className={styles.greetingText}>
          <h1 className={styles.arsGramorius}>アルス・グラモリウス</h1>
        </div>
      </div>
    );
  }

  return <UserProfile session={session} />;
}