# NOW.md - プロジェクト現状ドキュメント

**更新日**: 2025年10月27日
**ステータス**: Apple CalDAV統合完了・修正対応完了
**ブランチ**: `feature/apple-integration`
**ベース**: `main`

---

## 📋 目次

1. [プロジェクト概要](#プロジェクト概要)
2. [達成した機能](#達成した機能)
3. [最新の修正内容](#最新の修正内容)
4. [現在の不具合・既知の問題](#現在の不具合既知の問題)
5. [システム構成](#システム構成)
6. [今後の残タスク](#今後の残タスク)
7. [データベース構造](#データベース構造)
8. [開発環境セットアップ](#開発環境セットアップ)

---

## プロジェクト概要

**プロジェクト名**: Vol5Project
**説明**: Google/Apple統合認証・Gmail/iCloudメール・Calendar統合・AI機能を備えた総合生産性管理アプリケーション

### 主な特徴
- **マルチプロバイダー対応**: Google OAuth + Apple CalDAV（iCloud）
- **データキャッシング**: メール・カレンダーをDBに保存し高速表示
- **AI機能**: Gemini APIによるメール分析・タスク抽出・活動提案
- **グループ機能**: チーム向けカレンダー・メール共有、リアルタイムチャット
- **Sage AI**: 音声付きAIアシスタント

---

## 達成した機能

### ✅ Google統合機能（既存）

#### 認証
- Google OAuth認証（NextAuth.js + JWT戦略）
- セッション管理
- トークンリフレッシュ

#### メール機能
- Gmail API経由でメール取得
- Gemini APIによるメール内容分析
- タスク自動抽出（締切・優先度判定）
- 検索・フィルタリング
- カレンダー連携

#### カレンダー機能
- Google Calendar API経由で予定取得
- 空き時間検出
- AI活動提案（Gemini API）
- ユーザー嗜好学習
- イベント作成・登録

#### データキャッシング
- **UserEmail**: Gmailメールキャッシュ
- **UserEvent**: Google Calendarイベントキャッシュ
- **EmailTask**: メールから抽出されたタスク
- **SyncMetadata**: 同期メタデータ管理
- **SyncLog**: 同期履歴ログ

#### ダッシュボード
- 今日のタスク表示
- Sage提案（タスクアドバイス・生活サポート）
- 最近の予定・メール表示
- 同期制御バー（自動/手動同期）

#### グループ機能
- グループ作成・管理
- メンバー招待（メール送信）
- グループカレンダー共有（Google対応）
- グループメール共有（Google対応）
- リアルタイムグループチャット
- Sage AI統合（音声応答）

#### AI機能
- Gemini APIによるメール分析
- タスク抽出・優先度判定
- 活動提案・カテゴリ分類
- チャット応答生成
- 音声合成（Google Cloud TTS）

---

### ✅ Apple CalDAV統合機能（新規実装完了）

#### 認証
- Apple CalDAV認証（CredentialsProvider）
- JWT戦略でセッション管理
- Apple ID + App専用パスワード認証
- CalDAV接続テストによる認証確認
- User/Accountテーブルへの自動保存

#### iCloudメール機能
- IMAP経由でiCloudメール取得
- **サービス**: `IMAPService` (`src/services/imapService.ts`)
- **API**: `/api/mail/icloud-sync` - メール取得＋DB保存
- **プロトコル**: IMAP over TLS (`imap.mail.me.com:993`)
- **ライブラリ**: `node-imap`, `mailparser`
- **DB保存**: UserEmailテーブル（`provider: 'apple-caldav'`）

#### Apple Calendar機能
- CalDAV経由でApple Calendarイベント取得
- **サービス**: `CalDAVService` (`src/services/caldav.ts`)
- **API**: `/api/calendar/caldav-events` - イベント取得＋DB保存
- **プロトコル**: CalDAV (`https://caldav.icloud.com`)
- **ライブラリ**: `tsdav`
- **DB保存**: UserEventテーブル（`provider: 'apple-caldav'`）

#### データベース拡張
- **User**: `appleCalDavEmail`, `appleCalDavPassword` フィールド追加
- **UserEmail**: `provider`, `icloudMessageId` フィールド追加
- **UserEvent**: `provider`, `caldavEventId`, `caldavUrl` フィールド追加
- **マイグレーション**: `20251027030258_add_apple_caldav_support`

#### 統一同期API
- **API**: `/api/sync/unified` - Gmail/iCloud一括同期
- プロバイダー自動判定
- Google: Gmail API + Google Calendar API
- Apple CalDAV: IMAP + CalDAV
- SyncMetadata/SyncLog更新

#### プロバイダー非依存のダッシュボードAPI
- `/api/dashboard/emails` - UserEmailテーブルから取得（Google/Apple共通）
- `/api/dashboard/calendar` - UserEventテーブルから取得（Google/Apple共通）
- `/api/data/cached` - キャッシュデータ一括取得（Google/Apple共通）

---

## 最新の修正内容

### 2025年10月27日: Google認証エラー修正

#### 問題
- PrismaAdapterを無効化し、JWT戦略に切り替えた結果、Google認証時にUserレコードが作成されない
- Apple CalDAV認証のみUser作成処理があり、Google認証には存在しない
- 各API (`/api/sync/unified`, `/api/tasks`, `/api/data/cached`, `/api/dashboard/*`) が「User not found (404)」エラーを返す

#### 修正内容

**1. `src/lib/auth.ts` - signInコールバック修正**
```typescript
// Google認証時もUser/Account作成処理を追加
if (account?.provider === 'google') {
  const savedUser = await prisma.user.upsert({
    where: { email: user.email! },
    update: { name: user.name, image: user.image },
    create: { email: user.email!, name: user.name, image: user.image }
  });

  await prisma.account.upsert({
    where: { provider_providerAccountId: { ... } },
    update: { access_token, refresh_token, ... },
    create: { userId: savedUser.id, ... }
  });

  user.id = savedUser.id;
}
```

**2. 全APIでUser not found処理を修正**
- `/api/sync/unified/route.ts`
- `/api/tasks/route.ts` (GET/POST両方)
- `/api/data/cached/route.ts`
- `/api/dashboard/emails/route.ts`
- `/api/dashboard/calendar/route.ts`

変更内容:
```typescript
// Before: 404エラー
if (!user) {
  return NextResponse.json({ error: 'User not found' }, { status: 404 });
}

// After: 200 + 空データ
if (!user) {
  return NextResponse.json({
    emails: [], // or events: [], tasks: []
    count: 0,
    message: 'User not found. Please try logging in again.'
  }, { status: 200 });
}
```

#### 期待される結果
- ✅ Google認証後、Userレコードが自動作成される
- ✅ 初回ログイン時、データが空でもエラーなく動作
- ✅ 同期実行後、データが正常に表示される
- ✅ Apple CalDAV認証も引き続き正常動作

---

## 現在の不具合・既知の問題

### ✅ 修正済み
- ~~Google認証時にUserレコードが作成されない~~ → **修正完了**
- ~~初回ログイン時に404エラー~~ → **修正完了**
- ~~データが空の状態でエラーが発生~~ → **修正完了**

### ⚠️ 未実装機能（オプション）
- グループメール共有のApple CalDAV対応（UserEmail → GroupEmail変換）
- グループカレンダー共有のApple CalDAV対応（UserEvent → GroupEvent変換）
- GroupCalendarView/GroupEmailViewのプロバイダー対応

### 🔒 セキュリティ注意事項
- **App専用パスワード**: 現在プレーンテキストでDB保存 → 暗号化推奨
- **TLS証明書検証**: 開発環境では無効化 → 本番では有効化必須

### 📝 機能制限
- iCloudメールはINBOXのみ対応（他フォルダ未対応）
- CalDAVイベントは取得・作成のみ（更新・削除未実装）
- 複数カレンダー選択機能なし

---

## システム構成

### アーキテクチャ概要

```
┌─────────────────────────────────────────────────────────────┐
│                     フロントエンド                           │
│  Next.js 15.3.3 + React 19 + TypeScript 5                   │
│  - ダッシュボード                                             │
│  - メール/カレンダー/グループ/Sage画面                          │
│  - 認証UI（Google/Apple選択）                                 │
└────────────┬────────────────────────────────────────────────┘
             │
             │ Next.js API Routes
             ▼
┌─────────────────────────────────────────────────────────────┐
│                     バックエンド                             │
│  - 認証API (NextAuth.js 4.24.11)                            │
│  - メール/カレンダー同期API                                   │
│  - ダッシュボードAPI                                          │
│  - グループAPI                                                │
│  - Sage AI API                                               │
└────┬──────┬──────┬──────┬──────┬──────────────────────────┘
     │      │      │      │      │
     │      │      │      │      │
     ▼      ▼      ▼      ▼      ▼
┌────────┬──────┬──────┬──────┬──────────────────────────────┐
│ Google │ Apple│Gemini│ TTS  │ PostgreSQL + Prisma ORM      │
│  OAuth │CalDAV│ API  │ API  │                              │
│  Gmail │ IMAP │      │      │ - User/Account/Session       │
│Calendar│      │      │      │ - UserEmail/UserEvent        │
│        │      │      │      │ - Group/GroupMember          │
│        │      │      │      │ - EmailTask/SyncMetadata     │
└────────┴──────┴──────┴──────┴──────────────────────────────┘
```

### 技術スタック

**フロントエンド**
- Next.js 15.3.3 (App Router)
- React 19
- TypeScript 5
- lucide-react 0.515.0 (アイコン)
- CSS Modules

**バックエンド**
- Next.js API Routes
- NextAuth.js 4.24.11 (JWT戦略)
- Prisma ORM 6.17.1

**データベース**
- PostgreSQL
- Docker

**外部API**
- Google APIs 150.0.1
  - Gmail API
  - Google Calendar API
- Google Gemini API
- Google Cloud Text-to-Speech API
- Apple CalDAV (`caldav.icloud.com`)
- Apple IMAP (`imap.mail.me.com`)

**新規ライブラリ（Apple統合）**
- `tsdav ^2.1.5` - CalDAVクライアント
- `node-imap ^0.9.6` - IMAPクライアント
- `mailparser ^3.7.4` - メールパーサー

### 主要APIエンドポイント

#### 認証
| エンドポイント | メソッド | 説明 |
|--------------|---------|------|
| `/api/auth/[...nextauth]` | GET/POST | NextAuth.js認証エンドポイント |

#### 同期
| エンドポイント | メソッド | 説明 |
|--------------|---------|------|
| `/api/sync/unified` | POST | Gmail/iCloud一括同期 |
| `/api/mail/icloud-sync` | POST | iCloudメール同期＋DB保存 |
| `/api/calendar/caldav-events` | GET | Apple Calendarイベント取得＋DB保存 |

#### ダッシュボード（プロバイダー非依存）
| エンドポイント | メソッド | 説明 |
|--------------|---------|------|
| `/api/dashboard/emails` | GET | UserEmailから最新メール取得 |
| `/api/dashboard/calendar` | GET | UserEventから今月のイベント取得 |
| `/api/data/cached` | GET | キャッシュデータ一括取得 |

#### タスク
| エンドポイント | メソッド | 説明 |
|--------------|---------|------|
| `/api/tasks` | GET | タスク一覧取得 |
| `/api/tasks` | POST | タスク保存 |
| `/api/tasks/[taskId]` | PATCH | タスク完了状態更新 |

#### グループ
| エンドポイント | メソッド | 説明 |
|--------------|---------|------|
| `/api/groups` | GET/POST | グループ一覧/作成 |
| `/api/groups/[groupId]` | GET/PATCH/DELETE | グループ詳細/更新/削除 |
| `/api/groups/[groupId]/chat/messages` | GET/POST | チャットメッセージ |
| `/api/groups/[groupId]/sage/chat` | POST | Sage AIチャット |

---

## 今後の残タスク

### 🔴 優先度: 高（テスト実施）
- [ ] **Google認証の動作テスト**
  - 初回ログイン時のUser/Account作成確認
  - 統一同期API実行
  - ダッシュボード表示確認

- [ ] **Apple CalDAV認証の動作テスト**
  - Apple ID + App専用パスワード認証
  - iCloudメール同期
  - Apple Calendarイベント同期
  - ダッシュボード表示確認

- [ ] **空データ状態のエラーハンドリング確認**
  - 初回ログイン直後（データなし）
  - 同期実行前（データなし）
  - 同期実行後（データあり）

### 🟡 優先度: 中（オプション - グループ機能）
- [ ] **グループメール共有のApple CalDAV対応**
  - UserEmail → GroupEmail変換処理
  - `provider: 'apple-caldav'`メールの共有対応
  - GroupEmailView UI修正

- [ ] **グループカレンダー共有のApple CalDAV対応**
  - UserEvent → GroupEvent変換処理
  - `provider: 'apple-caldav'`イベントの共有対応
  - GroupCalendarView UI修正

- [ ] **グループUIコンポーネントの修正**
  - プロバイダー判定ロジック追加
  - Google/Apple CalDAV対応の表示切り替え

### 🟢 優先度: 低（将来の改善）
- [ ] **セキュリティ強化**
  - App専用パスワードの暗号化保存
  - TLS証明書検証の有効化（本番環境）

- [ ] **CalDAV機能拡張**
  - イベント更新・削除機能
  - 複数カレンダー選択機能
  - リアルタイム同期（Webhook/Polling）

- [ ] **iCloudメール機能拡張**
  - 全フォルダ対応（送信済み、ゴミ箱等）
  - メール送信機能

- [ ] **パフォーマンス最適化**
  - キャッシング戦略の改善
  - バックグラウンド同期ジョブ

- [ ] **コード整理**
  - 未使用バックアップファイル削除
  - カスタムフックの統合
  - API route構造の最適化

---

## データベース構造

### 主要モデル

#### 認証関連
```prisma
model User {
  id                   String    @id @default(cuid())
  email                String?   @unique
  name                 String?
  image                String?

  // Apple CalDAV認証情報
  appleCalDavEmail     String?
  appleCalDavPassword  String?   // ⚠️ 暗号化推奨

  // Sage音声設定
  sageVoiceEnabled     Boolean   @default(false)
  sageVoiceCharacterId String?
  sageVoiceSettings    Json?

  // リレーション
  accounts      Account[]
  sessions      Session[]
  userEmails    UserEmail[]
  userEvents    UserEvent[]
  emailTasks    EmailTask[]
  syncMetadata  SyncMetadata?
  // ... その他
}

model Account {
  id                String  @id @default(cuid())
  userId            String
  provider          String  // "google" | "apple-caldav"
  providerAccountId String
  access_token      String?
  refresh_token     String?
  expires_at        Int?

  user User @relation(fields: [userId], references: [id])

  @@unique([provider, providerAccountId])
}
```

#### データキャッシュ
```prisma
model UserEmail {
  id              String   @id @default(cuid())
  userId          String

  // プロバイダー識別
  provider        String   @default("google")  // "google" | "apple-caldav"
  gmailMessageId  String?
  icloudMessageId String?

  // メール情報
  subject         String
  fromEmail       String
  fromName        String?
  snippet         String
  body            String?
  receivedAt      DateTime

  // AI分析
  geminiAnalysis  Json?
  priority        String   @default("low")

  // ステータス
  isSynced        Boolean  @default(true)
  isTaskified     Boolean  @default(false)
  isSharedToGroup Boolean  @default(false)

  // リレーション
  user            User         @relation(...)
  emailTask       EmailTask?
  sharedToGroups  GroupEmail[]

  @@unique([userId, gmailMessageId])
  @@unique([userId, icloudMessageId])
  @@index([userId, provider])
}

model UserEvent {
  id              String   @id @default(cuid())
  userId          String

  // プロバイダー識別
  provider        String   @default("google")  // "google" | "apple-caldav"
  googleEventId   String?
  caldavEventId   String?
  caldavUrl       String?

  // イベント情報
  title           String
  description     String?
  startTime       DateTime
  endTime         DateTime
  location        String?
  isAllDay        Boolean  @default(false)

  // ステータス
  isSynced        Boolean  @default(true)
  isSharedToGroup Boolean  @default(false)

  // リレーション
  user            User         @relation(...)
  sharedToGroups  GroupEvent[]

  @@unique([userId, googleEventId])
  @@unique([userId, caldavEventId])
  @@index([userId, provider])
}
```

#### 同期管理
```prisma
model SyncMetadata {
  id               String   @id @default(cuid())
  userId           String   @unique

  // 最終同期時刻
  lastEmailSync    DateTime?
  lastCalendarSync DateTime?

  // 自動同期設定
  autoSyncInterval Int      @default(600)  // 秒（10分）
  autoSyncEnabled  Boolean  @default(true)

  // 統計情報
  totalEmails      Int      @default(0)
  totalEvents      Int      @default(0)
  totalTasks       Int      @default(0)

  // エラー管理
  lastSyncError    String?
  syncRetryCount   Int      @default(0)

  user User @relation(...)
}

model SyncLog {
  id           String   @id @default(cuid())
  userId       String
  syncType     String   // "email" | "calendar" | "full"
  status       String   // "success" | "partial" | "failed"
  itemsSynced  Int
  itemsFailed  Int
  duration     Int      // ミリ秒
  errorMessage String?
  createdAt    DateTime @default(now())

  user User @relation(...)
}
```

### マイグレーション履歴

| マイグレーション | 日付 | 内容 |
|----------------|------|------|
| `init` | 2025-06-16 | 初期テーブル作成 |
| `add_group_calendar_models` | 2025-06-20 | グループカレンダー機能 |
| `add_refresh_token_expires_in` | 2025-06-21 | リフレッシュトークン期限 |
| `add_group_email_model` | 2025-06-21 | グループメール機能 |
| `add_group_chat_models` | 2025-06-21 | グループチャット機能 |
| `add_sage_voice_features` | 2025-06-22 | Sage音声機能 |
| `add_user_preferences` | 2025-08-24 | ユーザー嗜好学習 |
| `add_email_task_model` | 2025-10-11 | EmailTaskモデル |
| `add_user_cache_tables` | 2025-10-12 | UserEmail/UserEventキャッシュ |
| `add_apple_caldav_fields` | 2025-10-14 | Apple CalDAV認証情報 |
| `add_apple_caldav_support` | **2025-10-27** | **Apple CalDAVプロバイダー対応** |

---

## 開発環境セットアップ

### 必要な環境変数

`.env`ファイルに以下を設定:

```bash
# データベース
DATABASE_URL="postgresql://user:password@localhost:5433/mydb"

# NextAuth.js
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-random-secret-key"

# Google OAuth
GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"

# Google Gemini API
GEMINI_API_KEY="your-gemini-api-key"

# Google Cloud TTS（オプション）
GOOGLE_APPLICATION_CREDENTIALS="path/to/service-account.json"

# 暗号化キー（将来の実装用）
# ENCRYPTION_KEY="32-character-encryption-key"
```

### セットアップ手順

```bash
# 1. リポジトリクローン
git clone <repository-url>
cd Vol5Project

# 2. 依存関係インストール
npm install

# 3. PostgreSQLコンテナ起動
cd docker
docker-compose up -d
cd ..

# 4. データベースマイグレーション
npx prisma migrate dev
npx prisma generate

# 5. 開発サーバー起動
npm run dev
```

### 起動コマンド

```bash
# 開発サーバー
npm run dev

# プロダクションビルド
npm run build
npm start

# データベース管理
npx prisma studio       # Prisma Studio起動
npx prisma migrate dev  # マイグレーション実行
npx prisma db push      # スキーマ同期（マイグレーションなし）

# データベースリセット
npx prisma migrate reset  # ⚠️ 全データ削除
```

### Apple CalDAV認証のセットアップ

**ユーザー側の準備（必須）**:
1. Apple IDで2ファクタ認証を有効化
2. https://appleid.apple.com にアクセス
3. 「セキュリティ」→「App用パスワード」
4. 16文字のパスワードを生成（ハイフン含む、例: `xxxx-xxxx-xxxx-xxxx`）

**アプリ側でのログイン**:
1. http://localhost:3000 にアクセス
2. 「Appleでログイン」を選択
3. Apple ID（例: `user@icloud.com`）を入力
4. App専用パスワード（16文字、ハイフン自動除去）を入力
5. 認証成功 → ダッシュボードへリダイレクト

---

## 参考ドキュメント

### 内部ドキュメント
- [CLAUDE.md](./CLAUDE.md) - 全体設計・機能仕様
- [apple.md](./apple.md) - Apple統合の詳細技術ドキュメント

### 外部リンク
- [Next.js Documentation](https://nextjs.org/docs)
- [NextAuth.js Documentation](https://next-auth.js.org/)
- [Prisma Documentation](https://www.prisma.io/docs)
- [Google Gmail API](https://developers.google.com/gmail/api)
- [Google Calendar API](https://developers.google.com/calendar)
- [Google Gemini API](https://ai.google.dev/)
- [Apple CalDAV Documentation](https://support.apple.com/ja-jp/HT202303)
- [tsdav - GitHub](https://github.com/natelindev/tsdav)
- [node-imap - GitHub](https://github.com/mscdex/node-imap)

---

**END OF DOCUMENT**
