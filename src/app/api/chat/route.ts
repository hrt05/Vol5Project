import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function POST(req: Request) {
  // 1. 認証状態を確認
  const session = await getServerSession(authOptions);
  if (!session || !session.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;

  // 2. リクエストからユーザーのメッセージを取得
  const { message } = await req.json();
  if (!message) {
    return NextResponse.json({ error: "Message is required" }, { status: 400 });
  }

  // 3. ユーザーのメッセージをDBに保存
  await prisma.chat.create({
    data: {
      role: "user",
      content: message,
      userId: userId, // ★ ログイン中のユーザーIDと紐付け
    },
  });

  // 4. ここでAIのAPIを呼び出す (e.g., OpenAI, Geminiなど)
  // const aiResponse = await callToAI(message);
  const aiResponse = `「${message}」についてですね。承知しました。`; // ダミーの応答

  // 5. AIの応答をDBに保存
  await prisma.chat.create({
    data: {
      role: "assistant",
      content: aiResponse,
      userId: userId, // ★ ログイン中のユーザーIDと紐付け
    },
  });

  // 6. AIの応答をクライアントに返す
  return NextResponse.json({ response: aiResponse });
}