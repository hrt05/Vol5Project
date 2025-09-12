import { useState, useCallback } from 'react';
import { FreeTimeSlot, GeminiAdvice, UserPreferences, TimeOfDay } from '@/types/calendar';
import { API_CONFIG } from '@/constants/calendar';

export const useGeminiAdvice = () => {
  const [geminiAdvice, setGeminiAdvice] = useState<GeminiAdvice | null>(null);
  const [loadingAdvice, setLoadingAdvice] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [diversityMode, setDiversityMode] = useState<boolean>(false);

  const GEMINI_API_KEY = process.env.NEXT_PUBLIC_GEMINI_API_KEY;

  const getTimeOfDay = useCallback((date: Date): TimeOfDay => {
    const hour = date.getHours();
    if (hour < 12) return 'morning';
    if (hour < 18) return 'afternoon';
    return 'evening';
  }, []);

  const createPromptForGemini = useCallback((
    freeTimeSlots: FreeTimeSlot[], 
    userPreferences: UserPreferences,
    diversityMode: boolean = false
  ): string => {
    const freeTimeSummary = freeTimeSlots.map(slot => {
      const startTime = slot.start.toLocaleString('ja-JP');
      const endTime = slot.end.toLocaleString('ja-JP');
      const timeOfDay = getTimeOfDay(slot.start);
      return `${startTime} - ${endTime} (${slot.duration}分, ${timeOfDay})`;
    }).join('\n');

    // ユーザーの好みを考慮したプロンプト
    const preferenceText = Object.keys(userPreferences.categories).length > 0 
      ? `\n\nユーザーの好み (スコア: -1=嫌い, 1=好き):\n${Object.entries(userPreferences.categories)
          .map(([category, data]) => `${category}: ${data.score.toFixed(2)} (選択回数: ${data.frequency})`)
          .join('\n')}`
      : '\n\nユーザーの好みデータなし（初回利用）';

    // 多様性モードの指示
    const diversityInstructions = diversityMode 
      ? `\n\n**多様性モード**: ユーザーが普段選ばないような新しい活動やチャレンジを積極的に提案してください。好みスコアが低いカテゴリや未体験の分野も含めて、バランス良く多様な提案をしてください。新しい経験や気分転換になる活動を重視してください。`
      : `\n\n**通常モード**: ユーザーの好みを重視した提案を行ってください。好みスコアが高いカテゴリを中心に、満足度の高い活動を提案してください。`;

    return `以下の空き時間に基づいて、生産的で実行可能な活動を提案してください。

空き時間:
${freeTimeSummary}
${preferenceText}
${diversityInstructions}

**重要**: 回答は必ず以下のJSON形式のみで返してください。マークダウンやコードブロック（\`\`\`）は使用しないでください。

{
  "freeTimeSlots": [
    {
      "timeSlot": "時間帯",
      "duration": "時間の長さ",
      "suggestions": [
        {
          "title": "活動名",
          "description": "詳細説明",
          "category": "productivity|health|learning|social|relaxation|wellness",
          "estimatedTime": "所要時間"
        }
      ]
    }
  ],
  "summary": "全体的なアドバイス"
}

カテゴリー:
- productivity: 仕事・作業効率化
- health: 運動・健康管理
- learning: 学習・スキルアップ
- social: 人との交流
- relaxation: リラックス・休息
- wellness: メンタルヘルス・瞑想

ユーザーの好みがある場合は、それを考慮して提案してください。JSON形式のみで回答してください。`;
  }, [getTimeOfDay]);

  const getAdviceFromGemini = useCallback(async (
    freeTimeSlots: FreeTimeSlot[], 
    userPreferences: UserPreferences,
    useDiversityMode?: boolean
  ): Promise<void> => {
    if (!GEMINI_API_KEY || freeTimeSlots.length === 0) return;

    setLoadingAdvice(true);
    setError('');
    
    try {
      const activeDiversityMode = useDiversityMode !== undefined ? useDiversityMode : diversityMode;
      const prompt = createPromptForGemini(freeTimeSlots, userPreferences, activeDiversityMode);
      
      const response = await fetch(`${API_CONFIG.GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: prompt
                }
              ]
            }
          ]
        })
      });

      if (!response.ok) {
        throw new Error(`Gemini API エラー: ${response.status}`);
      }

      const data = await response.json();
      
      // Gemini APIレスポンスの安全な解析
      if (!data || !data.candidates || !Array.isArray(data.candidates) || data.candidates.length === 0) {
        throw new Error('Gemini APIから有効な候補が返されませんでした');
      }
      
      const candidate = data.candidates[0];
      if (!candidate || !candidate.content || !candidate.content.parts || !Array.isArray(candidate.content.parts) || candidate.content.parts.length === 0) {
        throw new Error('Gemini APIレスポンスの構造が無効です');
      }
      
      const textPart = candidate.content.parts[0];
      if (!textPart || typeof textPart.text !== 'string') {
        throw new Error('Gemini APIからテキストコンテンツが取得できませんでした');
      }
      
      const rawText = textPart.text;
      
      // マークダウンのコードブロックを除去
      const cleanedText = rawText
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();
      
      console.log('Gemini応答:', cleanedText);
      
      try {
        const advice = JSON.parse(cleanedText);
        setGeminiAdvice(advice);
      } catch (parseError) {
        console.error('JSON解析エラー:', parseError);
        console.error('解析対象テキスト:', cleanedText);
        setError('AIからの応答を解析できませんでした。もう一度お試しください。');
      }
      
    } catch (error) {
      console.error('Gemini API エラー:', error);
      setError('AIアドバイスの取得に失敗しました');
    } finally {
      setLoadingAdvice(false);
    }
  }, [GEMINI_API_KEY, createPromptForGemini, diversityMode]);

  return {
    geminiAdvice,
    loadingAdvice,
    error,
    diversityMode,
    setError,
    setDiversityMode,
    getAdviceFromGemini,
    setGeminiAdvice,
  };
};