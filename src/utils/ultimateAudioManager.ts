// utils/ultimateAudioManager.ts

// グローバルな型定義
declare global {
    interface Window {
      __AUDIO_MANAGER_STATE__?: {
        isPlaying: boolean;
        currentAudio: HTMLAudioElement | null;
        lockTimestamp: number;
      };
    }
  }
  
  class UltimateAudioManager {
    private static instance: UltimateAudioManager;
    private readonly LOCK_DURATION = 5000; // 5秒のロック期間
  
    private constructor() {
      // windowオブジェクトに状態を初期化
      if (typeof window !== 'undefined' && !window.__AUDIO_MANAGER_STATE__) {
        window.__AUDIO_MANAGER_STATE__ = {
          isPlaying: false,
          currentAudio: null,
          lockTimestamp: 0
        };
      }
    }
  
    public static getInstance(): UltimateAudioManager {
      if (!UltimateAudioManager.instance) {
        UltimateAudioManager.instance = new UltimateAudioManager();
      }
      return UltimateAudioManager.instance;
    }
  
    private getState() {
      if (typeof window === 'undefined') return null;
      return window.__AUDIO_MANAGER_STATE__;
    }
  
    private isLocked(): boolean {
      const state = this.getState();
      if (!state) return false;
      
      const now = Date.now();
      return state.isPlaying || (now - state.lockTimestamp < this.LOCK_DURATION);
    }
  
    private setLock(): void {
      const state = this.getState();
      if (state) {
        state.isPlaying = true;
        state.lockTimestamp = Date.now();
      }
    }
  
    private releaseLock(): void {
      const state = this.getState();
      if (state) {
        state.isPlaying = false;
        state.lockTimestamp = 0;
      }
    }
  
    public async playRandomAudio(): Promise<void> {
      // ロックチェック
      if (this.isLocked()) {
        console.log('音声マネージャーがロック中です。重複実行を防止しました。');
        return;
      }
  
      try {
        // ロックを設定
        this.setLock();
        
        const state = this.getState();
        if (!state) {
          throw new Error('Audio manager state is not available');
        }
  
        // 既存の音声があれば停止
        if (state.currentAudio) {
          state.currentAudio.pause();
          state.currentAudio.currentTime = 0;
          state.currentAudio = null;
        }
  
        console.log('音声ファイルリストを取得中...');
  
        // APIから音声ファイルリストを取得
        const response = await fetch('/api/audio');
        if (!response.ok) {
          throw new Error('音声ファイルリストの取得に失敗しました。');
        }
  
        const audioFiles: string[] = await response.json();
        
        if (audioFiles.length === 0) {
          console.warn('再生する音声ファイルが見つかりません。');
          this.releaseLock();
          return;
        }
  
        // ランダムに音声ファイルを選択
        const randomIndex = Math.floor(Math.random() * audioFiles.length);
        const randomAudioFile = audioFiles[randomIndex];
        const audioPath = `/audio/${randomAudioFile}`;
  
        console.log(`選択された音声ファイル: ${randomAudioFile}`);
  
        // 新しい音声オブジェクトを作成
        const audio = new Audio(audioPath);
        state.currentAudio = audio;
  
        // イベントリスナーを設定
        audio.addEventListener('ended', () => {
          console.log('音声再生完了');
          this.releaseLock();
          if (state.currentAudio === audio) {
            state.currentAudio = null;
          }
        });
  
        audio.addEventListener('error', (e) => {
          console.warn(`音声ファイルの再生に失敗しました: ${audioPath}`, e);
          this.releaseLock();
          if (state.currentAudio === audio) {
            state.currentAudio = null;
          }
        });
  
        // ロード完了を待つ
        audio.addEventListener('canplaythrough', () => {
          console.log('音声ファイルのロードが完了しました');
        });
  
        // 音声を再生
        await audio.play();
        console.log(`🎵 音声再生開始: ${randomAudioFile}`);
  
      } catch (error) {
        console.error('音声再生エラー:', error);
        this.releaseLock();
        const state = this.getState();
        if (state && state.currentAudio) {
          state.currentAudio = null;
        }
      }
    }
  
    public stopCurrent(): void {
      const state = this.getState();
      if (state && state.currentAudio) {
        state.currentAudio.pause();
        state.currentAudio.currentTime = 0;
        state.currentAudio = null;
      }
      this.releaseLock();
    }
  
    public isCurrentlyPlaying(): boolean {
      return this.isLocked();
    }
  
    public getStatus(): string {
      const state = this.getState();
      if (!state) return 'State not available';
      
      return `Playing: ${state.isPlaying}, Has Audio: ${!!state.currentAudio}, Lock Age: ${Date.now() - state.lockTimestamp}ms`;
    }
  }
  
  export default UltimateAudioManager;