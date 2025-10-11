import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { TaskItem } from '@/types/task';

interface EventPreview {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  location?: string;
}

export async function POST(request: NextRequest) {
  console.log('[life-support] API endpoint called at:', new Date().toISOString());
  console.log('[life-support] Request method:', request.method);
  console.log('[life-support] Request URL:', request.url);
  
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body = await request.text();
    console.log('[life-support] Raw request body:', body);
    
    const { events, tasks }: { events: EventPreview[]; tasks: TaskItem[] } = JSON.parse(body);
    console.log('[life-support] Parsed events:', events.length, 'tasks:', tasks.length);

    if (!events || events.length === 0) {
      console.log('[life-support] No events provided');
      return NextResponse.json(
        { error: 'イベントが提供されていません' },
        { status: 400 }
      );
    }

    const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    console.log('[life-support] API key present:', !!apiKey);
    
    if (!apiKey) {
      console.error('[life-support] Gemini API key not configured');
      return NextResponse.json(
        { error: 'Gemini API key が設定されていません' },
        { status: 500 }
      );
    }

    // 予定とタスクの情報を整理
    const eventSummary = events.slice(0, 10).map(event => {
      const startDate = new Date(event.startTime);
      return `${startDate.toLocaleDateString('ja-JP', { month: 'short', day: 'numeric' })} ${startDate.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })} - ${event.title}${event.location ? ` (${event.location})` : ''}`;
    }).join('\n');

    const taskSummary = tasks.slice(0, 5).map(task => {
      const deadlineStr = task.deadline ? ` (期限: ${new Date(task.deadline).toLocaleDateString('ja-JP', { month: 'short', day: 'numeric' })})` : '';
      return `[${task.priority === 'high' ? '高優先' : task.priority === 'medium' ? '中優先' : '低優先'}] ${task.title}${deadlineStr}`;
    }).join('\n');

    const prompt = `あなたは生活をサポートする賢者のAIアシスタントです。以下のユーザーの今月の予定とタスクを参考に、生活をより良くするための具体的で実践的な提案を200文字以内で簡潔に提案してください。

【今月の予定】
${eventSummary}

【重要なタスク】
${taskSummary}

以下の観点から生活サポート提案をしてください：
- 予定の合間の時間活用法
- 健康管理（休憩、運動、食事）
- 効率的なスケジュール管理
- ストレス軽減方法
- 生活の質向上のための小さな習慣

具体的で実行しやすい提案を1-2個、温かみのある言葉で提案してください。`;

    console.log('[life-support] Sending request to Gemini API');
    
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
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
          temperature: 0.7,
          topK: 40,
          topP: 0.95,
          maxOutputTokens: 2048,
        }
      }),
    });

    console.log('[life-support] Gemini API response status:', response.status);

    if (!response.ok) {
      console.error('[life-support] Gemini API error:', response.status, response.statusText);
      
      // クォータ制限の場合、適切なステータスコードとメッセージを返す
      if (response.status === 429) {
        return NextResponse.json(
          { 
            error: 'API使用量の上限に達しています', 
            message: '現在、生活サポート提案機能は一時的に利用できません。しばらく経ってから再度お試しください。',
            retryAfter: '1時間後'
          },
          { status: 429 }
        );
      }

      return NextResponse.json(
        { error: 'Gemini API エラー' },
        { status: response.status }
      );
    }

    const data = await response.json();
    console.log('[life-support] Gemini API response data received');
    console.log('[life-support] Full response:', JSON.stringify(data, null, 2));

    if (!data.candidates || data.candidates.length === 0) {
      console.error('[life-support] No candidates in Gemini response');
      return NextResponse.json(
        { error: '生活サポート提案の生成に失敗しました' },
        { status: 500 }
      );
    }

    // gemini-2.5-flash の新しいレスポンス構造に対応
    const candidate = data.candidates[0];
    console.log('[life-support] Candidate:', candidate);

    if (!candidate || !candidate.content) {
      console.error('[life-support] Invalid candidate structure');
      return NextResponse.json(
        { error: 'AIからの応答構造が無効です' },
        { status: 500 }
      );
    }

    const parts = candidate.content.parts;
    console.log('[life-support] Parts:', parts);

    let advice = '';

    // parts配列からテキストを抽出
    if (Array.isArray(parts)) {
      for (const part of parts) {
        if (part.text) {
          advice += part.text;
        }
      }
    }

    advice = advice.trim();
    console.log('[life-support] Generated advice length:', advice.length);
    console.log('[life-support] Generated advice:', advice);

    if (!advice || advice === '') {
      console.error('[life-support] No text content in Gemini response');
      return NextResponse.json(
        { error: 'AIからテキストコンテンツが取得できませんでした' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      advice: advice,
      generatedAt: new Date().toISOString()
    });

  } catch (error) {
    console.error('[life-support] Life support advice generation error:', error);
    return NextResponse.json(
      { error: '生活サポート提案の生成に失敗しました', details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}