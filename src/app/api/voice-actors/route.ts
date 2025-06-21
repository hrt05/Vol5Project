// src/app/api/voice-actors/route.ts
import { NextRequest, NextResponse } from 'next/server';

export async function GET() {
  try {
    // 環境変数からにじボイスのAPIキーを取得
    const apiKey = process.env.NIJIVOICE_API_KEY;
    
    if (!apiKey) {
      console.error('NIJIVOICE_API_KEY is not set');
      return NextResponse.json(
        { error: 'API key is not configured' },
        { status: 500 }
      );
    }

    // にじボイスAPIから音声キャラクター一覧を取得
    const response = await fetch('https://api.nijivoice.com/api/platform/v1/voice-actors', {
      headers: {
        'x-api-key': apiKey,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      console.error(`Voice actors API responded with status: ${response.status}`);
      const errorText = await response.text();
      console.error('Error response:', errorText);
      
      return NextResponse.json(
        { error: `Failed to fetch voice actors: ${response.status}` },
        { status: response.status }
      );
    }

    // レスポンスをJSONとしてパースして返す
    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Voice actors fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch voice actors' },
      { status: 500 }
    );
  }
}