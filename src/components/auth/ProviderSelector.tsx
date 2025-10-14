'use client';

import { useState } from 'react';
import { signIn, getSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import styles from './ProviderSelector.module.css';

interface ProviderSelectorProps {
  onAuthStart?: (type: 'google' | 'apple', credentials?: {email: string, password: string}) => void;
}

export default function ProviderSelector({ onAuthStart }: ProviderSelectorProps) {
  const router = useRouter();
  const [selectedProvider, setSelectedProvider] = useState<'google' | 'apple' | null>(null);
  const [appleCredentials, setAppleCredentials] = useState({
    email: '',
    password: ''
  });

  const handleGoogleLogin = () => {
    if (onAuthStart) {
      // 本アニメーションを表示してからログイン
      onAuthStart('google');
    } else {
      // コールバックがない場合は直接ログイン
      signIn('google', { callbackUrl: '/' });
    }
  };

  const handleAppleLogin = async () => {
    // 入力チェック
    if (!appleCredentials.email || !appleCredentials.password) {
      alert('Apple IDとApp用パスワードを入力してください');
      return;
    }

    // Apple IDの形式チェック
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(appleCredentials.email)) {
      alert('有効なApple ID（メールアドレス）を入力してください。\n\n例: yourname@icloud.com, yourname@gmail.com');
      return;
    }

    // App用パスワードの形式チェック
    if (!/^[A-Za-z0-9]{16}$/.test(appleCredentials.password)) {
      alert(`App用パスワードは16文字の英数字である必要があります。

現在の入力: ${appleCredentials.password.length}文字

確認項目:
• ハイフン（-）は含めないでください
• スペースは含めないでください  
• 英数字のみ（例: abcdefghijklmnop）
• 必ず16文字

正しいApp用パスワードを確認してください。`);
      return;
    }

    // よくある問題をチェック
    if (appleCredentials.password.includes('-')) {
      alert('App用パスワードにハイフンが含まれています。ハイフンを除去した16文字の英数字を入力してください。');
      return;
    }

    console.log('Apple認証開始:', { email: appleCredentials.email });

    // まず接続テストAPIを実行
    try {
      console.log('CalDAV接続テスト実行中...');
      const testResponse = await fetch('/api/debug/caldav', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: appleCredentials.email,
          password: appleCredentials.password,
        }),
      });

      const testResult = await testResponse.json();
      
      if (!testResponse.ok) {
        console.error('CalDAV接続テストエラー:', testResult);
        alert(`CalDAV接続テストに失敗しました:\n\n${testResult.error}\n\n詳細: ${testResult.details}\n\nステップ: ${testResult.step}`);
        
        if (testResult.possibleCauses) {
          alert(`考えられる原因:\n${testResult.possibleCauses.map((cause: string, i: number) => `${i + 1}. ${cause}`).join('\n')}`);
        }
        return;
      }

      console.log('CalDAV接続テスト成功:', testResult);
    } catch (error) {
      console.error('CalDAV接続テストでエラー:', error);
      alert(`接続テストでエラーが発生しました: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }

    // 接続テストが成功したら認証を実行
    try {
      console.log('Apple認証開始...');
      if (onAuthStart) {
        // 本アニメーションを表示してからログイン
        onAuthStart('apple', {
          email: appleCredentials.email,
          password: appleCredentials.password
        });
      } else {
        // コールバックがない場合は直接ログイン
        const result = await signIn('apple-caldav', {
          email: appleCredentials.email,
          password: appleCredentials.password,
          redirect: false // リダイレクトを無効化
        });

        console.log('Apple認証結果:', result);

        if (result?.ok) {
          console.log('✅ 認証成功、ダッシュボードへリダイレクト');
          router.push('/');
        } else {
          console.error('❌ 認証失敗:', result?.error);
          alert(`認証に失敗しました: ${result?.error || '不明なエラー'}`);
        }
      }
    } catch (error) {
      console.error('Apple認証処理エラー:', error);
      alert(`Apple認証処理でエラーが発生しました: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  if (selectedProvider === null) {
    return (
      <div className={styles.container}>
        <div className={styles.card}>
          <h1 className={styles.title}>Vol5Project</h1>
          <p className={styles.subtitle}>ログイン方法を選択してください</p>
          
          <button 
            onClick={() => setSelectedProvider('google')}
            className={`${styles.providerButton} ${styles.googleButton}`}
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
            onClick={() => setSelectedProvider('apple')}
            className={`${styles.providerButton} ${styles.appleButton}`}
          >
            <svg className={styles.appleIcon} viewBox="0 0 24 24" fill="currentColor">
              <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
            </svg>
            Apple でログイン
          </button>
        </div>
      </div>
    );
  }

  if (selectedProvider === 'google') {
    return (
      <div className={styles.container}>
        <div className={styles.card}>
          <h1 className={styles.title}>Google ログイン</h1>
          <p className={styles.subtitle}>Googleアカウントでログインします</p>
          
          <button 
            onClick={handleGoogleLogin}
            className={`${styles.authButton} ${styles.googleButton}`}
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
            onClick={() => setSelectedProvider(null)}
            className={styles.backButton}
          >
            戻る
          </button>
        </div>
      </div>
    );
  }

  if (selectedProvider === 'apple') {
    return (
      <div className={styles.container}>
        <div className={styles.card}>
          <h1 className={styles.title}>Apple ログイン</h1>
          <p className={styles.subtitle}>Apple IDとApp用パスワードを入力してください</p>
          
          <div className={styles.formGroup}>
            <label htmlFor="apple-email" className={styles.label}>Apple ID</label>
            <input
              id="apple-email"
              type="email"
              value={appleCredentials.email}
              onChange={(e) => setAppleCredentials(prev => ({
                ...prev,
                email: e.target.value.trim().toLowerCase()
              }))}
              placeholder="your@icloud.com または your@gmail.com"
              className={styles.input}
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="apple-password" className={styles.label}>App用パスワード</label>
            <input
              id="apple-password"
              type="text"
              value={appleCredentials.password}
              onChange={(e) => {
                // ハイフンを自動除去し、英数字のみに
                const cleanPassword = e.target.value.replace(/[-\s]/g, '').replace(/[^A-Za-z0-9]/g, '');
                setAppleCredentials(prev => ({
                  ...prev,
                  password: cleanPassword
                }))
              }}
              onPaste={(e) => {
                e.preventDefault();
                const paste = e.clipboardData.getData('text');
                const cleanPassword = paste.replace(/[-\s]/g, '').replace(/[^A-Za-z0-9]/g, '').substring(0, 16);
                setAppleCredentials(prev => ({
                  ...prev,
                  password: cleanPassword
                }));
              }}
              placeholder="16文字のApp用パスワード（ハイフンは自動除去）"
              className={styles.input}
              maxLength={16}
              style={{ 
                fontFamily: 'monospace', 
                letterSpacing: '0.1em',
                backgroundColor: '#f8f9fa',
                border: '2px solid #ddd'
              }}
            />
          </div>

          <div className={styles.helpText}>
            <div style={{ marginBottom: '16px', padding: '12px', backgroundColor: '#fff3cd', border: '1px solid #ffeaa7', borderRadius: '4px' }}>
              <p><strong>⚠️ 「Invalid credentials」エラーの解決方法:</strong></p>
              <ol>
                <li><strong>既存のApp用パスワードを削除</strong></li>
                <li><strong>新しいApp用パスワードを生成</strong></li>
                <li><strong>ハイフンを除去してこのフォームに入力</strong></li>
              </ol>
            </div>
            
            <p><strong>📝 App用パスワードの生成手順:</strong></p>
            <ol>
              <li><a href="https://appleid.apple.com" target="_blank" rel="noopener noreferrer">Apple ID設定</a> にApple IDとパスワードでサインイン</li>
              <li>「サインインとセキュリティ」セクションに移動</li>
              <li>「App用パスワード」をクリック</li>
              <li>既存の「iCloud Calendar」や類似のパスワードがあれば削除</li>
              <li>「パスワードを生成...」をクリック</li>
              <li>ラベルに「iCloud Calendar」と入力</li>
              <li>生成された16文字のパスワード（例：abcd-efgh-ijkl-mnop）をコピー</li>
              <li><strong>ハイフンを除去</strong>して上記フォームに入力（例：abcdefghijklmnop）</li>
            </ol>
            
            <p><strong>🔍 事前確認項目:</strong></p>
            <ul>
              <li>✅ 2ファクタ認証が有効になっている</li>
              <li>✅ iCloudカレンダーが有効になっている</li>
              <li>✅ Apple IDでiCloud.comにサインインできる</li>
              <li>✅ 他のデバイスでiCloudカレンダーが同期されている</li>
            </ul>
            
            <p><strong>⚡ よくある間違い:</strong></p>
            <ul style={{ color: '#e74c3c' }}>
              <li>❌ 通常のApple IDパスワードを使用</li>
              <li>❌ 古いApp用パスワードを再利用</li>
              <li>❌ ハイフン付きでパスワードを入力</li>
              <li>❌ 2ファクタ認証が無効</li>
            </ul>
          </div>

          <button 
            onClick={handleAppleLogin}
            className={`${styles.authButton} ${styles.appleButton}`}
          >
            <svg className={styles.appleIcon} viewBox="0 0 24 24" fill="currentColor">
              <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
            </svg>
            Apple でログイン
          </button>

          <button 
            onClick={() => setSelectedProvider(null)}
            className={styles.backButton}
          >
            戻る
          </button>
        </div>
      </div>
    );
  }

  return null;
}