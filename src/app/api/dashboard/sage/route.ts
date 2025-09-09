import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PrismaClient } from '@prisma/client';
import { google } from 'googleapis';

const prisma = new PrismaClient();

// Gemini APIを使用してスケジュール分析
async function analyzeDailySchedule(events: any[], tasks: any[], userPreferences?: any): Promise<string> {
  if (!process.env.NEXT_PUBLIC_GEMINI_API_KEY) {
    return "AI分析機能を利用するにはGemini APIキーの設定が必要です。";
  }

  try {
    // 現在時刻と曜日を取得
    const now = new Date();
    const dayOfWeek = now.toLocaleDateString('ja-JP', { weekday: 'long' });
    const timeOfDay = now.getHours();
    
    let timeContext = "";
    if (timeOfDay < 6) timeContext = "深夜";
    else if (timeOfDay < 12) timeContext = "朝";
    else if (timeOfDay < 18) timeContext = "昼";
    else timeContext = "夜";

    // イベント情報を整理
    const eventSummary = events.length > 0 ? 
      events.map(event => `- ${event.title}${event.location ? ` (${event.location})` : ''} ${event.isAllDay ? '終日' : new Date(event.startTime).toLocaleTimeString('ja-JP', {hour: '2-digit', minute: '2-digit'})}`).join('\n') :
      "今日は予定がありません";

    // タスク情報を整理
    const taskSummary = tasks.length > 0 ? 
      tasks.filter(task => !task.completed && task.priority === 'high').slice(0, 3)
        .map(task => `- ${task.title} (優先度: ${task.priority})`).join('\n') :
      "緊急のタスクはありません";

    const prompt = `あなたは経験豊富な生産性コンサルタント「賢者」です。以下の情報を分析して、ユーザーの一日をサポートする提案を日本語で作成してください。

【今日の情報】
- 日時: ${now.toLocaleDateString('ja-JP')} (${dayOfWeek}) ${timeContext}
- 現在時刻: ${now.toLocaleTimeString('ja-JP')}

【今日の予定】
${eventSummary}

【重要なタスク】
${taskSummary}

【指示】
以下の観点で200-300文字程度の提案を作成してください：
1. 今日のスケジュールの全体的な分析
2. 時間管理のアドバイス
3. 効率的な進め方の提案
4. 注意すべきポイント
5. モチベーションを上げる一言

親しみやすく、実用的で、前向きなトーンで回答してください。`;

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${process.env.NEXT_PUBLIC_GEMINI_API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [{ text: prompt }]
        }],
        generationConfig: {
          temperature: 0.7,
          topK: 40,
          topP: 0.95,
          maxOutputTokens: 500,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.status}`);
    }

    const data = await response.json();
    const suggestion = data.candidates?.[0]?.content?.parts?.[0]?.text || "今日も一日頑張りましょう！";
    
    return suggestion;

  } catch (error) {
    console.error('AI分析エラー:', error);
    
    // フォールバック提案
    const eventCount = events.length;
    const hasHighPriorityTasks = tasks.some((task: any) => !task.completed && task.priority === 'high');
    
    if (eventCount === 0 && !hasHighPriorityTasks) {
      return "今日は比較的ゆとりのある一日ですね。この機会に、普段できないことに取り組んだり、将来の計画を立てたりしてみてはいかがでしょうか。リラックスする時間も大切です。";
    } else if (eventCount > 3) {
      return "今日は予定が盛りだくさんですね。各予定の間に移動時間や準備時間を考慮して、余裕を持ったスケジュールを心がけましょう。重要な予定の前には、必要な資料や情報を事前に確認しておくことをお勧めします。";
    } else {
      return "今日は適度な予定がありますね。集中力を保ちながら、一つずつ確実に進めていきましょう。予定の合間には短い休憩を取ることで、パフォーマンスを維持できます。今日も充実した一日になりそうです！";
    }
  }
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // ユーザー情報を取得
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: {
        preferences: true,
        tasks: {
          where: { completed: false },
          orderBy: { priority: 'desc' },
          take: 10
        }
      }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Google Calendar APIからイベントを取得
    const account = await prisma.account.findFirst({
      where: {
        user: { email: session.user.email },
        provider: 'google'
      }
    });

    let todayEvents: any[] = [];
    let needsAuth = false;

    if (account?.access_token) {
      try {
        const oauth2Client = new google.auth.OAuth2(
          process.env.GOOGLE_CLIENT_ID,
          process.env.GOOGLE_CLIENT_SECRET,
          process.env.NEXTAUTH_URL + '/api/auth/callback/google'
        );

        oauth2Client.setCredentials({
          access_token: account.access_token,
          refresh_token: account.refresh_token,
        });

        const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

        // 今日のイベントを取得
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        const response = await calendar.events.list({
          calendarId: 'primary',
          timeMin: today.toISOString(),
          timeMax: tomorrow.toISOString(),
          singleEvents: true,
          orderBy: 'startTime',
          maxResults: 20
        });

        if (response.data.items) {
          todayEvents = response.data.items.map(event => ({
            id: event.id,
            title: event.summary || 'No Title',
            startTime: event.start?.dateTime || event.start?.date || new Date().toISOString(),
            endTime: event.end?.dateTime || event.end?.date || new Date().toISOString(),
            location: event.location || null,
            isAllDay: !event.start?.dateTime
          }));
        }
      } catch (calendarError) {
        console.error('Calendar fetch error:', calendarError);
        needsAuth = true;
      }
    } else {
      needsAuth = true;
    }

    // AI分析を実行
    const suggestion = await analyzeDailySchedule(todayEvents, user.tasks, user.preferences);

    return NextResponse.json({
      suggestion,
      todayEvents,
      tasks: user.tasks,
      needsAuth,
      generatedAt: new Date().toISOString()
    });

  } catch (error) {
    console.error('Sage analysis error:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      suggestion: "申し訳ございません。現在、分析機能に問題が発生しています。今日も素晴らしい一日をお過ごしください！"
    }, { status: 500 });
  }
}