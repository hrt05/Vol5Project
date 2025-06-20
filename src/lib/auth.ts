import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      authorization: {
        params: {
          scope: [
            "openid",
            "email", 
            "profile",
            "https://www.googleapis.com/auth/calendar",
            "https://www.googleapis.com/auth/calendar.events"
          ].join(" "),
          access_type: "offline",
          prompt: "consent",
        }
      }
    }),
  ],
  session: {
    strategy: "jwt",
  },
  callbacks: {
    async jwt({ token, account }) {
      // デバッグログ
      console.log("=== JWT CALLBACK START ===");
      console.log("account:", account ? {
        provider: account.provider,
        access_token: account.access_token ? "EXISTS" : "MISSING",
        refresh_token: account.refresh_token ? "EXISTS" : "MISSING",
        expires_at: account.expires_at,
        scope: account.scope
      } : null);
      console.log("token before:", {
        accessToken: token.accessToken ? "EXISTS" : "MISSING",
        refreshToken: token.refreshToken ? "EXISTS" : "MISSING"
      });

      // アカウント情報がある場合（初回ログイン時）
      if (account) {
        console.log("🔄 Account provided, updating token");
        token.accessToken = account.access_token;
        token.refreshToken = account.refresh_token;
        token.expiresAt = account.expires_at;
      }

      console.log("token after:", {
        accessToken: token.accessToken ? "EXISTS" : "MISSING",
        refreshToken: token.refreshToken ? "EXISTS" : "MISSING"
      });
      console.log("=== JWT CALLBACK END ===");

      return token;
    },
    async session({ session, token }) {
      console.log("=== SESSION CALLBACK START ===");
      console.log("token in session:", {
        accessToken: token.accessToken ? "EXISTS" : "MISSING"
      });

      // アクセストークンをセッションに追加
      if (token.accessToken) {
        (session as any).accessToken = token.accessToken;
      }

      console.log("session after:", {
        accessToken: (session as any).accessToken ? "EXISTS" : "MISSING"
      });
      console.log("=== SESSION CALLBACK END ===");

      return session;
    },
  },
  debug: true, // 詳細なデバッグログを有効化
};

async function refreshAccessToken(token: any) {
  try {
    console.log('=== Refreshing Access Token ===');
    console.log('Refresh token available:', !!token.refreshToken);
    
    if (!token.refreshToken) {
      console.log('No refresh token available');
      return {
        ...token,
        error: "NoRefreshToken",
      };
    }

    const url = "https://oauth2.googleapis.com/token";
    
    const response = await fetch(url, {
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        grant_type: "refresh_token",
        refresh_token: token.refreshToken,
      }),
      method: "POST",
    });

    const refreshedTokens = await response.json();
    console.log('Refresh response status:', response.status);
    console.log('Refresh response:', refreshedTokens);

    if (!response.ok) {
      console.error('Refresh failed:', refreshedTokens);
      throw refreshedTokens;
    }

    const newToken = {
      ...token,
      accessToken: refreshedTokens.access_token,
      expiresAt: Math.floor(Date.now() / 1000 + refreshedTokens.expires_in),
      refreshToken: refreshedTokens.refresh_token ?? token.refreshToken,
    };
    
    console.log('New token created:', { ...newToken, accessToken: '***' });
    return newToken;
  } catch (error) {
    console.error("Error refreshing access token:", error);
    return {
      ...token,
      error: "RefreshAccessTokenError",
    };
  }
}