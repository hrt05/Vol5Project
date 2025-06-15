import NextAuth from "next-auth";

declare module "next-auth" { // declare module"next-auth"を使い、SessionインターフェースにaccessTokenを追加します
    interface Session {
        accessToken?: string // オプショナル(?)にしているので、トークンが必ずしも存在しなくても問題なく動作します。
    }
}

declare module "next-auth/jwt" {
    interface JWT {
        accessToken?: string
    }
}