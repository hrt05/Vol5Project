// src/services/sageService.ts
import { GeminiService } from './geminiService';
import { getJSTForSageContext, getJSTNow, formatJSTDate } from '@/lib/timezone';

export interface SageContext {
  // チャット履歴
  chatHistory: Array<{
    id: string;
    content: string;
    messageType: string;
    createdAt: string;
    user: {
      id: string;
      name: string;
    };
  }>;
  
  // グループカレンダー情報
  groupEvents: Array<{
    id: string;
    title: string;
    description?: string;
    startTime: string;
    endTime: string;
    location?: string;
    isAllDay: boolean;
    user: {
      name: string;
    };
  }>;
  
  // グループメール情報
  groupEmails: Array<{
    id: string;
    subject: string;
    fromEmail: string;
    fromName?: string;
    snippet: string;
    receivedAt: string;
    user: {
      name: string;
    };
  }>;
  
  // グループメンバー情報
  groupMembers: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
  }>;
  
  // グループ情報
  groupInfo: {
    id: string;
    name: string;
    description?: string;
  };
}

export interface ScheduleProposal {
  id: string;
  title: string;
  description: string;
  startTime: string;
  endTime: string;
  location?: string;
  participants: string[];
  confidence: number;
  reason: string;
}

export interface SageResponse {
  type: 'text' | 'schedule_proposal' | 'calendar_analysis' | 'email_summary';
  content: string;
  proposals?: ScheduleProposal[];
  metadata?: Record<string, unknown>;
}

export class SageService {
  private geminiService: GeminiService;

  constructor() {
    this.geminiService = new GeminiService();
  }

  /**
   * Gemini APIが利用可能かチェック
   */
  isAvailable(): boolean {
    return this.geminiService.isAvailable();
  }

  /**
   * グループのコンテキスト情報を分析してAI応答を生成
   */
  async generateSageResponse(
    userQuery: string,
    context: SageContext
  ): Promise<SageResponse> {
    if (!this.isAvailable()) {
      throw new Error('Gemini API key is not configured');
    }

    const prompt = this.createSagePrompt(userQuery, context);

    try {
      return await this.callGeminiDirectly(prompt);
    } catch (error) {
      console.error('Sage response generation error:', error);
      return {
        type: 'text',
        content: '申し訳ございませんが、現在AIサービスが利用できません。しばらく経ってからもう一度お試しください。',
        proposals: [],
        metadata: {}
      };
    }
  }

  /**
   * 直接Gemini APIを呼び出す
   */
  private async callGeminiDirectly(prompt: string): Promise<SageResponse> {
    const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    const baseUrl = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

    try {
      const response = await fetch(`${baseUrl}?key=${apiKey}`, {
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
            temperature: 0.3,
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
        throw new Error(`Sage API error: ${response.status} - ${errorData.error?.message || 'Unknown error'}`);
      }

      const data = await response.json();
      const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      
      if (!responseText) {
        throw new Error('No response from Sage API');
      }

      return this.parseSageResponse(responseText);
    } catch (error) {
      console.error('Direct Gemini call error:', error);
      throw error;
    }
  }

  /**
   * Sage用のプロンプトを作成
   */
  private createSagePrompt(userQuery: string, context: SageContext): string {
    const currentTime = getJSTForSageContext();
    
    return `
あなたは「賢者(Sage)」という名前のグループアシスタントです。
日本語で丁寧に応答してください。

【現在時刻】
${currentTime}

【グループ情報】
グループ名: ${context.groupInfo.name}
説明: ${context.groupInfo.description || 'なし'}

【グループメンバー】
${context.groupMembers.map(member => 
  `- ID: ${member.id}, 名前: ${member.name} (${member.role}): ${member.email}`
).join('\n')}

【最近のチャット履歴】
${context.chatHistory.slice(-10).map(msg => 
  `[${formatJSTDate(msg.createdAt)}] ${msg.user.name}: ${msg.content}`
).join('\n')}

【今後の予定 (直近2週間)】
${context.groupEvents
  .filter(event => new Date(event.startTime) > getJSTNow())
  .slice(0, 10)
  .map(event => 
    `- ${event.title} | ${formatJSTDate(event.startTime)} - ${formatJSTDate(event.endTime)} | 主催: ${event.user.name}${event.location ? ` | 場所: ${event.location}` : ''}`
  ).join('\n')}

【最近のメール (直近10件)】
${context.groupEmails.slice(-10).map(email => 
  `- [${formatJSTDate(email.receivedAt)}] ${email.subject} | 送信者: ${email.fromName || email.fromEmail} | 共有者: ${email.user.name}`
).join('\n')}

【ユーザーの質問】
${userQuery}

【応答形式】
以下のJSONフォーマットで応答してください：

{
  "type": "text" | "schedule_proposal" | "calendar_analysis" | "email_summary",
  "content": "ユーザーへの回答文（日本語）",
  "proposals": [
    // schedule_proposalの場合のみ含める
    {
      "id": "unique_id",
      "title": "提案するイベントのタイトル",
      "description": "詳細説明",
      "startTime": "ISO 8601形式の開始時刻",
      "endTime": "ISO 8601形式の終了時刻",
      "location": "場所（任意）",
      "participants": ["参加者のメンバーID配列（グループメンバーのIDを使用）"],
      "confidence": 0.8,
      "reason": "この時間を提案する理由"
    }
  ],
  "metadata": {
    // 追加情報がある場合
  }
}

【指示】
1. 日程調整の相談の場合は "schedule_proposal" タイプで具体的な時間を提案
2. カレンダー分析の場合は "calendar_analysis" タイプで今後の予定を整理
3. メール要約の場合は "email_summary" タイプで重要なメールをまとめ
4. その他は "text" タイプで自然な日本語で回答
5. 時間は日本時間で表示
6. メンバーの予定を考慮した提案を行う
7. 簡潔で実用的なアドバイスを提供
8. participantsには上記グループメンバーの実際のIDを配列で含める（例: ["user-id-1", "user-id-2"]）

JSONのみを返答してください。説明文は不要です。
`;
  }

  /**
   * Sageの応答をパース
   */
  private parseSageResponse(responseText: string): SageResponse {
    try {
      let jsonText = '';

      // 1. まずバッククォートで囲まれたJSONブロックを抽出（最優先）
      const codeBlockMatch = responseText.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
      if (codeBlockMatch) {
        jsonText = codeBlockMatch[1].trim();
      } else {
        // 2. バッククォートがない場合、完全なJSONオブジェクトを抽出
        // 最初の { から対応する } までを正確に抽出
        const firstBrace = responseText.indexOf('{');
        if (firstBrace !== -1) {
          let braceCount = 0;
          let inString = false;
          let escapeNext = false;
          let endIndex = -1;

          for (let i = firstBrace; i < responseText.length; i++) {
            const char = responseText[i];

            if (escapeNext) {
              escapeNext = false;
              continue;
            }

            if (char === '\\') {
              escapeNext = true;
              continue;
            }

            if (char === '"') {
              inString = !inString;
              continue;
            }

            if (!inString) {
              if (char === '{') {
                braceCount++;
              } else if (char === '}') {
                braceCount--;
                if (braceCount === 0) {
                  endIndex = i;
                  break;
                }
              }
            }
          }

          if (endIndex !== -1) {
            jsonText = responseText.substring(firstBrace, endIndex + 1);
          }
        }
      }

      // JSONテキストが空の場合はレスポンステキスト全体を使用
      if (!jsonText) {
        jsonText = responseText.trim();
      }

      // JSONをパース
      const parsed = JSON.parse(jsonText);

      return {
        type: parsed.type || 'text',
        content: parsed.content || '申し訳ございませんが、応答を生成できませんでした。',
        proposals: parsed.proposals || [],
        metadata: parsed.metadata || {}
      };
    } catch (error) {
      console.error('Failed to parse Sage response:', error);
      console.error('Raw response:', responseText);
      console.error('Error details:', error instanceof Error ? error.message : 'Unknown error');

      return {
        type: 'text',
        content: responseText || '申し訳ございませんが、応答の解析に失敗しました。もう一度お試しください。',
        proposals: [],
        metadata: {}
      };
    }
  }
}