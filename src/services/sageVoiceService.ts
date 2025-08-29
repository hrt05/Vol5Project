// src/services/sageVoiceService.ts

export interface VoiceGenerationOptions {
  characterId: string;
  speed?: number;
  volume?: number;
  format?: string;
}

export interface VoiceGenerationResult {
  success: boolean;
  audioUrl?: string;
  error?: string;
  characterId: string;
  originalText: string;
  processedText: string;
}

export class SageVoiceService {
  private static instance: SageVoiceService;
  private readonly MAX_RETRIES = 3;
  private readonly RETRY_DELAY = 1000; // 1秒

  static getInstance(): SageVoiceService {
    if (!SageVoiceService.instance) {
      SageVoiceService.instance = new SageVoiceService();
    }
    return SageVoiceService.instance;
  }

  async generateVoice(
    text: string,
    options: VoiceGenerationOptions
  ): Promise<VoiceGenerationResult> {
    const { characterId, speed = 1.0, volume = 1.0, format = 'wav' } = options;

    // テキストの前処理
    const processedText = this.preprocessTextForVoice(text);

    if (!processedText.trim()) {
      return {
        success: false,
        error: 'Empty text after processing',
        characterId,
        originalText: text,
        processedText,
      };
    }

    let lastError: Error | null = null;

    // リトライロジック
    for (let attempt = 1; attempt <= this.MAX_RETRIES; attempt++) {
      try {
        const audioUrl = await this.callNijiVoiceAPI(processedText, {
          characterId,
          speed,
          volume,
          format,
        });

        return {
          success: true,
          audioUrl,
          characterId,
          originalText: text,
          processedText,
        };

      } catch (error) {
        lastError = error as Error;
        console.warn(`Voice generation attempt ${attempt} failed:`, error);

        // 最後の試行でない場合は待機
        if (attempt < this.MAX_RETRIES) {
          await this.sleep(this.RETRY_DELAY * attempt);
        }
      }
    }

    return {
      success: false,
      error: lastError?.message || 'Unknown error',
      characterId,
      originalText: text,
      processedText,
    };
  }

  private async callNijiVoiceAPI(
    text: string,
    options: VoiceGenerationOptions
  ): Promise<string> {
    const { characterId, speed } = options;

    // NIJIVOICE APIを直接呼び出し
    const apiKey = process.env.NIJIVOICE_API_KEY;
    if (!apiKey) {
      throw new Error('NIJIVOICE_API_KEY is not configured');
    }

    console.log('🔊 [SageVoiceService] Calling NIJIVOICE API directly for:', characterId);
    
    const response = await fetch(`https://api.nijivoice.com/api/platform/v1/voice-actors/${characterId}/generate-voice`, {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'x-api-key': apiKey,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        format: 'wav',
        script: text,
        speed: speed?.toString() || '1.0'
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`NIJIVOICE API failed: ${response.status} - ${errorText}`);
    }

    const responseData = await response.json();
    console.log('🔊 [SageVoiceService] NIJIVOICE response:', responseData);

    // Google Cloud StorageのURLを直接返す（データベース保存用）
    if (responseData.generatedVoice && responseData.generatedVoice.audioFileUrl) {
      console.log('🔊 [SageVoiceService] Returning direct Google Cloud Storage URL');
      console.log('🔊 [SageVoiceService] URL:', responseData.generatedVoice.audioFileUrl);
      return responseData.generatedVoice.audioFileUrl;
    } else {
      throw new Error('audioFileUrl not found in NIJIVOICE response');
    }
  }

  private preprocessTextForVoice(text: string): string {
    return text
      // HTMLエンティティをデコード
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      
      // Markdownの除去
      .replace(/\*\*([^*]+)\*\*/g, '$1') // **bold**
      .replace(/\*([^*]+)\*/g, '$1')     // *italic*
      .replace(/`([^`]+)`/g, '$1')       // `code`
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // [text](url)
      
      // 特殊文字の読みやすい形への変換
      .replace(/@/g, 'アットマーク')
      .replace(/#/g, 'ハッシュ')
      .replace(/&/g, 'アンド')
      .replace(/\+/g, 'プラス')
      .replace(/=/g, 'イコール')
      
      // 改行を句点に変換
      .replace(/\n+/g, '。')
      
      // 連続する空白を除去
      .replace(/\s+/g, ' ')
      
      // 前後の空白を除去
      .trim();
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // 音声URLのクリーンアップ
  cleanupAudioUrl(url: string): void {
    if (url && url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  }

  // 複数の音声URLを一括クリーンアップ
  cleanupAudioUrls(urls: string[]): void {
    urls.forEach(url => this.cleanupAudioUrl(url));
  }

  // バッチ音声生成（複数のテキストを効率的に処理）
  async generateVoiceBatch(
    texts: string[],
    options: VoiceGenerationOptions
  ): Promise<VoiceGenerationResult[]> {
    const results: VoiceGenerationResult[] = [];
    
    // 並列処理の制限（API制限を考慮）
    const BATCH_SIZE = 3;
    
    for (let i = 0; i < texts.length; i += BATCH_SIZE) {
      const batch = texts.slice(i, i + BATCH_SIZE);
      const batchPromises = batch.map(text => this.generateVoice(text, options));
      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);
      
      // バッチ間の待機（API制限対策）
      if (i + BATCH_SIZE < texts.length) {
        await this.sleep(500);
      }
    }
    
    return results;
  }

  // デバッグ用：音声生成のテスト
  async testVoiceGeneration(characterId: string): Promise<VoiceGenerationResult> {
    const testText = 'こんにちは。音声テストを行います。';
    return this.generateVoice(testText, { characterId });
  }
}

// シングルトンインスタンスのエクスポート
export const sageVoiceService = SageVoiceService.getInstance();