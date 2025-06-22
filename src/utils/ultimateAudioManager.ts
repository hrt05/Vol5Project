type AudioStatus = 'locked' | 'ready' | 'playing' | 'error';
type Listener = (status: AudioStatus) => void;

// シングルトンパターンでオーディオマネージャーを実装
export default class UltimateAudioManager {
  private static instance: UltimateAudioManager;

  private status: AudioStatus = 'locked';
  private audioContext: AudioContext | null = null;
  private audioFiles: string[] = [];
  private currentAudio: HTMLAudioElement | null = null;
  private listeners: Listener[] = [];

  // プライベートコンストラクタで外部からのnewを禁止
  private constructor() {
    this.initialize();
  }

  // インスタンスを取得する唯一の静的メソッド
  public static getInstance(): UltimateAudioManager {
    if (!UltimateAudioManager.instance) {
      UltimateAudioManager.instance = new UltimateAudioManager();
    }
    return UltimateAudioManager.instance;
  }

  // 初期化処理：音声ファイルリストを取得
  private async initialize() {
    try {
      const response = await fetch('/api/audio');
      if (!response.ok) throw new Error('Failed to fetch audio list');
      this.audioFiles = await response.json();
    } catch (error) {
      console.error(error);
      this.setStatus('error');
    }
  }

  // 状態を更新し、リスナーに通知する
  private setStatus(newStatus: AudioStatus) {
    if (this.status === newStatus) return;
    this.status = newStatus;
    console.log(`AudioManager status changed to: ${newStatus}`);
    // 登録されている全てのリスナーに新しい状態を通知
    this.listeners.forEach(listener => listener(this.status));
  }

  // 外部から状態を取得する
  public getStatus(): AudioStatus {
    return this.status;
  }

  // ユーザーの初回操作で呼び出すアンロック処理
  public unlock() {
    if (this.status !== 'locked') return;
    
    // AudioContextを作成することで、多くのブラウザで音声再生が許可される
    this.audioContext = new AudioContext();
    this.audioContext.resume().then(() => {
        // アンロックに成功したらステータスを 'ready' に変更
        this.setStatus('ready');
        console.log('Audio unlocked.');
    });
  }

  // ランダムな音声を再生する
  public playRandomAudio() {
    // ★ 修正点: 再生条件を 'ready' のみ に限定する
    if (this.status !== 'ready') {
      console.warn(`Cannot play. Status is '${this.status}', but must be 'ready'.`);
      return;
    }
    
    // 既存の音声を停止
    if (this.currentAudio) {
      this.currentAudio.pause();
    }

    if (this.audioFiles.length === 0) {
        console.warn('Cannot play. Audio file list is empty.');
        return;
    }

    const randomIndex = Math.floor(Math.random() * this.audioFiles.length);
    const audioPath = `/audio/${this.audioFiles[randomIndex]}`;
    
    this.currentAudio = new Audio(audioPath);
    this.setStatus('playing');

    this.currentAudio.addEventListener('ended', () => {
      this.setStatus('ready'); // 再生が終わったら 'ready' に戻す
    });

    this.currentAudio.addEventListener('error', () => {
      console.error(`Failed to play ${audioPath}`);
      this.setStatus('error');
    });

    this.currentAudio.play();
  }
  
  public isCurrentlyPlaying(): boolean {
      return this.status === 'playing';
  }

  // イベントリスナーを登録する
  public addListener(listener: Listener) {
    this.listeners.push(listener);
  }

  // イベントリスナーを解除する（メモリリーク防止に重要）
  public removeListener(listener: Listener) {
    this.listeners = this.listeners.filter(l => l !== listener);
  }
}