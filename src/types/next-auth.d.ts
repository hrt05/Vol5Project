import NextAuth from "next-auth";

declare module "next-auth" { // declare module"next-auth"を使い、SessionインターフェースにaccessTokenを追加します
    interface Session {
        accessToken?: string // オプショナル(?)にしているので、トークンが必ずしも存在しなくても問題なく動作します。
    }
}

import { DefaultSession } from "next-auth";

declare module "next-auth" {
  /**
   * `useSession` や `getSession` などで返される Session オブジェクトの型
   */
  interface Session {
    user: {
      id: string; // ⬅️ userオブジェクトにidプロパティを追加
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
    interface JWT {
        accessToken?: string
    }
}