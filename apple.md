# APPLE.md

## プロジェクト概要
Vol5ProjectのApple統合機能（iCloudカレンダー・iCloudメール）の実装ドキュメント

**ブランチ**: `apple-develop-roko`
**ベースブランチ**: `develop`
**作成日**: 2025年
**ステータス**: 調査完了・移行準備中

---

## 機能一覧

### 1. Apple CalDAV統合（iCloudカレンダー）
**説明**: CalDAVプロトコルを使用してiCloudカレンダーと連携

**主な機能**:
- iCloudカレンダーへの接続・認証
- カレンダー一覧取得
- イベント取得（日付範囲指定可能）
- イベント作成（通常イベント・終日イベント）
- タスクのカレンダー登録
- 接続テスト機能

**技術**:
- プロトコル: CalDAV (WebDAV拡張)
- サーバー: `https://caldav.icloud.com`
- 認証: Basic認証（Apple ID + App専用パスワード）
- ライブラリ: `tsdav ^2.1.5`

### 2. iCloudメール統合（IMAP）
**説明**: IMAPプロトコルを使用してiCloudメールと連携

**主な機能**:
- iCloudメールサーバーへの接続・認証
- INBOXからのメール取得
- メールパース（件名・送信者・本文・日付）
- Gmail形式への変換（統合API用）
- 接続テスト機能

**技術**:
- プロトコル: IMAP over TLS
- サーバー: `imap.mail.me.com:993`
- 認証: Basic認証（Apple ID + App専用パスワード）
- ライブラリ:
  - `node-imap ^0.9.6` - IMAPクライアント
  - `mailparser ^3.7.4` - メールパーサー

### 3. Apple認証システム
**説明**: NextAuth.jsを使用したApple CalDAV認証

**主な機能**:
- Apple専用ログインプロバイダー（`apple-caldav`）
- App専用パスワード入力フォーム
- 入力バリデーション（メールアドレス・16文字パスワード）
- ハイフン自動除去
- CalDAV接続による認証確認
- DBへの認証情報保存（暗号化推奨）

**ユーザーフロー**:
1. ログイン画面でプロバイダー選択（Google / Apple）
2. Apple選択 → Apple ID入力
3. App専用パスワード入力（詳細ガイド表示）
4. 接続テスト実行
5. 認証成功 → セッション作成・DB保存
6. ダッシュボードへリダイレクト

### 4. 統合メール機能
**説明**: Gmail + iCloudメールの統合取得API

**機能**:
- 複数プロバイダーからのメール取得
- 統一フォーマットへの変換
- 日付順ソート
- ソース識別（`source: 'gmail' | 'icloud'`）

---

## 技術スタック

### 新規追加ライブラリ
| パッケージ | バージョン | 用途 |
|-----------|----------|------|
| `tsdav` | ^2.1.5 | CalDAVクライアント（TypeScript対応） |
| `node-imap` | ^0.9.6 | IMAPクライアント |
| `imap-simple` | ^5.1.0 | IMAP簡易ラッパー（未使用？） |
| `mailparser` | ^3.7.4 | メールパーサー |
| `@types/node-imap` | ^0.9.3 | node-imapの型定義 |
| `@types/mailparser` | ^3.4.6 | mailparserの型定義 |

### 既存ライブラリの変更
| パッケージ | developバージョン | Appleブランチバージョン |
|-----------|-----------------|---------------------|
| `@prisma/client` | ^6.17.1 | ^6.10.0 |

---

## ファイル構成

### 新規ファイル（developに存在しない）

#### サービス層
- `src/services/caldav.ts` (335行) - CalDAVサービスクラス
- `src/services/icloud-mail.ts` (277行) - iCloudメールサービスクラス

#### コンポーネント
- `src/components/auth/ProviderSelector.tsx` (290行) - Google/Apple選択UI
- `src/components/auth/ProviderSelector.module.css` - スタイル

#### API Routes
- `src/app/api/mail/unified/route.ts` (216行) - 統合メール取得API
- `src/app/api/calendar/caldav-event/route.ts` (169行) - CalDAVイベント作成API
- `src/app/api/debug/caldav/route.ts` - CalDAV接続テストAPI
- `src/app/api/debug/caldav-calendar-test/route.ts` (236行) - カレンダー接続・イベント作成テスト
- `src/app/api/debug/icloud-mail/route.ts` - iCloudメール接続テストAPI
- `src/app/api/debug/icloud-mail-test/route.ts` (114行) - iCloudメール取得テスト

#### その他
- `debug-user.js` - ユーザーデバッグスクリプト

### 変更ファイル（developと差分あり）

#### データベース
- `prisma/schema.prisma` - Userモデルに`appleCalDavEmail`と`appleCalDavPassword`追加
- `prisma/migrations/20250910132547_add_apple_caldav_fields/migration.sql` - マイグレーション

#### 認証
- `src/lib/auth.ts` - `apple-caldav`プロバイダー追加、callbacks拡張

#### 既存コンポーネント
- `src/components/auth/Login.tsx` - ProviderSelector使用に変更
- `src/components/mail/Gmail.tsx` - 統合メールAPI対応（？）
- `src/components/calendar/GoogleCalendar.tsx` - CalDAV対応（？）

#### 設定ファイル
- `package.json` - 依存関係追加
- `package-lock.json` - 依存関係ロック

---

## API一覧

### 統合API
| エンドポイント | メソッド | 説明 | 認証 |
|--------------|---------|------|------|
| `/api/mail/unified` | GET | Gmail + iCloudメール統合取得 | 必要 |
| `/api/calendar/caldav-event` | POST | iCloudカレンダーにイベント作成 | 必要 |

### デバッグAPI
| エンドポイント | メソッド | 説明 | 認証 |
|--------------|---------|------|------|
| `/api/debug/caldav` | POST | CalDAV接続テスト | 不要（body指定） |
| `/api/debug/caldav-calendar-test` | GET | カレンダー接続テスト | 必要 |
| `/api/debug/caldav-calendar-test` | POST | タスクをiCloudカレンダーに登録 | 必要 |
| `/api/debug/icloud-mail` | POST | iCloudメール接続テスト | 不要（body指定） |
| `/api/debug/icloud-mail-test` | GET | iCloudメール取得テスト | 必要 |

### APIリクエスト例

#### CalDAVイベント作成
```typescript
POST /api/calendar/caldav-event
Content-Type: application/json

{
  "title": "会議",
  "description": "プロジェクトミーティング",
  "startTime": "2025-12-01T10:00:00Z",
  "endTime": "2025-12-01T11:00:00Z",
  "isAllDay": false
}
```

#### 統合メール取得
```typescript
GET /api/mail/unified?maxCount=20

Response:
{
  "emails": [
    {
      "id": "...",
      "subject": "件名",
      "from": "送信者 <email@example.com>",
      "snippet": "本文プレビュー...",
      "date": "2025-01-01T00:00:00Z",
      "source": "gmail" | "icloud"
    }
  ],
  "totalCount": 20,
  "sources": {
    "gmail": 15,
    "icloud": 5
  }
}
```

---

## データベース変更

### Userモデル拡張

```prisma
model User {
  id                   String             @id @default(cuid())
  name                 String?
  email                String?            @unique
  emailVerified        DateTime?
  image                String?

  // ★ Apple CalDAV専用の認証情報（新規追加）
  appleCalDavEmail     String?
  appleCalDavPassword  String?  // ⚠️ セキュリティ注意：暗号化推奨

  // ... 既存フィールド
}
```

### マイグレーション
```sql
-- 20250910132547_add_apple_caldav_fields
ALTER TABLE "User" ADD COLUMN "appleCalDavEmail" TEXT;
ALTER TABLE "User" ADD COLUMN "appleCalDavPassword" TEXT;
```

---

## developへの移行手順

### Step 1: ブランチ準備
```bash
# developブランチに切り替え
git checkout develop
git pull origin develop

# 作業用ブランチ作成
git checkout -b feature/apple-integration
```

### Step 2: 新規ファイルのコピー
以下のファイルをAppleブランチからコピー:

**優先度: 高（コンフリクトなし）**
```bash
# サービス
src/services/caldav.ts
src/services/icloud-mail.ts

# コンポーネント
src/components/auth/ProviderSelector.tsx
src/components/auth/ProviderSelector.module.css

# API Routes
src/app/api/mail/unified/route.ts
src/app/api/calendar/caldav-event/route.ts
src/app/api/debug/caldav/route.ts
src/app/api/debug/caldav-calendar-test/route.ts
src/app/api/debug/icloud-mail/route.ts
src/app/api/debug/icloud-mail-test/route.ts
```

### Step 3: package.json更新
```json
{
  "dependencies": {
    // 新規追加
    "tsdav": "^2.1.5",
    "node-imap": "^0.9.6",
    "mailparser": "^3.7.4"
  },
  "devDependencies": {
    // 新規追加
    "@types/node-imap": "^0.9.3",
    "@types/mailparser": "^3.4.6"
  }
}
```

```bash
npm install
```

### Step 4: Prismaスキーマ更新
`prisma/schema.prisma`の`User`モデルに以下を追加:
```prisma
model User {
  // ... 既存フィールド

  // ★ Apple CalDAV専用の認証情報
  appleCalDavEmail     String?
  appleCalDavPassword  String?

  // ... 既存リレーション
}
```

マイグレーション実行:
```bash
npx prisma migrate dev --name add_apple_caldav_fields
npx prisma generate
```

### Step 5: auth.ts統合

#### 5.1 プロバイダー追加
`src/lib/auth.ts`の`providers`配列に追加:
```typescript
import CredentialsProvider from "next-auth/providers/credentials";

providers: [
  GoogleProvider({
    // ... 既存設定
  }),

  // ★ 新規追加
  CredentialsProvider({
    id: "apple-caldav",
    name: "Apple Calendar",
    credentials: {
      email: { label: "Apple ID", type: "email" },
      password: { label: "App-specific Password", type: "password" },
    },
    async authorize(credentials) {
      // Appleブランチのauth.tsから該当コードをコピー
      // 行135-99
    },
  }),
],
```

#### 5.2 callbacksの統合
`signIn` callbackと`session` callbackを統合:
- Apple CalDAV認証情報のDB保存処理を追加
- セッションにApple認証情報を含める処理を追加

### Step 6: 動作確認

#### 6.1 認証テスト
1. アプリ起動: `npm run dev`
2. http://localhost:3000 にアクセス
3. Appleログインを選択
4. Apple ID + App専用パスワード入力
5. 認証成功を確認

#### 6.2 CalDAV接続テスト
```bash
# APIから直接テスト
curl -X POST http://localhost:3000/api/debug/caldav \
  -H "Content-Type: application/json" \
  -d '{
    "email": "your@icloud.com",
    "password": "your16charpassword"
  }'
```

#### 6.3 iCloudメールテスト
```bash
# 認証後にブラウザから
http://localhost:3000/api/debug/icloud-mail-test
```

#### 6.4 統合メール取得テスト
```bash
# 認証後にブラウザから
http://localhost:3000/api/mail/unified?maxCount=10
```

### Step 7: コミット・PR作成
```bash
git add .
git commit -m "feat: Apple統合機能を追加（CalDAV・iCloudメール）

- CalDAVサービス実装（tsdav）
- iCloudメールサービス実装（node-imap）
- Apple認証プロバイダー追加
- 統合メールAPI実装
- ProviderSelector UI追加
- デバッグAPI追加"

git push origin feature/apple-integration

# GitHub上でPR作成: feature/apple-integration → develop
```

---

## コンフリクトリスクと対応策

### 高リスク: `src/lib/auth.ts`
**問題**: developブランチの認証フローとAppleブランチのapple-caldav追加が競合する可能性

**対応策**:
1. developの最新auth.tsをベースにする
2. Appleブランチの`apple-caldav`プロバイダーのみを追加
3. `signIn` callbackにApple認証情報保存処理を追加
4. `session` callbackにApple認証情報取得処理を追加
5. 手動マージ・テスト実施

### 中リスク: `prisma/schema.prisma`
**問題**: developには`UserEmail`, `UserEvent`, `SyncMetadata`等の新規モデルあり

**対応策**:
1. developの最新schema.prismaをベースにする
2. `User`モデルに`appleCalDavEmail`と`appleCalDavPassword`のみを追加
3. 既存のリレーションを壊さない
4. マイグレーション実行前に必ずバックアップ

### 中リスク: `package.json`
**問題**: `@prisma/client`のバージョン差異

**対応策**:
- developの`^6.17.1`を採用（より新しい）
- Appleブランチの新規パッケージを追加
- `npm install`で依存関係を解決

### 低リスク: 新規ファイル
**対応策**:
- そのままコピーで問題なし
- importパスの確認のみ実施

---

## セキュリティ注意事項

### ⚠️ App専用パスワードの保存
**現状**: プレーンテキストでDBに保存

**推奨対応**:
1. **暗号化**: `crypto`モジュールで暗号化して保存
2. **環境変数**: 暗号化キーを`.env`で管理
3. **アクセス制限**: APIでのみ復号化、フロントエンドには渡さない

```typescript
import crypto from 'crypto';

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY; // 32文字
const ALGORITHM = 'aes-256-cbc';

function encrypt(text: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, Buffer.from(ENCRYPTION_KEY), iv);
  let encrypted = cipher.update(text);
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  return iv.toString('hex') + ':' + encrypted.toString('hex');
}

function decrypt(text: string): string {
  const parts = text.split(':');
  const iv = Buffer.from(parts.shift()!, 'hex');
  const encrypted = Buffer.from(parts.join(':'), 'hex');
  const decipher = crypto.createDecipheriv(ALGORITHM, Buffer.from(ENCRYPTION_KEY), iv);
  let decrypted = decipher.update(encrypted);
  decrypted = Buffer.concat([decrypted, decipher.final()]);
  return decrypted.toString();
}
```

### ⚠️ TLS証明書検証
**現状**: `rejectUnauthorized: false`で証明書検証を無効化

**推奨対応**:
- 本番環境では`rejectUnauthorized: true`に変更
- 証明書エラーは適切にログ記録

---

## テスト方法

### 単体テスト（推奨）
```typescript
// src/services/__tests__/caldav.test.ts
import { CalDAVService } from '../caldav';

describe('CalDAVService', () => {
  it('should connect to iCloud CalDAV', async () => {
    const service = new CalDAVService(
      process.env.TEST_APPLE_EMAIL!,
      process.env.TEST_APPLE_PASSWORD!
    );
    const result = await service.connect();
    expect(result).toBe(true);
  });
});
```

### 統合テスト
1. **認証フロー**: 実際にApple IDでログイン
2. **CalDAV接続**: デバッグAPIでテスト
3. **メール取得**: 統合APIでGmail+iCloud取得確認
4. **イベント作成**: CalDAVイベント作成APIで実際に登録

---

## 既知の問題・制限事項

### 1. App専用パスワードの取得が必要
- ユーザーは事前にApple IDサイトでApp専用パスワードを生成する必要がある
- 2ファクタ認証が有効でなければ生成できない

### 2. iCloudメールのフォルダ制限
- 現在はINBOXのみ対応
- 他のフォルダ（送信済み、ゴミ箱等）は未対応

### 3. CalDAVのイベント更新・削除未実装
- イベント作成のみ実装
- 更新・削除機能は今後追加予定

### 4. エラーハンドリングの改善余地
- 認証失敗時のエラーメッセージが不明瞭な場合がある
- リトライロジックなし

---

## 今後の改善案

### 短期（すぐ実装可能）
1. ✅ App専用パスワードの暗号化保存
2. ✅ エラーメッセージの日本語化・詳細化
3. ✅ ログレベルの適切な設定（debug/info/error）
4. ✅ TypeScript型定義の厳密化

### 中期（機能拡張）
1. 🔄 iCloudメールの全フォルダ対応
2. 🔄 CalDAVイベントの更新・削除機能
3. 🔄 複数カレンダーの選択機能
4. 🔄 リアルタイム同期（Webhook/Polling）

### 長期（アーキテクチャ改善）
1. 🚀 CalDAV/IMAPサービスのインターフェース抽象化
2. 🚀 プロバイダー拡張可能なアーキテクチャ（Outlook等）
3. 🚀 バックグラウンド同期ジョブ
4. 🚀 パフォーマンス最適化（キャッシング）

---

## 参考リンク

### Apple公式ドキュメント
- [App用パスワードの使い方](https://support.apple.com/ja-jp/HT204397)
- [CalDAV サーバー情報](https://support.apple.com/ja-jp/HT202303)
- [iCloud メールサーバー情報](https://support.apple.com/ja-jp/HT201372)

### ライブラリドキュメント
- [tsdav - GitHub](https://github.com/natelindev/tsdav)
- [node-imap - GitHub](https://github.com/mscdex/node-imap)
- [mailparser - GitHub](https://github.com/nodemailer/mailparser)

### CalDAVプロトコル
- [RFC 4791 - CalDAV](https://datatracker.ietf.org/doc/html/rfc4791)
- [RFC 6638 - CalDAV Scheduling](https://datatracker.ietf.org/doc/html/rfc6638)

---

## まとめ

Appleブランチには、**CalDAV（iCloudカレンダー）とIMAP（iCloudメール）の統合機能**が実装されています。

**移行の要点**:
1. ✅ 新規ファイルは競合なし（そのままコピー可）
2. ⚠️ `auth.ts`と`schema.prisma`は手動マージ必要
3. ⚠️ セキュリティ対策（パスワード暗号化）を実施推奨
4. ✅ デバッグAPIで段階的にテスト可能

**推奨移行順序**:
```
新規ファイル → package.json → Prisma → auth.ts → テスト → PR
```

この順序で進めることで、コンフリクトを最小限に抑えながら安全に統合できます。
