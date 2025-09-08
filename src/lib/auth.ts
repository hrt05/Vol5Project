import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import AzureADProvider from "next-auth/providers/azure-ad";
import AppleProvider from "next-auth/providers/apple";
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
          scope: "openid email profile https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/calendar",
          access_type: "offline",
          prompt: "consent",
        },
      },
    }),
    AzureADProvider({
      clientId: process.env.AZURE_AD_CLIENT_ID as string,
      clientSecret: process.env.AZURE_AD_CLIENT_SECRET as string,
      tenantId: process.env.AZURE_AD_TENANT_ID as string,
      authorization: {
        params: {
          scope: "openid email profile https://graph.microsoft.com/Mail.Read https://graph.microsoft.com/Calendars.Read offline_access",
        },
      },
    }),
    AppleProvider({
      clientId: process.env.APPLE_ID as string,
      clientSecret: process.env.APPLE_SECRET as string,
      authorization: {
        params: {
          scope: "name email",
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
      // データベースからアクセストークンを取得（全プロバイダー対応）
      const accounts = await prisma.account.findMany({
        where: {
          userId: user.id,
        },
      });

      console.log('auth.ts - accounts:', {
        accountsCount: accounts.length,
        providers: accounts.map(acc => acc.provider),
      });

      // プロバイダー別のアクセストークンを整理
      const tokensByProvider: Record<string, string | null> = {};
      
      for (const account of accounts) {
        let accessToken = account.access_token;
        
        // アクセストークンの有効期限をチェック
        if (account.expires_at && account.expires_at * 1000 < Date.now()) {
          console.log(`${account.provider} アクセストークンが期限切れ、リフレッシュを試行`);
          
          if (!account.refresh_token) {
            console.error(`${account.provider} リフレッシュトークンがありません。再認証が必要です。`);
            accessToken = null;
          } else {
            try {
              let refreshUrl = '';
              let refreshBody = '';
              
              if (account.provider === 'google') {
                refreshUrl = 'https://oauth2.googleapis.com/token';
                refreshBody = new URLSearchParams({
                  client_id: process.env.GOOGLE_CLIENT_ID!,
                  client_secret: process.env.GOOGLE_CLIENT_SECRET!,
                  refresh_token: account.refresh_token,
                  grant_type: 'refresh_token',
                }).toString();
              } else if (account.provider === 'azure-ad') {
                refreshUrl = `https://login.microsoftonline.com/${process.env.AZURE_AD_TENANT_ID}/oauth2/v2.0/token`;
                refreshBody = new URLSearchParams({
                  client_id: process.env.AZURE_AD_CLIENT_ID!,
                  client_secret: process.env.AZURE_AD_CLIENT_SECRET!,
                  refresh_token: account.refresh_token,
                  grant_type: 'refresh_token',
                  scope: 'https://graph.microsoft.com/Mail.Read https://graph.microsoft.com/Calendars.Read offline_access',
                }).toString();
              }

              if (refreshUrl) {
                const response = await fetch(refreshUrl, {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                  },
                  body: refreshBody,
                });

                if (response.ok) {
                  const tokens = await response.json();
                  
                  // データベースのアクセストークンを更新
                  await prisma.account.update({
                    where: {
                      provider_providerAccountId: {
                        provider: account.provider,
                        providerAccountId: account.providerAccountId,
                      },
                    },
                    data: {
                      access_token: tokens.access_token,
                      expires_at: Math.floor(Date.now() / 1000 + tokens.expires_in),
                    },
                  });

                  accessToken = tokens.access_token;
                  console.log(`${account.provider} アクセストークンをリフレッシュしました`);
                } else {
                  console.error(`${account.provider} トークンリフレッシュに失敗しました`);
                  accessToken = null;
                }
              }
            } catch (error) {
              console.error(`${account.provider} トークンリフレッシュエラー:`, error);
              accessToken = null;
            }
          }
        }
        
        tokensByProvider[account.provider] = accessToken;
      }

      return {
        ...session,
        user: {
          ...session.user,
          id: user.id,
        },
        accessTokens: tokensByProvider,
        providers: accounts.map(acc => acc.provider),
      };
    },
  },
};
