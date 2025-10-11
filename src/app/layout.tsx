import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { SessionProvider } from "@/components/ui/SessionProvider";
import AudioUnlocker from "@/components/auth/AudioUnlocker"; // 作成したコンポーネントをインポート

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "知恵の帳",
  description: "Gmail・カレンダー・AI機能を統合した生産性向上アプリケーション",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <head>
        {/* Google Identity Services */}
        <script src="https://accounts.google.com/gsi/client" async defer></script>
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        {/* AudioUnlockerでラップすることで、アプリケーション全体でアンロック処理が有効になる */}
        <AudioUnlocker>
          <SessionProvider>
            {children}
          </SessionProvider>
        </AudioUnlocker>
      </body>
    </html>
  );
}