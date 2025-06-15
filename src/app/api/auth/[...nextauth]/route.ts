import NextAuth, { type NextAuthOptions} from "next-auth"; // NextAuthOptions型を使うことでauthOptionsの型安全を確保
import GoogleProvider from "next-auth/providers/google"

export const authOptions: NextAuthOptions = {
    providers: [
        GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID!, // !をつけることで TypeScriptの非null断言
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        })
    ],
    callbacks: {
        // 認証が完了するとaccount.access_tokenをtoken.accessTokenに保存
        async jwt({ token, account}) { // jwtでアクセストークンを保存し、sessionでセッションに反映　これにより、クライアント側でアクセストークンを使ったAPIリクエストが可能
            if (account) {
                token.accessToken = account.access_token
            }
            return token // 初回認証時のみに渡され、それ以降のリクエストではundefined
        },
        async session({ session, token }) { // セッション情報にaccessTokenを追加し、クライアント側で利用できるようにする。
            (session as any).accessToken = token.accessToken // sessuibの型はNextAuthで定義されたものだが、カスタムプロパティを追加するために型の制約を回避(as any)。
            return session
        },
    },
}

const handler = NextAuth(authOptions)
export { handler as GET, handler as POST } // Next.jsのAPI Router(/api/auth...)で認証エンドポイントとして動作。