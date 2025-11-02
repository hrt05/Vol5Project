# APIエラーハンドリング規約

最終更新日: 2025-11-02

---

## 概要

Vol5Projectのすべ てのAPIエンドポイントは、統一されたエラーハンドリングシステムを使用します。これにより、フロントエンドでの一貫したエラー処理が可能になります。

---

## エラーレスポンス形式

### 標準エラーレスポンス

```typescript
{
  "error": string,        // エラータイプ（ApiErrorType enum）
  "message": string,      // 人間が読めるエラーメッセージ
  "details"?: unknown,    // オプション：詳細情報
  "code"?: string,        // オプション：エラーコード
  "timestamp": string     // ISO 8601形式のタイムスタンプ
}
```

### 成功レスポンス

```typescript
{
  "success": true,
  "data"?: T,            // オプション：レスポンスデータ
  "message"?: string,    // オプション：成功メッセージ
  "timestamp": string    // ISO 8601形式のタイムスタンプ
}
```

---

## HTTPステータスコード規約

### 成功系 (2xx)

| ステータスコード | 意味 | 使用ケース |
|---|---|---|
| **200 OK** | 成功 | GET, PUT, PATCH, DELETE成功時 |
| **201 Created** | 作成成功 | POST で新規リソース作成時 |
| **204 No Content** | コンテンツなし成功 | DELETE成功時（レスポンスボディなし） |

### クライアントエラー (4xx)

| ステータスコード | 意味 | 使用ケース |
|---|---|---|
| **400 Bad Request** | 不正なリクエスト | バリデーションエラー、必須フィールド不足 |
| **401 Unauthorized** | 未認証 | セッションなし、トークン期限切れ |
| **403 Forbidden** | 権限不足 | アクセス権限なし、グループメンバーでない |
| **404 Not Found** | リソース不在 | ユーザー・グループ・タスク等が存在しない |

### サーバーエラー (5xx)

| ステータスコード | 意味 | 使用ケース |
|---|---|---|
| **500 Internal Server Error** | サーバー内部エラー | DB エラー、外部API呼び出し失敗、予期しないエラー |

---

## エラータイプ一覧

### 認証エラー (401)

- `UNAUTHORIZED` - 認証が必要
- `TOKEN_EXPIRED` - アクセストークンが期限切れ
- `INVALID_CREDENTIALS` - 認証情報が無効

### 権限エラー (403)

- `FORBIDDEN` - アクセス禁止
- `INSUFFICIENT_PERMISSIONS` - 権限不足
- `NOT_GROUP_MEMBER` - グループメンバーではない

### リソースエラー (404)

- `NOT_FOUND` - リソースが見つからない
- `USER_NOT_FOUND` - ユーザーが見つからない
- `RESOURCE_NOT_FOUND` - 指定されたリソースが存在しない

### バリデーションエラー (400)

- `BAD_REQUEST` - 不正なリクエスト
- `INVALID_INPUT` - 無効な入力値
- `MISSING_REQUIRED_FIELD` - 必須フィールドが不足
- `INVALID_FORMAT` - フォーマットが無効

### サーバーエラー (500)

- `INTERNAL_ERROR` - サーバー内部エラー
- `DATABASE_ERROR` - データベースエラー
- `EXTERNAL_API_ERROR` - 外部API呼び出しエラー

---

## 使用例

### 1. 認証エラー

**リクエスト**: `GET /api/tasks`

**レスポンス** (401):
```json
{
  "error": "UNAUTHORIZED",
  "message": "Authentication required",
  "timestamp": "2025-11-02T12:34:56.789Z"
}
```

### 2. リソース不在エラー

**リクエスト**: `GET /api/groups/invalid-id`

**レスポンス** (404):
```json
{
  "error": "NOT_FOUND",
  "message": "Group not found",
  "timestamp": "2025-11-02T12:34:56.789Z"
}
```

### 3. バリデーションエラー

**リクエスト**: `POST /api/groups`
```json
{
  "description": "Test group"
  // nameフィールドが不足
}
```

**レスポンス** (400):
```json
{
  "error": "MISSING_REQUIRED_FIELD",
  "message": "Missing required field: name",
  "details": {
    "field": "name"
  },
  "timestamp": "2025-11-02T12:34:56.789Z"
}
```

### 4. 成功レスポンス

**リクエスト**: `POST /api/groups`
```json
{
  "name": "My Group",
  "description": "Test group"
}
```

**レスポンス** (201):
```json
{
  "success": true,
  "data": {
    "id": "cm1x2y3z4",
    "name": "My Group",
    "description": "Test group",
    "createdAt": "2025-11-02T12:34:56.789Z"
  },
  "message": "Resource created successfully",
  "timestamp": "2025-11-02T12:34:56.789Z"
}
```

---

## 実装ガイド

### APIルートでの使用方法

```typescript
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  checkAuth,
  userNotFound,
  badRequest,
  success,
  handleError
} from '@/lib/apiError';

export async function GET(request: NextRequest) {
  try {
    // 認証チェック
    const session = await getServerSession(authOptions);
    const authError = checkAuth(session);
    if (authError) return authError;

    // ユーザー取得
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });
    if (!user) return userNotFound();

    // バリデーション
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '10');
    if (limit < 1 || limit > 100) {
      return badRequest('Limit must be between 1 and 100');
    }

    // データ取得
    const data = await prisma.someModel.findMany({
      where: { userId: user.id },
      take: limit
    });

    // 成功レスポンス
    return success(data);

  } catch (error) {
    // エラーハンドリング
    return handleError(error, 'GET /api/example');
  }
}
```

### ヘルパー関数一覧

#### エラーレスポンス

- `unauthorized(message?, details?)` - 401 Unauthorized
- `forbidden(message?, details?)` - 403 Forbidden
- `notFound(resource?, details?)` - 404 Not Found
- `badRequest(message?, details?)` - 400 Bad Request
- `internalError(message?, details?)` - 500 Internal Server Error

#### 特定エラー

- `tokenExpired()` - トークン期限切れ
- `userNotFound()` - ユーザーが見つからない
- `notGroupMember(groupId?)` - グループメンバーではない
- `missingRequiredField(fieldName)` - 必須フィールド不足
- `databaseError(error)` - データベースエラー
- `externalApiError(apiName, error)` - 外部APIエラー

#### 成功レスポンス

- `success(data?, message?)` - 200 OK
- `created(data?, message?)` - 201 Created
- `noContent()` - 204 No Content

#### ユーティリティ

- `handleError(error, context?)` - try-catchエラーハンドラー
- `checkAuth(session)` - 認証チェック

---

## マイグレーション方針

### フェーズ1: 新規API
- すべての新規APIルートは統一エラーハンドリングを使用

### フェーズ2: 既存API（優先度高）
以下のAPIから順次修正：
1. 認証系API (`/api/auth/*`)
2. ユーザーリソース系API (`/api/user/*`, `/api/users/*`)
3. グループ系API (`/api/groups/*`)
4. タスク系API (`/api/tasks/*`)

### フェーズ3: 既存API（優先度中）
5. メール系API (`/api/mail/*`)
6. カレンダー系API (`/api/calendar/*`)
7. 同期系API (`/api/sync/*`)

### フェーズ4: その他
8. デバッグ系API (`/api/debug/*`)
9. その他のAPI

---

## テスト方針

### 1. 各APIエンドポイントで以下を確認

- ✅ 未認証時に401が返る
- ✅ 権限不足時に403が返る
- ✅ リソース不在時に404が返る
- ✅ バリデーションエラー時に400が返る
- ✅ サーバーエラー時に500が返る
- ✅ 成功時に適切なステータスコード（200/201/204）が返る

### 2. エラーレスポンス形式の確認

- ✅ `error`フィールドが存在する
- ✅ `message`フィールドが人間が読める形式
- ✅ `timestamp`フィールドがISO 8601形式
- ✅ 開発環境で`details`フィールドに詳細情報が含まれる
- ✅ 本番環境で機密情報が漏洩しない

---

## ベストプラクティス

### 1. エラーメッセージ

- **明確で具体的**: "Something went wrong" ではなく "Failed to create group: name is required"
- **ユーザーフレンドリー**: 技術的すぎる情報は`details`に含める
- **セキュリティ**: 機密情報（パスワード、トークン等）を含めない

### 2. ログ出力

```typescript
// エラー詳細はサーバー側でログ出力
console.error('Failed to create group:', {
  userId: user.id,
  error: error.message,
  stack: error.stack
});

// クライアントには簡潔なメッセージのみ
return internalError('Failed to create group');
```

### 3. 開発環境 vs 本番環境

```typescript
// 開発環境では詳細なエラー情報を返す
return internalError('Database connection failed', {
  host: dbHost,
  error: error.message,
  stack: error.stack
});

// 本番環境では詳細情報を隠す（apiError.tsで自動処理）
```

---

## 今後の拡張

- [ ] フロントエンド用のエラーハンドリングhook作成
- [ ] Sentryなどのエラー追跡ツール統合
- [ ] エラーログの集約と分析
- [ ] リトライロジックの実装
- [ ] レートリミットエラー (429 Too Many Requests)

---

**作成者**: AI開発支援
**最終更新**: 2025-11-02
