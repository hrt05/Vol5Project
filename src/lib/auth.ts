import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { PrismaAdapter } from "@next-auth/prisma-adapter";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export const authOptions: NextAuthOptions = {
  debug: true,
  logger: {
    error(code, metadata) {
      console.error('NextAuth Error:', code, metadata);
    },
    warn(code) {
      console.warn('NextAuth Warning:', code);
    },
    debug(code, metadata) {
      console.log('NextAuth Debug:', code, metadata);
    },
  },
  adapter: PrismaAdapter(prisma),
  pages: {
    signIn: '/api/auth/signin',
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
              image: null,
              // Apple認証情報を含める
              appleCalDavEmail: credentials.email,
              appleCalDavPassword: credentials.password,
            };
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
  session: {
    strategy: "jwt", // database から jwt に変更してテスト
  },
  callbacks: {
    async jwt({ token, user, account, profile, trigger, session }) {
      console.log('=== JWT callback開始 ===');
      console.log('JWT trigger:', trigger);
      console.log('Token sub:', token?.sub);
      console.log('User email:', user?.email);
      console.log('Account provider:', account?.provider);
      
      // 初回ログイン時にアカウント情報をトークンに保存
      if (account) {
        console.log('アカウント情報をJWTトークンに保存:', {
          provider: account.provider,
          access_token: !!account.access_token,
          refresh_token: !!account.refresh_token,
          expires_at: account.expires_at
        });
        
        token.accessToken = account.access_token;
        token.refreshToken = account.refresh_token;
        token.provider = account.provider;
        token.expiresAt = account.expires_at;
      }

      // ユーザー情報がある場合は保存
      if (user) {
        token.email = user.email;
        token.sub = user.id || user.email; // IDがない場合はメールを使用
      }

      return token;
    },
    async signIn({ user, account, profile, credentials }) {
      console.log('=== signIn callback開始 ===');
      console.log('User data:', { 
        id: user?.id, 
        email: user?.email, 
        name: user?.name,
        appleCalDavEmail: (user as any)?.appleCalDavEmail,
        appleCalDavPassword: (user as any)?.appleCalDavPassword ? '***MASKED***' : undefined
      });
      console.log('Account data:', account ? { 
        provider: account.provider, 
        type: account.type,
        providerAccountId: account.providerAccountId 
      } : null);
      console.log('Has credentials:', !!credentials);
      console.log('Has profile:', !!profile);
      
      try {
        // Prismaクライアント接続テスト
        console.log('Prismaクライアント接続テスト開始...');
        await prisma.$connect();
        console.log('✅ Prismaクライアント接続成功');
        
        // CredentialsProviderの場合、accountオブジェクトは自動作成されない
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
          const savedAccount = await prisma.account.upsert({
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

          console.log('アカウント保存完了:', { id: savedAccount.id, provider: savedAccount.provider });
          console.log('Apple CalDAV認証処理完了: 成功');
          return true;
        }
        
        // Googleプロバイダーなどその他の場合
        console.log('signIn callback完了: 通常フロー');
        return true;
        
      } catch (error) {
        console.error('=== signIn callback エラー詳細 ===');
        console.error('エラーメッセージ:', error instanceof Error ? error.message : String(error));
        console.error('エラースタック:', error instanceof Error ? error.stack : undefined);
        console.error('エラー型:', typeof error);
        console.error('エラーオブジェクト:', error);
        console.error('ユーザーメール:', user.email);
        console.error('Apple CalDAV データ存在:', !!(user as any).appleCalDavEmail);
        
        // Prismaエラーの詳細分析
        if (error instanceof Error) {
          if (error.message.includes('Invalid `prisma.')) {
            console.error('❌ Prismaスキーマエラーの可能性');
          }
          if (error.message.includes('Connection')) {
            console.error('❌ データベース接続エラーの可能性');
          }
          if (error.message.includes('Unknown argument')) {
            console.error('❌ Prismaフィールドが存在しないエラー');
          }
        }
        
        return false;
      }
    },
    async session({ session, token }) {
      console.log('session callback開始 (JWT):', { 
        tokenSub: token?.sub, 
        tokenProvider: (token as any)?.provider,
        tokenAccessToken: !!(token as any)?.accessToken,
        sessionUserEmail: session.user?.email 
      });
      
      try {
        const userEmail = session.user?.email || (token as any)?.email;
        if (!userEmail) {
          console.warn('ユーザーメールアドレスが存在しません');
          return session;
        }

        // JWTトークンからアクセストークンとプロバイダー情報を取得
        const tokenAccessToken = (token as any)?.accessToken;
        const tokenProvider = (token as any)?.provider;
        
        console.log('JWTトークンからの情報:', {
          provider: tokenProvider,
          hasAccessToken: !!tokenAccessToken,
          expiresAt: (token as any)?.expiresAt
        });

        // データベースからユーザー情報を取得（Apple CalDAV情報用）
        const userData = await prisma.user.findUnique({
          where: { email: userEmail },
          include: { accounts: true }
        });

        // JWTトークンの情報を優先的に使用
        let accessToken = tokenAccessToken;
        let provider = tokenProvider;

        // データベースに保存されているアカウント情報（フォールバック用）
        const dbAccount = userData?.accounts?.find(acc => 
          acc.provider === 'google' || acc.provider === 'apple-caldav'
        );

        // プロバイダー情報がない場合はデータベースから取得
        if (!provider && dbAccount) {
          provider = dbAccount.provider;
          accessToken = dbAccount.access_token;
        }

        console.log('session callback - データ取得結果:', {
          provider: provider,
          hasAccessToken: !!accessToken,
          hasAppleData: !!(userData?.appleCalDavEmail && userData?.appleCalDavPassword),
          fromToken: !!tokenAccessToken,
          fromDB: !!dbAccount?.access_token
        });

        // Googleプロバイダーの場合のみアクセストークンの有効期限をチェック
        if (provider === 'google' && (token as any)?.expiresAt && (token as any).expiresAt * 1000 < Date.now()) {
          console.log('アクセストークンが期限切れ、リフレッシュを試行');
          
          const refreshToken = (token as any)?.refreshToken || dbAccount?.refresh_token;
          if (!refreshToken) {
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
                  refresh_token: refreshToken,
                  grant_type: 'refresh_token',
                }),
              });

              if (response.ok) {
                const tokens = await response.json();
                
                // データベースのアクセストークンを更新（存在する場合）
                if (dbAccount) {
                  await prisma.account.update({
                    where: {
                      provider_providerAccountId: {
                        provider: 'google',
                        providerAccountId: dbAccount.providerAccountId,
                      },
                    },
                    data: {
                      access_token: tokens.access_token,
                      expires_at: Math.floor(Date.now() / 1000 + tokens.expires_in),
                    },
                  });
                }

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

        const sessionData = {
          ...session,
          user: {
            ...session.user,
            id: userData?.id || token?.sub || session.user?.email,
          },
          accessToken: accessToken || null,
          provider: provider || null,
          // Apple CalDAV情報を含める
          appleCalDavEmail: userData?.appleCalDavEmail || null,
          appleCalDavPassword: userData?.appleCalDavPassword || null,
        };

        console.log('session callback完了:', {
          provider: sessionData.provider,
          hasAccessToken: !!sessionData.accessToken,
          hasAppleData: !!(sessionData.appleCalDavEmail && sessionData.appleCalDavPassword),
          userId: sessionData.user.id
        });

        return sessionData;
      } catch (error) {
        console.error('session callback エラー:', {
          message: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
          tokenSub: token?.sub
        });
        
        // エラーが発生してもセッションは返す
        return {
          ...session,
          user: {
            ...session.user,
            id: token?.sub,
          },
          accessToken: null,
          provider: null,
          appleCalDavEmail: null,
          appleCalDavPassword: null,
        };
      }
    },
  },
};
