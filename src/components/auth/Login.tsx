"use client";
import { signIn } from "next-auth/react";
import { useState } from "react";
import styles from "@/app/page.module.css";
import UltimateAudioManager from '@/utils/ultimateAudioManager';
import ProviderSelector from '@/components/auth/ProviderSelector';

export default function Login() {
  const [showAnimation, setShowAnimation] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isEntering, setIsEntering] = useState(false);
  const [authType, setAuthType] = useState<'google' | 'apple' | null>(null);
  const [appleCredentials, setAppleCredentials] = useState<{email: string, password: string} | null>(null);
  const totalPages = 20;
  const [zIndexCounter, setZIndexCounter] = useState(totalPages);

  // 本アニメーションを開始
  const startBookAnimation = (type: 'google' | 'apple', credentials?: {email: string, password: string}) => {
    setAuthType(type);
    if (credentials) {
      setAppleCredentials(credentials);
    }
    setShowAnimation(true);
    setIsAnimating(true);

    // ステージ1: 表紙をゆっくり開く
    setTimeout(() => {
      const coverPage = document.getElementById('page-0');
      if (coverPage) {
        coverPage.classList.add(styles.flipped);
        coverPage.style.zIndex = String(zIndexCounter);
        setZIndexCounter(prev => prev + 1);
      }
    }, 100);

    // ステージ2: 残りのページをめくる（表紙が開いてから）
    setTimeout(() => {
      let page = 1;
      const flipInterval = setInterval(() => {
        const pageElement = document.getElementById(`page-${page}`);
        if (pageElement) {
          pageElement.classList.add(styles.flipped);
          pageElement.style.zIndex = String(zIndexCounter);
          setZIndexCounter(prev => prev + 1);
        }

        page++;

        if (page >= 15) {
          clearInterval(flipInterval);

          // 本に入る演出開始
          setTimeout(() => {
            setIsEntering(true);

            // 音声再生
            const audioManager = UltimateAudioManager.getInstance();
            if (audioManager.getStatus() === 'ready') {
              audioManager.playRandomAudio();
            }

            // 白フェード後にログイン処理
            setTimeout(async () => {
              if (type === 'google') {
                signIn("google", { callbackUrl: '/' });
              } else if (type === 'apple' && credentials) {
                const result = await signIn('apple-caldav', {
                  email: credentials.email,
                  password: credentials.password,
                  redirect: false
                });

                console.log('Apple認証結果（アニメーション後）:', result);

                if (result?.ok) {
                  console.log('✅ 認証成功、ダッシュボードへリダイレクト');
                  window.location.href = '/';
                } else {
                  console.error('❌ 認証失敗:', result?.error);
                  alert(`認証に失敗しました: ${result?.error || '不明なエラー'}`);
                  // ログイン画面に戻る
                  window.location.href = '/';
                }
              }
            }, 2500);

          }, 300);
        }
      }, 80);
    }, 800);
  };

  // アニメーション表示中
  if (showAnimation) {
    return (
      <div className={styles.loginContainer}>
        <div className={styles.bookContainer}>
          <div
            className={`${styles.book} ${isAnimating ? styles.bookAnimating : ''} ${isEntering ? styles.bookEntering : ''}`}
          >
            {Array.from({ length: totalPages }, (_, i) => (
              <div
                key={i}
                id={`page-${i}`}
                className={styles.page}
                style={{ zIndex: totalPages - i }}
              >
                <div className={styles.pageFront}>
                  {i === 0 && (
                    <div className={styles.coverPage}>
                      <h1 className={styles.coverTitle}>知恵の帳</h1>
                      <p className={styles.coverSubtitle}>～ Ars Grammaticus ～</p>
                    </div>
                  )}
                  {i === 1 && (
                    <>
                      <h2>第一章</h2>
                      <p>知識の扉</p>
                    </>
                  )}
                  {i === 5 && (
                    <>
                      <h2>第二章</h2>
                      <p>賢者の道</p>
                    </>
                  )}
                  {i === 10 && (
                    <>
                      <h2>第三章</h2>
                      <p>叡智の奥義</p>
                    </>
                  )}
                  {i === 14 && (
                    <div className={styles.finalPage}>
                      <h1>始まりの章</h1>
                      <p>知恵の扉が今、開かれる</p>
                    </div>
                  )}
                </div>
                <div className={styles.pageBack}>
                  {i === 0 ? (
                    <p style={{color: '#8B4513'}}>古の叡智がここに...</p>
                  ) : (
                    <p>古の知識が眠る...</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 白フェードオーバーレイ */}
        <div className={`${styles.whiteOverlay} ${isEntering ? styles.whiteOverlayActive : ''}`} />
      </div>
    );
  }

  // プロバイダー選択画面
  return <ProviderSelector onAuthStart={startBookAnimation} />;
}
