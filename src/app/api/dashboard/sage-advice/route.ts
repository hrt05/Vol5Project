import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { TaskItem } from '@/types/task';

export async function POST(request: NextRequest) {
  console.log('[sage-advice] API endpoint called at:', new Date().toISOString());
  console.log('[sage-advice] Request method:', request.method);
  console.log('[sage-advice] Request URL:', request.url);
  
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }
    const body = await request.text();
    console.log('[sage-advice] Raw request body:', body);
    
    const { tasks }: { tasks: TaskItem[] } = JSON.parse(body);
    console.log('[sage-advice] Parsed tasks:', tasks);

    if (!tasks || tasks.length === 0) {
      console.log('[sage-advice] No tasks provided');
      return NextResponse.json(
        { error: 'タスクが提供されていません' },
        { status: 400 }
      );
    }

    const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    console.log('[sage-advice] API key present:', !!apiKey);
    
    if (!apiKey) {
      console.error('[sage-advice] Gemini API key not configured');
      return NextResponse.json(
        { error: 'Gemini API key が設定されていません' },
        { status: 500 }
      );
    }

    // タスクリストを分析用のテキストに変換
    const taskDescriptions = tasks.map(task => {
      const priorityText = task.priority === 'high' ? '高優先度' : 
                          task.priority === 'medium' ? '中優先度' : '低優先度';
      const sourceText = task.source === 'email' ? 'メール由来' : 
                        task.source === 'calendar' ? 'カレンダー由来' : '手動追加';
      const deadlineText = task.deadline ? 
        `締切: ${new Date(task.deadline).toLocaleString('ja-JP')}` : '締切なし';
      
      return `・${task.title} (${priorityText}, ${sourceText}, ${deadlineText})`;
    }).join('\n');

    const prompt = `あなたは賢明なタスク管理アドバイザーです。以下の今日のタスクリストを分析して、効率的にタスクを処理するための具体的で実用的なアドバイスを100文字以内で提供してください。

今日のタスク:
${taskDescriptions}

アドバイスは以下の観点を考慮してください：
- タスクの優先順位と効率的な順序
- 時間管理のコツ
- 集中力を保つ方法
- ストレス軽減のヒント

簡潔で実行しやすいアドバイスをお願いします。`;

    // Gemini API REST呼び出し（既存のGeminiServiceと同様のパターン）
    const baseUrl = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash:generateContent';
    console.log('[sage-advice] Calling Gemini API:', baseUrl);
    console.log('[sage-advice] Request payload:', JSON.stringify({ tasks }, null, 2));
    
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

    console.log('[sage-advice] Gemini API response status:', response.status);

    if (!response.ok) {
      const errorData = await response.json().catch(e => ({ parseError: e.message }));
      console.error('[sage-advice] Gemini API error:', response.status, errorData);
      
      // クォータ制限の場合、適切なステータスコードとメッセージを返す
      if (response.status === 429) {
        return NextResponse.json(
          { 
            error: 'API使用量の上限に達しています', 
            message: '現在、AIアドバイス機能は一時的に利用できません。しばらく経ってから再度お試しください。',
            retryAfter: '1時間後'
          },
          { status: 429 }
        );
      }
      
      throw new Error(`Gemini API error: ${response.status} - ${errorData.error?.message || 'Unknown error'}`);
    }

    const data = await response.json();
    console.log('[sage-advice] Gemini API response data:', data);

    // gemini-3.1-flash の新しいレスポンス構造に対応
    const candidate = data.candidates?.[0];
    const content = candidate?.content;
    const parts = content?.parts;

    console.log('[sage-advice] Candidate:', candidate);
    console.log('[sage-advice] Content:', content);
    console.log('[sage-advice] Parts:', parts);

    let advice = '';

    // parts配列からテキストを抽出
    if (Array.isArray(parts)) {
      for (const part of parts) {
        if (part.text) {
          advice += part.text;
        }
      }
    }

    console.log('[sage-advice] Extracted advice:', advice);

    if (!advice || advice.trim() === '') {
      console.error('[sage-advice] No advice in response');
      throw new Error('No advice result from Gemini API');
    }

    console.log('[sage-advice] Success, returning advice');
    return NextResponse.json({ advice });

  } catch (error) {
    console.error('[sage-advice] Sage advice generation error:', error);
    return NextResponse.json(
      { error: 'アドバイスの生成に失敗しました', details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}

// テスト用のGETエンドポイント
export async function GET() {
  console.log('[sage-advice] GET endpoint called for testing');
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  
  return NextResponse.json({
    message: 'Sage advice API is working',
    hasApiKey: !!apiKey,
    timestamp: new Date().toISOString()
  });
}