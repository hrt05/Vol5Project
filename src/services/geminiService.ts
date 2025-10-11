// src/services/geminiService.ts
import type { EmailData, DeadlineInfo } from '../types/email';

export interface GeminiAnalysis {
  isTask: boolean;
  urgencyLevel: 'high' | 'medium' | 'low';
  description: string;
  suggestedAction: string;
  extractedDeadline?: {
    hasDeadline: boolean;
    extractedDate?: string;
    originalText?: string;
    confidenceScore?: number;
  };
  calendarRecommendation?: {
    suggestedTitle: string;
    suggestedDuration: number; // minutes
    suggestedTime?: string;
    shouldSchedule: boolean;
  };
}

export class GeminiService {
  private apiKey: string;
  private baseUrl = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

  constructor() {
    this.apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY || '';
    if (!this.apiKey) {
      console.warn('Gemini API key not found. Some features will be disabled.');
    }
  }

  /**
   * Gemini APIが利用可能かチェック
   */
  isAvailable(): boolean {
    return !!this.apiKey;
  }

  /**
   * メール内容を分析してタスク情報と期限を抽出
   */
  async analyzeEmail(email: EmailData): Promise<GeminiAnalysis> {
    if (!this.isAvailable()) {
      throw new Error('Gemini API key is not configured');
    }

    const prompt = this.createAnalysisPrompt(email);

    try {
      const response = await fetch(`${this.baseUrl}?key=${this.apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: prompt
            }]
          }],
          generationConfig: {
            temperature: 0.1,
            topK: 40,
            topP: 0.95,
            maxOutputTokens: 2048,
          },
          safetySettings: [
            {
              category: "HARM_CATEGORY_HARASSMENT",
              threshold: "BLOCK_MEDIUM_AND_ABOVE"
            },
            {
              category: "HARM_CATEGORY_HATE_SPEECH",
              threshold: "BLOCK_MEDIUM_AND_ABOVE"
            },
            {
              category: "HARM_CATEGORY_SEXUALLY_EXPLICIT",
              threshold: "BLOCK_MEDIUM_AND_ABOVE"
            },
            {
              category: "HARM_CATEGORY_DANGEROUS_CONTENT",
              threshold: "BLOCK_MEDIUM_AND_ABOVE"
            }
          ]
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`Gemini API error: ${response.status} - ${errorData.error?.message || 'Unknown error'}`);
      }

      const data = await response.json();

      // gemini-2.5-flash の新しいレスポンス構造に対応
      const candidate = data.candidates?.[0];
      const parts = candidate?.content?.parts;

      let analysisText = '';

      // parts配列からテキストを抽出
      if (Array.isArray(parts)) {
        for (const part of parts) {
          if (part.text) {
            analysisText += part.text;
          }
        }
      }

      if (!analysisText || analysisText.trim() === '') {
        throw new Error('No analysis result from Gemini API');
      }

      return this.parseAnalysisResult(analysisText);
    } catch (error) {
      console.error('Gemini analysis error:', error);
      throw error;
    }
  }

  /**
   * 複数のメールを一括で分析（並列バッチ処理）
   * - バッチサイズ: 5件ずつ並列処理
   * - API制限: 60 requests/min 以内
   * - 待機時間: バッチ間300ms
   */
  async batchAnalyzeEmails(
    emails: EmailData[],
    onProgress?: (current: number, total: number) => void
  ): Promise<EmailData[]> {
    if (!this.isAvailable()) {
      console.warn('Gemini API not available, skipping analysis');
      return emails;
    }

    const analyzedEmails: EmailData[] = [];
    const BATCH_SIZE = 5; // 5件ずつ並列処理
    const BATCH_DELAY = 300; // バッチ間の待機時間（ミリ秒）

    // バッチ単位で処理
    for (let i = 0; i < emails.length; i += BATCH_SIZE) {
      const batch = emails.slice(i, i + BATCH_SIZE);

      // バッチ内のメールを並列で分析
      const batchPromises = batch.map(async (email) => {
        try {
          const analysis = await this.analyzeEmail(email);
          const analyzedEmail = { ...email };

          // Gemini分析結果を追加
          analyzedEmail.geminiAnalysis = analysis;

          // 期限情報を追加
          if (analysis.extractedDeadline?.hasDeadline) {
            analyzedEmail.deadline = this.createDeadlineInfo(analysis.extractedDeadline);
          }

          return analyzedEmail;
        } catch (error) {
          console.error(`Failed to analyze email ${email.id}:`, error);
          // 分析に失敗した場合はオリジナルのメールを追加
          return email;
        }
      });

      // バッチ処理完了を待つ
      const batchResults = await Promise.all(batchPromises);
      analyzedEmails.push(...batchResults);

      // 進捗を通知
      if (onProgress) {
        onProgress(analyzedEmails.length, emails.length);
      }

      // 次のバッチの前に待機（最後のバッチは待機不要）
      if (i + BATCH_SIZE < emails.length) {
        await new Promise(resolve => setTimeout(resolve, BATCH_DELAY));
      }
    }

    return analyzedEmails;
  }

  /**
   * タスクの自動スケジューリングのための推奨事項を生成
   */
  async generateSchedulingRecommendation(email: EmailData): Promise<GeminiAnalysis['calendarRecommendation']> {
    if (!this.isAvailable()) {
      return undefined;
    }

    const prompt = `
以下のメール内容から、Googleカレンダーへの登録に最適な情報を分析してください：

件名: ${email.subject}
送信者: ${email.from}
内容: ${email.snippet}

以下の形式でJSONレスポンスを返してください：
{
  "suggestedTitle": "カレンダーイベントのタイトル",
  "suggestedDuration": "予想される作業時間（分）",
  "suggestedTime": "推奨実行時間（例：morning, afternoon, evening）",
  "shouldSchedule": "カレンダー登録を推奨するかどうか（true/false）"
}

注意事項：
- タイトルは簡潔で分かりやすく
- 作業時間は15分、30分、60分、120分のいずれかで推定
- 緊急性の高いタスクは短時間で設定
- 単純な確認や返信は15-30分、複雑な作業は60-120分
`;

    try {
      const response = await fetch(`${this.baseUrl}?key=${this.apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: prompt
            }]
          }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 512,
          }
        }),
      });

      if (!response.ok) {
        console.error('Gemini scheduling recommendation failed');
        return undefined;
      }

      const data = await response.json();
      const resultText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      
      if (resultText) {
        try {
          return JSON.parse(resultText);
        } catch (parseError) {
          console.error('Failed to parse scheduling recommendation:', parseError);
        }
      }
    } catch (error) {
      console.error('Scheduling recommendation error:', error);
    }

    return undefined;
  }

  /**
   * 分析用プロンプトを作成
   */
  private createAnalysisPrompt(email: EmailData): string {
    return `
以下のメール内容を分析して、タスクとしての性質と期限情報を抽出してください：

件名: ${email.subject}
送信者: ${email.from}
受信日時: ${email.date}
内容: ${email.snippet}

以下の形式でJSONレスポンスを返してください：
{
  "isTask": "このメールが何らかのアクションを要求しているかどうか（true/false）",
  "urgencyLevel": "緊急度（high/medium/low）",
  "description": "タスクの内容を1-2文で要約",
  "suggestedAction": "推奨される具体的なアクション",
  "extractedDeadline": {
    "hasDeadline": "期限が明示または暗示されているか（true/false）",
    "extractedDate": "期限の日時（ISO 8601形式、例：2024-12-25T15:00:00）",
    "originalText": "期限を示す元のテキスト",
    "confidenceScore": "期限抽出の確信度（0.0-1.0）"
  }
}

分析基準：
1. isTask: 「してください」「お願いします」「確認」「対応」「回答」「作成」「修正」「送付」等の依頼表現があるか
2. urgencyLevel: 
   - high: 「緊急」「急ぎ」「至急」「今日中」「ASAP」等
   - medium: 「明日まで」「今週中」「なるべく早く」等
   - low: 特に緊急性の指示がない
3. extractedDeadline: 「〜まで」「期限」「deadline」「〜日」「〜時」等から期限を抽出
   - 相対的な表現（明日、来週等）は現在日時（${new Date().toISOString()}）から計算
   - 時刻が不明な場合は17:00（業務終了時刻）を設定

JSONのみを返答してください。説明文は不要です。
`;
  }

  /**
   * Geminiの分析結果をパース
   */
  private parseAnalysisResult(analysisText: string): GeminiAnalysis {
    try {
      // JSONブロックを抽出（マークダウンコードブロックが含まれている場合に対応）
      let jsonText = analysisText.trim();

      // ```json ... ``` または ``` ... ``` の形式から抽出
      const codeBlockMatch = jsonText.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (codeBlockMatch) {
        jsonText = codeBlockMatch[1].trim();
      }

      // それでもダメなら { ... } の形式で抽出
      if (!jsonText.startsWith('{')) {
        const jsonObjectMatch = jsonText.match(/(\{[\s\S]*\})/);
        if (jsonObjectMatch) {
          jsonText = jsonObjectMatch[1];
        }
      }

      const parsed = JSON.parse(jsonText);

      // デフォルト値を設定
      const analysis: GeminiAnalysis = {
        isTask: parsed.isTask || false,
        urgencyLevel: parsed.urgencyLevel || 'low',
        description: parsed.description || 'タスクの詳細が不明です',
        suggestedAction: parsed.suggestedAction || '内容を確認してください',
        extractedDeadline: parsed.extractedDeadline || { hasDeadline: false },
      };

      // 期限の日時フォーマットを検証・修正
      if (analysis.extractedDeadline?.extractedDate) {
        try {
          const deadlineDate = new Date(analysis.extractedDeadline.extractedDate);
          if (isNaN(deadlineDate.getTime())) {
            analysis.extractedDeadline.hasDeadline = false;
            analysis.extractedDeadline.extractedDate = undefined;
          }
        } catch {
          analysis.extractedDeadline.hasDeadline = false;
          analysis.extractedDeadline.extractedDate = undefined;
        }
      }

      return analysis;
    } catch (error) {
      console.error('Failed to parse Gemini analysis result:', error);
      console.error('Raw result:', analysisText);
      
      // パースに失敗した場合のフォールバック
      return {
        isTask: true,
        urgencyLevel: 'low',
        description: 'AI分析の結果をパースできませんでした',
        suggestedAction: '手動で内容を確認してください',
        extractedDeadline: { hasDeadline: false }
      };
    }
  }

  /**
   * 期限情報オブジェクトを作成
   */
  private createDeadlineInfo(geminiDeadline: GeminiAnalysis['extractedDeadline']): DeadlineInfo {
    if (!geminiDeadline?.hasDeadline || !geminiDeadline.extractedDate) {
      return {
        hasDeadline: false,
        extractedDate: undefined,
        originalText: geminiDeadline?.originalText,
        confidenceScore: geminiDeadline?.confidenceScore || 0,
        daysRemaining: undefined,
        isOverdue: false,
        urgencyStatus: 'none'
      };
    }

    const deadlineDate = new Date(geminiDeadline.extractedDate);
    const now = new Date();
    const diffTime = deadlineDate.getTime() - now.getTime();
    const daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    let urgencyStatus: DeadlineInfo['urgencyStatus'] = 'none';
    if (daysRemaining < 0) {
      urgencyStatus = 'overdue';
    } else if (daysRemaining <= 1) {
      urgencyStatus = 'urgent';
    } else if (daysRemaining <= 3) {
      urgencyStatus = 'warning';
    }

    return {
      hasDeadline: true,
      extractedDate: geminiDeadline.extractedDate,
      originalText: geminiDeadline.originalText || '',
      confidenceScore: geminiDeadline.confidenceScore || 0.5,
      daysRemaining: daysRemaining,
      isOverdue: daysRemaining < 0,
      urgencyStatus: urgencyStatus
    };
  }
}