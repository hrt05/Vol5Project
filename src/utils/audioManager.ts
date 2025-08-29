// utils/audioManager.ts
class AudioManager {
    private static instance: AudioManager;
    private currentAudio: HTMLAudioElement | null = null;
    private isPlaying = false;
    private playbackLock = false; // 追加: より強力なロック機構
  
    private constructor() {}
  
    public static getInstance(): AudioManager {
      if (!AudioManager.instance) {
        AudioManager.instance = new AudioManager();
      }
      return AudioManager.instance;
    }
  
    public async playRandomAudio(): Promise<void> {
      // 既に音声が再生中またはロック中の場合は何もしない
      if (this.isPlaying || this.playbackLock) {
        console.log('音声は既に再生中またはロック中です');
        return;
      }
  
      try {
        // 二重実行を防ぐためのロック
        this.playbackLock = true;
        this.isPlaying = true;
  
        // 既存の音声があれば停止
        this.stopCurrent();
  
        // APIから音声ファイルリストを取得
        const response = await fetch('/api/audio');
        if (!response.ok) {
          throw new Error('音声ファイルリストの取得に失敗しました。');
        }
  
        const audioFiles: string[] = await response.json();
        
        if (audioFiles.length === 0) {
          console.warn('再生する音声ファイルが見つかりません。');
          this.isPlaying = false;
          return;
        }
  
        // ランダムに音声ファイルを選択
        const randomIndex = Math.floor(Math.random() * audioFiles.length);
        const randomAudioFile = audioFiles[randomIndex];
        const audioPath = `/audio/${randomAudioFile}`;
  
        // 新しい音声オブジェクトを作成
        this.currentAudio = new Audio(audioPath);
  
        // イベントリスナーを設定
        this.currentAudio.addEventListener('ended', () => {
          this.isPlaying = false;
          this.playbackLock = false;
          this.currentAudio = null;
          console.log('音声再生完了');
        });
  
        this.currentAudio.addEventListener('error', () => {
          console.warn(`音声ファイルの再生に失敗しました: ${audioPath}`);
          this.isPlaying = false;
          this.playbackLock = false;
          this.currentAudio = null;
        });
  
        // 音声を再生
        await this.currentAudio.play();
        console.log(`音声再生開始: ${randomAudioFile}`);
  
      } catch (error) {
        console.error('音声再生エラー:', error);
        this.isPlaying = false;
        this.playbackLock = false;
        this.currentAudio = null;
      }
    }
  
    public stopCurrent(): void {
      if (this.currentAudio) {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
        this.currentAudio = null;
      }
      this.isPlaying = false;
      this.playbackLock = false;
    }
  
    public isCurrentlyPlaying(): boolean {
      return this.isPlaying;
    }
  }
  
  export default AudioManager;