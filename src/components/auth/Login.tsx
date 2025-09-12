"use client";
import { signIn } from "next-auth/react";
import { useState } from "react";
import styles from "@/app/page.module.css";
import UltimateAudioManager from '@/utils/ultimateAudioManager';

export default function Login() {
  const [showProviderSelector, setShowProviderSelector] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<'google' | 'apple' | null>(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isEntering, setIsEntering] = useState(false);
  const [appleCredentials, setAppleCredentials] = useState({
    email: '',
    password: ''
  });
  const totalPages = 20; // 表紙+19ページ
  const [zIndexCounter, setZIndexCounter] = useState(totalPages);

  // プロバイダー選択画面の表示
  if (showProviderSelector && !isAnimating) {
    return (
      <div className={styles.loginContainer}>
        <div className={styles.providerSelectorCard}>
          <h1 className={styles.providerTitle}>Vol5Project</h1>
          <p className={styles.providerSubtitle}>ログイン方法を選択してください</p>
          
          <button 
            onClick={() => {
              setSelectedProvider('google');
              setShowProviderSelector(false);
            }}
            className={`${styles.providerButton} ${styles.googleProviderButton}`}
          >
            <svg className={styles.googleIcon} viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Google でログイン
          </button>

          <button 
            onClick={() => {
              setSelectedProvider('apple');
              setShowProviderSelector(false);
            }}
            className={`${styles.providerButton} ${styles.appleProviderButton}`}
          >
            <svg className={styles.appleIcon} viewBox="0 0 24 24" fill="currentColor">
              <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
            </svg>
            Apple でログイン
          </button>
          
          <button 
            onClick={() => setShowProviderSelector(false)}
            className={styles.backToBookButton}
          >
            本のアニメーションで開始
          </button>
        </div>
      </div>
    );
  }

  // Apple認証フォーム
  if (selectedProvider === 'apple' && !isAnimating) {
    const handleAppleLogin = async () => {
      if (!appleCredentials.email || !appleCredentials.password) {
        alert('Apple IDとApp用パスワードを入力してください');
        return;
      }

      const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      if (!emailRegex.test(appleCredentials.email)) {
        alert('有効なApple ID（メールアドレス）を入力してください。');
        return;
      }

      if (!/^[A-Za-z0-9]{16}$/.test(appleCredentials.password)) {
        alert('App用パスワードは16文字の英数字である必要があります。');
        return;
      }

      signIn('apple-caldav', {
        email: appleCredentials.email,
        password: appleCredentials.password,
        callbackUrl: '/'
      });
    };

    return (
      <div className={styles.loginContainer}>
        <div className={styles.providerSelectorCard}>
          <h1 className={styles.providerTitle}>Apple ログイン</h1>
          <p className={styles.providerSubtitle}>Apple IDとApp用パスワードを入力してください</p>
          
          <div className={styles.formGroup}>
            <label className={styles.label}>Apple ID</label>
            <input
              type="email"
              value={appleCredentials.email}
              onChange={(e) => setAppleCredentials(prev => ({
                ...prev,
                email: e.target.value.trim().toLowerCase()
              }))}
              placeholder="your@icloud.com"
              className={styles.input}
            />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>App用パスワード</label>
            <input
              type="text"
              value={appleCredentials.password}
              onChange={(e) => {
                const cleanPassword = e.target.value.replace(/[-\s]/g, '').replace(/[^A-Za-z0-9]/g, '');
                setAppleCredentials(prev => ({
                  ...prev,
                  password: cleanPassword
                }));
              }}
              placeholder="16文字のApp用パスワード"
              className={styles.input}
              maxLength={16}
            />
          </div>

          <button 
            onClick={handleAppleLogin}
            className={`${styles.providerButton} ${styles.appleProviderButton}`}
          >
            Apple でログイン
          </button>

          <button 
            onClick={() => setSelectedProvider(null)}
            className={styles.backToBookButton}
          >
            戻る
          </button>
        </div>
      </div>
    );
  }

  const handleBookClick = async () => {
    if (isAnimating) return;
    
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
      let page = 1; // page-1から開始
      const flipInterval = setInterval(() => {
        // ページをめくる
        const pageElement = document.getElementById(`page-${page}`);
        if (pageElement) {
          pageElement.classList.add(styles.flipped);
          pageElement.style.zIndex = String(zIndexCounter);
          setZIndexCounter(prev => prev + 1);
        }
        
        page++;
        
        if (page >= 15) { // 15ページで停止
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
            setTimeout(() => {
              if (selectedProvider === 'google') {
                signIn("google");
              } else if (selectedProvider === 'apple') {
                // Apple認証の場合は認証情報が必要なのでプロバイダー選択に戻る
                setSelectedProvider('apple');
                setIsAnimating(false);
                setIsEntering(false);
              } else {
                // プロバイダーが選択されていない場合は選択画面を表示
                setShowProviderSelector(true);
                setIsAnimating(false);
                setIsEntering(false);
              }
            }, 2500);
            
          }, 300);
        }
      }, 80); // 約1.2秒で残りのページをめくる
    }, 800); // 表紙が開いてから0.8秒待機
  };

  return (
    <div className={styles.loginContainer}>
      <div className={styles.bookContainer}>
        <div 
          className={`${styles.book} ${isAnimating ? styles.bookAnimating : ''} ${isEntering ? styles.bookEntering : ''}`}
          onClick={handleBookClick}
        >
          {/* ページ（元のコード構造） */}
          {Array.from({ length: totalPages }, (_, i) => ( // 20ページ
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
                {i === 14 && ( // 最後にめくられるページ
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
        
        {!isAnimating && (
          <div className={styles.instruction}>
            本をクリックして知恵の帳を開く
          </div>
        )}
      </div>
      
      {/* 白フェードオーバーレイ */}
      <div className={`${styles.whiteOverlay} ${isEntering ? styles.whiteOverlayActive : ''}`} />
    </div>
  );
}