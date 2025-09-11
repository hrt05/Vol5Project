import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { PrismaAdapter } from "@next-auth/prisma-adapter";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
      authorization: {
        params: {
          scope: "openid email profile https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/calendar",
          access_type: "offline",
          prompt: "consent",
        },
      },
    }),
  ],
  pages: {
    signIn: "/",
  },
  session: {
    strategy: "database",
  },
  callbacks: {
    async session({ session, user }) {
      // データベースからアクセストークンを取得
      const account = await prisma.account.findFirst({
        where: {
          userId: user.id,
          provider: "google",
        },
      });

      console.log('auth.ts - account:', {
        hasAccount: !!account,
        hasAccessToken: !!account?.access_token,
        hasRefreshToken: !!account?.refresh_token,
        expiresAt: account?.expires_at
      });

      let accessToken = account?.access_token;

      // アクセストークンの有効期限をチェック
      if (account?.expires_at && account.expires_at * 1000 < Date.now()) {
        console.log('アクセストークンが期限切れ、リフレッシュを試行');
        
        if (!account.refresh_token) {
          console.error('リフレッシュトークンがありません。再認証が必要です。');
          accessToken = null;
        } else {
          try {
            const response = await fetch('https://oauth2.googleapis.com/token', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
              },
              body: new URLSearchParams({
                client_id: process.env.GOOGLE_CLIENT_ID!,
                client_secret: process.env.GOOGLE_CLIENT_SECRET!,
                refresh_token: account.refresh_token,
                grant_type: 'refresh_token',
              }),
            });

            if (response.ok) {
              const tokens = await response.json();
              
              // データベースのアクセストークンを更新
              await prisma.account.update({
                where: {
                  provider_providerAccountId: {
                    provider: 'google',
                    providerAccountId: account.providerAccountId,
                  },
                },
                data: {
                  access_token: tokens.access_token,
                  expires_at: Math.floor(Date.now() / 1000 + tokens.expires_in),
                },
              });

              accessToken = tokens.access_token;
              console.log('アクセストークンをリフレッシュしました');
            } else {
              console.error('トークンリフレッシュに失敗しました');
              accessToken = null;
            }
          } catch (error) {
            console.error('トークンリフレッシュエラー:', error);
            accessToken = null;
          }
        }
      }

      return {
        ...session,
        user: {
          ...session.user,
          id: user.id,
        },
        accessToken: accessToken || null,
      };
    },
  },
};
