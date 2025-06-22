"use client"; // このファイルがクライアントコンポーネントであることを宣言

import { useEffect } from 'react';
import UltimateAudioManager from '@/utils/ultimateAudioManager';

// このコンポーネントは目に見えるUIを持たず、裏側で音声アンロックの副作用を実行するだけです。
export default function AudioUnlocker({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const audioManager = UltimateAudioManager.getInstance();

    const unlockAudio = () => {
      // まだロックされている場合のみアンロック処理を呼び出す
      if (audioManager.getStatus() === 'locked') {
        audioManager.unlock();
      }
      // 一度アンロックされたら、不要なイベントリスナーは削除してパフォーマンスを向上させる
      window.removeEventListener('click', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
    };

    // ユーザーによる様々な初回操作を捕捉してアンロックする
    window.addEventListener('click', unlockAudio);
    window.addEventListener('keydown', unlockAudio);
    window.addEventListener('touchstart', unlockAudio); // モバイル端末のタップ操作に対応

    // コンポーネントが不要になった際のクリーンアップ処理
    return () => {
      window.removeEventListener('click', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
    };
  }, []); // 空の依存配列により、このeffectはマウント時に一度だけ実行される

  // 受け取った子要素をそのまま返す
  return <>{children}</>;
}