// Next.js(App Router環境)でNextAuth.jsのセッション情報をReactコンポーネント階層に提供するためのラッパーを定義しています。
// SessionProviderはReactのコンテキストプロバイダーで内部フック(useContextなど)を使うために、クライアントコンポーネントである必要があります。

"use client";

import { SessionProvider as NextAuthSessionProvider } from "next-auth/react"; // asを使って名前をNextAuthProviderに変更しています。これはプロジェクト内で同盟のSessionProviderを定義するためにネーミング上の衝突回避です。

interface Props { // このコンポーネントがどんなpropsを受け取るのかを明示した型定義。
    children: React.ReactNode // childrenはこのプロバイダーで囲むコンポーネントたち。つまり、SessionProviderの中にレンダリングされるすべての要素
}

// グローバルにセッション情報を提供するための入口
// NextAuthのプロバイダーをラップし、アプリの任意の場所でSessionProviderを使いやすくする
export function SessionProvider({ children }: Props) { // 再定義されたSessionProviderコンポーネント。
    return ( // childrenをNextAuThSessionProviderの中にレンダリングすることで、その下の階層でuseSession()やgetSession()が使えるようになる。
        <NextAuthSessionProvider>
            {children}
        </NextAuthSessionProvider>
    )
}