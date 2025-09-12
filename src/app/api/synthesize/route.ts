// src/app/api/synthesize/route.ts
import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  console.log('[synthesize] API endpoint called at:', new Date().toISOString());
  
  try {
    const apiKey = process.env.NIJIVOICE_API_KEY;
    
    if (!apiKey) {
      console.error('[synthesize] NIJIVOICE_API_KEY is not set');
      return NextResponse.json(
        { error: 'API key is not configured' },
        { status: 500 }
      );
    }

    const body = await request.json();
    const { text, voice_actor_id, speed } = body;

    console.log('[synthesize] Request parameters:', { 
      text: text?.substring(0, 50) + '...', 
      voice_actor_id, 
      speed 
    });

    if (!text || !voice_actor_id) {
      console.error('[synthesize] Missing required parameters');
      return NextResponse.json(
        { error: 'Text and voice_actor_id are required' },
        { status: 400 }
      );
    }

    console.log('[synthesize] Requesting speech synthesis for voice actor:', voice_actor_id);

    // 音声合成APIを呼び出し（正しいエンドポイント）
    const response = await fetch(`https://api.nijivoice.com/api/platform/v1/voice-actors/${voice_actor_id}/generate-voice`, {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'x-api-key': apiKey,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        format: 'wav',
        script: text,
        speed: speed || '1'
      }),
    });

    if (!response.ok) {
      console.error(`Speech synthesis API responded with status: ${response.status}`);
      const errorText = await response.text();
      console.error('Error response:', errorText);
      
      return NextResponse.json(
        { error: `Failed to synthesize speech: ${response.status}` },
        { status: response.status }
      );
    }

    const responseData = await response.json();
    console.log('Speech synthesis response:', responseData);

    // audioFileUrlを使って音声ファイルをダウンロード
    if (responseData.generatedVoice && responseData.generatedVoice.audioFileUrl) {
      const audioUrl = responseData.generatedVoice.audioFileUrl;
      
      // 音声ファイルをダウンロード
      const audioResponse = await fetch(audioUrl);
      
      if (!audioResponse.ok) {
        console.error('Failed to download audio file from:', audioUrl);
        return NextResponse.json(
          { error: 'Failed to download generated audio' },
          { status: 500 }
        );
      }

      const audioBuffer = await audioResponse.arrayBuffer();
      
      return new NextResponse(audioBuffer, {
        headers: {
          'Content-Type': 'audio/wav',
          'Content-Length': audioBuffer.byteLength.toString(),
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'no-cache',
          'Access-Control-Allow-Origin': '*',
        },
      });
    } else {
      console.error('audioFileUrl not found in response:', responseData);
      return NextResponse.json(
        { error: 'Audio file URL not found in response' },
        { status: 500 }
      );
    }

  } catch (error) {
    console.error('Speech synthesis error:', error);
    return NextResponse.json(
      { error: 'Failed to synthesize speech' },
      { status: 500 }
    );
  }
}