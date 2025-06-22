"use client";
import { useState, useEffect, useRef } from "react"; // ★ useRef をインポート
import type { Session } from "next-auth";
import UserProfile from "./UserProfile";
import UltimateAudioManager from "@/utils/ultimateAudioManager";
import styles from "@/app/page.module.css";

type UserProfileLoaderProps = {
  session: Session;
};

const INTRO_SEEN_FLAG = "arsGramoriusIntroSeen";

export default function UserProfileLoader({ session }: UserProfileLoaderProps) {
  const [status, setStatus] = useState<'checking' | 'waitingForUser' | 'playingIntro' | 'finished'>('checking');
  // ★ 「再生処理を一度実行したか」を記憶するためのref
  const hasPlayedRef = useRef(false);

  useEffect(() => {
    const audioManager = UltimateAudioManager.getInstance();
    const handleStatusChange = (managerStatus: string) => {
      // ★ 再生条件に「まだ再生されていないこと」を追加
      if (
        managerStatus === 'ready' && 
        status === 'playingIntro' && 
        !hasPlayedRef.current 
      ) {
        // ★ フラグを立てて、二度とこのブロックに入らないようにする
        hasPlayedRef.current = true;
        audioManager.playRandomAudio();
      }
    };

    audioManager.addListener(handleStatusChange);
    return () => {
      audioManager.removeListener(handleStatusChange);
    };
  }, [status]); // statusの変更に応じてリスナーを再登録する

  useEffect(() => {
    const hasSeenIntro = sessionStorage.getItem(INTRO_SEEN_FLAG);
    if (hasSeenIntro) {
      setStatus('finished');
    } else {
      setStatus('waitingForUser');
    }
  }, []);

  const handleIntroStart = () => {
    if (status !== 'waitingForUser') return;
    setStatus('playingIntro');
    
    const audioManager = UltimateAudioManager.getInstance();
    audioManager.unlock();

    setTimeout(() => {
      sessionStorage.setItem(INTRO_SEEN_FLAG, 'true');
      setStatus('finished');
    }, 3000);
  };

  if (status === 'finished') {
    return <UserProfile session={session} />;
  }

  return (
    <div className={styles.greetingContainer}>
      <div className={styles.greetingText}>
        <h1 className={styles.arsGramorius}>アルス・グラモリウス</h1>
        
        {status === 'waitingForUser' && (
          <button onClick={handleIntroStart} className={styles.enterButton}>
            ENTER
          </button>
        )}
      </div>
    </div>
  );
}