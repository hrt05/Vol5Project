import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { text } = await req.json();

    // 固定のキャラクターUUID（URLから抽出）
    const characterId = "d8530fea-2f91-4b61-888d-d4a83c4cce25";

    const response = await fetch(
      `https://api.nijivoice.com/api/platform/v1/voice-actors/${characterId}/generate-encoded-voice`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.NIJI_API_KEY}`,
        },
        body: JSON.stringify({
          text: text,
        }),
      }
    );

    console.log("NIJI_API_KEY:", process.env.NIJI_API_KEY);

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Voice API Error:", errorText);
      return NextResponse.json(
        { error: "Voice API error", detail: errorText },
        { status: 500 }
      );
    }

    const json = await response.json();

    if (!json?.audio) {
      console.error("Unexpected response:", json);
      return NextResponse.json(
        { error: "No audio data received", detail: json },
        { status: 500 }
      );
    }

    // base64エンコードされた音声データをBufferに変換
    const audioBuffer = Buffer.from(json.audio, "base64");

    console.log("APIキー（先頭10文字）:", process.env.NIJI_API_KEY?.slice(0, 10));
    return new NextResponse(audioBuffer, {
      headers: {
        "Content-Type": "audio/mpeg",
      },
    });
  } catch (error: any) {
    console.error("Unexpected server error:", error);
    return NextResponse.json(
      { error: "Internal Server Error", detail: error.message },
      { status: 500 }
    );
  }
}
