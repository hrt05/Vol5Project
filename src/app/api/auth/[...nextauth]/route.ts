import NextAuth, { type Session, type User } from "next-auth" // 1. SessionとUserの型をインポート
import GoogleProvider from "next-auth/providers/google"
import { PrismaAdapter } from "@next-auth/prisma-adapter"
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

export const authOptions = {
  adapter: PrismaAdapter(prisma),
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      // authorization: {
      //   // params: {
      //   //   scope:
      //   //     "openid https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/calendar.readonly",
      //   // },
      // },
    }),
  ],
  callbacks: {
    // 2. 引数に Session 型と User 型を指定
    async session({ session, user }: { session: Session; user: User }) {
      // session.user に id を追加する設定
      // この行が機能するためには、別途 型拡張 が推奨されます
      if (session.user) {
        session.user.id = user.id;
      }
      return session;
    },
  },
};

const handler = NextAuth(authOptions)

export { handler as GET, handler as POST }