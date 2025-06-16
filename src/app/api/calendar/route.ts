// import { NextResponse } from "next/server";
// import { getServerSession } from "next-auth/next";
// import { authOptions } from "../auth/[...nextauth]/route";
// import { PrismaClient } from "@prisma/client";
// import { google } from "googleapis";

// const prisma = new PrismaClient();

// export async function GET() {
//   // 1. 認証状態を確認
//   const session = await getServerSession(authOptions);
//   if (!session || !session.user?.id) {
//     return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
//   }

//   // 2. DBからGoogleのアクセストークンを取得
//   const account = await prisma.account.findFirst({
//     where: {
//       userId: session.user.id,
//       provider: "google",
//     },
//   });

//   if (!account || !account.access_token) {
//     return NextResponse.json({ error: "Google account not linked or access token is missing" }, { status: 400 });
//   }

//   // 3. Google Calendar APIクライアントを初期化
//   const auth = new google.auth.OAuth2();
//   auth.setCredentials({ access_token: account.access_token });
//   const calendar = google.calendar({ version: "v3", auth });

//   // 4. 今後のイベントを10件取得
//   try {
//     const response = await calendar.events.list({
//       calendarId: "primary",
//       timeMin: new Date().toISOString(),
//       maxResults: 10,
//       singleEvents: true,
//       orderBy: "startTime",
//     });

//     const events = response.data.items;
//     return NextResponse.json({ events });

//   } catch (error) {
//     console.error("Failed to fetch calendar events:", error);
//     return NextResponse.json({ error: "Failed to fetch calendar events" }, { status: 500 });
//   }
// }