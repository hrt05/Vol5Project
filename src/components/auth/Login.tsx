"use client";
import { signIn } from "next-auth/react";
import { useState } from "react";
import styles from "@/app/page.module.css";
import UltimateAudioManager from '@/utils/ultimateAudioManager';
import ProviderSelector from './ProviderSelector';

export default function Login() {
  const [showProviderSelector, setShowProviderSelector] = useState(true);
  const [selectedProvider, setSelectedProvider] = useState<'google' | 'apple' | null>(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isEntering, setIsEntering] = useState(false);
  const totalPages = 20; // 表紙+19ページ
  const [zIndexCounter, setZIndexCounter] = useState(totalPages);

  // プロバイダーが選択されたら本のアニメーションを開始
  if (showProviderSelector) {
    return <ProviderSelector />;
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
              signIn("google", { callbackUrl: '/' });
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