import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { PrismaAdapter } from "@next-auth/prisma-adapter";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export const authOptions: NextAuthOptions = {
  // JWT strategyではadapterは不要（CredentialsProviderとの競合を避ける）
  // adapter: PrismaAdapter(prisma),
  events: {
    async signIn({ user, account, isNewUser }) {
      // Apple CalDAV認証の場合、追加のセッション処理
      if (account?.provider === 'apple-caldav') {
        console.log('=== Apple CalDAV signIn event ===', {
          userId: user.id,
          email: user.email,
          isNewUser
        });
      }
    }
  },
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
    CredentialsProvider({
      id: "apple-caldav",
      name: "Apple Calendar",
      credentials: {
        email: { label: "Apple ID", type: "email" },
        password: { label: "App-specific Password", type: "password" },
      },
      async authorize(credentials) {
        console.log('Apple CalDAV認証開始:', { email: credentials?.email });

        if (!credentials?.email || !credentials?.password) {
          console.error('Apple CalDAV: 認証情報が不足しています');
          return null;
        }

        try {
          // tsdavを使用してApple CalDAVサーバーに接続テスト
          console.log('tsdavクライアント作成中...');
          const { createDAVClient } = await import('tsdav');

          const client = await createDAVClient({
            serverUrl: 'https://caldav.icloud.com',
            credentials: {
              username: credentials.email,
              password: credentials.password,
            },
            authMethod: 'Basic',
            defaultAccountType: 'caldav',
          });

          console.log('CalDAVクライアント作成完了、カレンダー取得テスト中...');

          // 接続テストとして基本的な情報を取得
          const calendars = await client.fetchCalendars();
          console.log('カレンダー取得結果:', { count: calendars?.length });

          if (calendars && calendars.length >= 0) {
            console.log('Apple CalDAV認証成功');
            // 認証成功、ユーザー情報を返す
            return {
              id: credentials.email,
              email: credentials.email,
              name: credentials.email.split('@')[0],
              // Apple認証情報を含める（後でsignInコールバックで保存）
              appleCalDavEmail: credentials.email,
              appleCalDavPassword: credentials.password,
            } as any;
          }

          console.error('Apple CalDAV: カレンダー取得に失敗');
          return null;
        } catch (error) {
          console.error('Apple CalDAV認証エラー詳細:', {
            message: error instanceof Error ? error.message : String(error),
            stack: error instanceof Error ? error.stack : undefined,
            email: credentials.email,
          });
          return null;
        }
      },
    }),
  ],
  pages: {
    signIn: "/",
  },
  session: {
    strategy: "jwt", // CredentialsProvider対応のためjwtに変更
    maxAge: 30 * 24 * 60 * 60, // 30日
  },
  callbacks: {
    async jwt({ token, user, account, trigger }) {
      console.log('=== JWT callback ===', {
        trigger,
        hasUser: !!user,
        hasAccount: !!account,
        provider: account?.provider,
        tokenSub: token.sub
      });

      // 初回ログイン時にアカウント情報を保存
      if (account && user) {
        token.sub = user.id;
        token.email = user.email;
        token.provider = account.provider;

        // Google認証の場合はアクセストークンも保存
        if (account.provider === 'google') {
          token.accessToken = account.access_token;
          token.refreshToken = account.refresh_token;
          token.expiresAt = account.expires_at;
        }

        // Apple CalDAV認証の場合
        if (account.provider === 'apple-caldav') {
          // Apple認証情報はDBから取得する
          const userData = await prisma.user.findUnique({
            where: { id: user.id },
            select: {
              appleCalDavEmail: true,
              appleCalDavPassword: true
            }
          });

          token.appleCalDavEmail = userData?.appleCalDavEmail;
          token.appleCalDavPassword = userData?.appleCalDavPassword;
        }

        console.log('JWT token初期化完了:', {
          sub: token.sub,
          email: token.email,
          provider: token.provider
        });
      }

      return token;
    },
    async signIn({ user, account, profile }) {
      console.log('=== signIn callback開始 ===');
      console.log('User data:', {
        id: user?.id,
        email: user?.email,
        name: user?.name,
        hasAppleCalDavEmail: !!(user as any)?.appleCalDavEmail,
        hasAppleCalDavPassword: !!(user as any)?.appleCalDavPassword
      });
      console.log('Account data:', account ? {
        provider: account.provider,
        type: account.type
      } : null);

      try {
        // ★ Google認証の場合、手動でユーザー情報を処理（新規追加）
        if (account?.provider === 'google') {
          console.log('Google認証処理開始:', user.email);

          // ユーザーを作成または更新
          const savedUser = await prisma.user.upsert({
            where: { email: user.email! },
            update: {
              name: user.name || user.email!.split('@')[0],
              image: user.image,
            },
            create: {
              email: user.email!,
              name: user.name || user.email!.split('@')[0],
              image: user.image,
            },
          });

          console.log('Googleユーザー保存完了:', { id: savedUser.id, email: savedUser.email });

          // Accountテーブルにも情報を保存
          await prisma.account.upsert({
            where: {
              provider_providerAccountId: {
                provider: 'google',
                providerAccountId: account.providerAccountId,
              },
            },
            update: {
              access_token: account.access_token,
              refresh_token: account.refresh_token,
              expires_at: account.expires_at,
              token_type: account.token_type,
              scope: account.scope,
              id_token: account.id_token,
            },
            create: {
              userId: savedUser.id,
              type: account.type,
              provider: 'google',
              providerAccountId: account.providerAccountId,
              access_token: account.access_token,
              refresh_token: account.refresh_token,
              expires_at: account.expires_at,
              token_type: account.token_type,
              scope: account.scope,
              id_token: account.id_token,
            },
          });

          console.log('Google Accountテーブル保存完了');

          // ユーザーIDを設定してjwtコールバックで利用
          user.id = savedUser.id;
        }

        // Apple CalDAV認証の場合、手動でユーザー情報を処理
        if ((user as any).appleCalDavEmail && (user as any).appleCalDavPassword) {
          console.log('Apple CalDAV認証処理開始:', user.email);

          // ユーザーを作成または更新
          const savedUser = await prisma.user.upsert({
            where: { email: user.email! },
            update: {
              name: user.name || user.email!.split('@')[0],
              appleCalDavEmail: (user as any).appleCalDavEmail,
              appleCalDavPassword: (user as any).appleCalDavPassword,
            },
            create: {
              email: user.email!,
              name: user.name || user.email!.split('@')[0],
              appleCalDavEmail: (user as any).appleCalDavEmail,
              appleCalDavPassword: (user as any).appleCalDavPassword,
            },
          });

          console.log('ユーザー保存完了:', { id: savedUser.id, email: savedUser.email });

          // Accountテーブルにも情報を保存
          await prisma.account.upsert({
            where: {
              provider_providerAccountId: {
                provider: 'apple-caldav',
                providerAccountId: user.email!,
              },
            },
            update: {
              access_token: (user as any).appleCalDavPassword,
            },
            create: {
              userId: savedUser.id,
              type: 'credentials',
              provider: 'apple-caldav',
              providerAccountId: user.email!,
              access_token: (user as any).appleCalDavPassword,
            },
          });

          console.log('Accountテーブル保存完了');

          // JWT strategyの場合、手動でのSession作成は不要
          // ユーザーIDをuser.idとして設定してjwtコールバックで利用
          user.id = savedUser.id;
        }

        return true;
      } catch (error) {
        console.error('signIn callback エラー:', error);
        return true; // エラーでもログインは継続（既存のGoogleユーザーに影響しないように）
      }
    },
    async session({ session, token }) {
      // JWT strategyの場合、tokenからセッション情報を復元
      console.log('=== Session callback (JWT) ===', {
        tokenSub: token.sub,
        tokenEmail: token.email,
        tokenProvider: token.provider
      });

      if (!token.sub) {
        console.error('Session callback: token.sub が見つかりません');
        return session;
      }

      // トークンに保存された情報をセッションに含める
      session.user = {
        ...session.user,
        id: token.sub as string,
        email: token.email as string,
      };

      // Google認証の場合
      if (token.provider === 'google') {
        let accessToken = token.accessToken as string | undefined;

        // Googleアクセストークンの有効期限をチェック
        if (token.expiresAt && (token.expiresAt as number) * 1000 < Date.now()) {
          console.log('Googleアクセストークンが期限切れ、リフレッシュを試行');

          if (!token.refreshToken) {
            console.error('リフレッシュトークンがありません。再認証が必要です。');
            accessToken = undefined;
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
                  refresh_token: token.refreshToken as string,
                  grant_type: 'refresh_token',
                }),
              });

              if (response.ok) {
                const tokens = await response.json();
                accessToken = tokens.access_token;

                // データベースのアクセストークンを更新
                const googleAccount = await prisma.account.findFirst({
                  where: {
                    userId: token.sub as string,
                    provider: "google",
                  },
                });

                if (googleAccount) {
                  await prisma.account.update({
                    where: {
                      provider_providerAccountId: {
                        provider: 'google',
                        providerAccountId: googleAccount.providerAccountId,
                      },
                    },
                    data: {
                      access_token: tokens.access_token,
                      expires_at: Math.floor(Date.now() / 1000 + tokens.expires_in),
                    },
                  });
                }

                console.log('Googleアクセストークンをリフレッシュしました');
              } else {
                console.error('トークンリフレッシュに失敗しました');
                accessToken = undefined;
              }
            } catch (error) {
              console.error('トークンリフレッシュエラー:', error);
              accessToken = undefined;
            }
          }
        }

        return {
          ...session,
          accessToken: accessToken || null,
          provider: 'google',
        };
      }

      // Apple CalDAV認証の場合
      if (token.provider === 'apple-caldav') {
        return {
          ...session,
          appleCalDavEmail: token.appleCalDavEmail || null,
          appleCalDavPassword: token.appleCalDavPassword || null,
          provider: 'apple-caldav',
        };
      }

      return session;
    },
  },
};
