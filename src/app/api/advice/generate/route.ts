import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

/**
 * AIアドバイス生成APIエンドポイント
 * タスクアドバイスと生活サポート提案を生成してDBに保存
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // ユーザー取得
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: {
        emailTasks: {
          where: {
            isCompleted: false
          },
          orderBy: {
            deadline: 'asc'
          },
          take: 10
        },
        userEvents: {
          where: {
            isDeleted: false,
            startTime: {
              gte: new Date()
            }
          },
          orderBy: {
            startTime: 'asc'
          },
          take: 10
        }
      }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const { generateTaskAdvice = true, generateLifeSupport = true } = await request.json();

    const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        error: 'Gemini API key not configured'
      }, { status: 500 });
    }

    let taskAdvice: string | null = null;
    let lifeSupportAdvice: string | null = null;

    // === タスクアドバイス生成 ===
    if (generateTaskAdvice && user.emailTasks.length > 0) {
      try {
        const taskDescriptions = user.emailTasks.map(task => {
          const priorityText = task.priorityLevel === 'high' ? '高優先度' :
                              task.priorityLevel === 'medium' ? '中優先度' : '低優先度';
          const deadlineText = task.deadline ?
            `締切: ${new Date(task.deadline).toLocaleString('ja-JP')}` : '締切なし';

          return `・${task.subject} (${priorityText}, ${deadlineText})`;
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

        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${apiKey}`, {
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

        if (response.ok) {
          const data = await response.json();
          const candidate = data.candidates?.[0];
          const parts = candidate?.content?.parts;

          if (Array.isArray(parts)) {
            taskAdvice = parts.map(part => part.text).join('');
          }
        }
      } catch (error) {
        console.error('Task advice generation error:', error);
      }
    }

    // === 生活サポート提案生成 ===
    if (generateLifeSupport && user.userEvents.length > 0) {
      try {
        const eventSummary = user.userEvents.slice(0, 10).map(event => {
          const startDate = new Date(event.startTime);
          return `${startDate.toLocaleDateString('ja-JP', { month: 'short', day: 'numeric' })} ${startDate.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })} - ${event.title}${event.location ? ` (${event.location})` : ''}`;
        }).join('\n');

        const taskSummary = user.emailTasks.slice(0, 5).map(task => {
          const deadlineStr = task.deadline ? ` (期限: ${new Date(task.deadline).toLocaleDateString('ja-JP', { month: 'short', day: 'numeric' })})` : '';
          return `[${task.priorityLevel === 'high' ? '高優先' : task.priorityLevel === 'medium' ? '中優先' : '低優先'}] ${task.subject}${deadlineStr}`;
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

        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${apiKey}`, {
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

        if (response.ok) {
          const data = await response.json();
          const candidate = data.candidates?.[0];
          const parts = candidate?.content?.parts;

          if (Array.isArray(parts)) {
            lifeSupportAdvice = parts.map(part => part.text).join('');
          }
        }
      } catch (error) {
        console.error('Life support advice generation error:', error);
      }
    }

    // UserAdviceにupsert
    const userAdvice = await prisma.userAdvice.upsert({
      where: { userId: user.id },
      update: {
        ...(taskAdvice && {
          taskAdvice,
          taskAdviceUpdatedAt: new Date()
        }),
        ...(lifeSupportAdvice && {
          lifeSupportAdvice,
          lifeSupportUpdatedAt: new Date()
        }),
        lastGeneratedAt: new Date(),
        generationCount: {
          increment: 1
        }
      },
      create: {
        userId: user.id,
        taskAdvice,
        taskAdviceUpdatedAt: taskAdvice ? new Date() : null,
        lifeSupportAdvice,
        lifeSupportUpdatedAt: lifeSupportAdvice ? new Date() : null,
        lastGeneratedAt: new Date(),
        generationCount: 1
      }
    });

    return NextResponse.json({
      success: true,
      taskAdvice: userAdvice.taskAdvice,
      lifeSupportAdvice: userAdvice.lifeSupportAdvice,
      lastGeneratedAt: userAdvice.lastGeneratedAt?.toISOString(),
      generationCount: userAdvice.generationCount
    });

  } catch (error) {
    console.error('Advice generation error:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
