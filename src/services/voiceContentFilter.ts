// src/services/voiceContentFilter.ts

export interface VoiceContentRule {
  shouldGenerateVoice(content: string, messageType: string): boolean;
  getVoiceContent(content: string, messageType: string): string;
}

export class SageVoiceContentFilter implements VoiceContentRule {
  
  shouldGenerateVoice(content: string, messageType: string): boolean {
    // 予定提案の場合のみ特別処理
    if (messageType === 'calendar_proposal') {
      return this.isShortScheduleProposal(content);
    }
    
    // その他のメッセージタイプ（text, system等）はすべて音声化
    return true;
  }

  getVoiceContent(content: string, messageType: string): string {
    if (messageType === 'calendar_proposal') {
      // 予定提案の場合は要約文を抽出
      return this.extractProposalSummary(content);
    }
    
    // 基本会話は全文（ただし適切な長さに制限）
    return this.sanitizeForVoice(content);
  }

  private isShortScheduleProposal(content: string): boolean {
    // 短い提案（200文字以下）は音声化対象
    return content.length <= 200;
  }

  private extractProposalSummary(content: string): string {
    // 最初の文または要約部分を抽出
    const summaryPatterns = [
      /^([^。！？\n]*予定[^。！？\n]*[。！？])/,  // 「〜の予定を提案します。」
      /^([^。！？\n]*スケジュール[^。！？\n]*[。！？])/,  // 「〜のスケジュールを作成しました。」
      /^([^。！？\n]*時間[^。！？\n]*[。！？])/,  // 「〜の時間を確保しました。」
      /^([^。！？\n]*[。！？])/  // 最初の文
    ];

    for (const pattern of summaryPatterns) {
      const match = content.match(pattern);
      if (match) {
        return match[1].trim();
      }
    }

    // パターンマッチしない場合は最初の50文字
    return content.substring(0, 50).trim() + '...';
  }

  private sanitizeForVoice(content: string): string {
    // 音声合成に適さない文字や記号を整理
    const voiceContent = content
      // Markdownリンクを除去 [text](url) -> text
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      // **太字** -> 太字
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      // *斜体* -> 斜体  
      .replace(/\*([^*]+)\*/g, '$1')
      // コードブロック ```code``` -> code
      .replace(/```[^`]*```/g, 'コード')
      // インラインコード `code` -> code
      .replace(/`([^`]+)`/g, '$1')
      // 複数の改行を単一改行に
      .replace(/\n+/g, '。')
      // 連続する空白を単一空白に
      .replace(/\s+/g, ' ')
      // 特殊文字を読みやすい形に
      .replace(/&amp;/g, 'アンド')
      .replace(/&lt;/g, '小なり')
      .replace(/&gt;/g, '大なり')
      .trim();

    // 音声合成の制限を考慮して適切な長さに制限
    const MAX_VOICE_LENGTH = 500;
    if (voiceContent.length > MAX_VOICE_LENGTH) {
      // 文の境界で切り詰める
      const sentences = voiceContent.split(/[。！？]/);
      let result = '';
      
      for (const sentence of sentences) {
        if ((result + sentence + '。').length <= MAX_VOICE_LENGTH) {
          result += sentence + '。';
        } else {
          break;
        }
      }
      
      return result || voiceContent.substring(0, MAX_VOICE_LENGTH) + '...';
    }

    return voiceContent;
  }

  // デバッグ用：フィルタリング結果を確認
  analyzeContent(content: string, messageType: string) {
    return {
      originalContent: content,
      messageType,
      shouldGenerateVoice: this.shouldGenerateVoice(content, messageType),
      voiceContent: this.getVoiceContent(content, messageType),
      contentLength: content.length,
      voiceContentLength: this.getVoiceContent(content, messageType).length
    };
  }
}

// シングルトンインスタンス
export const sageVoiceContentFilter = new SageVoiceContentFilter();