import { NextResponse } from 'next/server';

/**
 * APIエラーハンドリング統一ライブラリ
 * すべてのAPIルートで一貫したエラーレスポンスを返すためのヘルパー
 */

// ========================================
// 型定義
// ========================================

/**
 * APIエラーレスポンスの標準型
 */
export interface ApiErrorResponse {
  error: string;
  message?: string;
  details?: unknown;
  code?: string;
  timestamp?: string;
}

/**
 * API成功レスポンスの標準型
 */
export interface ApiSuccessResponse<T = unknown> {
  success: true;
  data?: T;
  message?: string;
  timestamp?: string;
}

/**
 * エラータイプ
 */
export enum ApiErrorType {
  // 認証エラー (401)
  UNAUTHORIZED = 'UNAUTHORIZED',
  TOKEN_EXPIRED = 'TOKEN_EXPIRED',
  INVALID_CREDENTIALS = 'INVALID_CREDENTIALS',

  // 権限エラー (403)
  FORBIDDEN = 'FORBIDDEN',
  INSUFFICIENT_PERMISSIONS = 'INSUFFICIENT_PERMISSIONS',
  NOT_GROUP_MEMBER = 'NOT_GROUP_MEMBER',

  // リソースエラー (404)
  NOT_FOUND = 'NOT_FOUND',
  USER_NOT_FOUND = 'USER_NOT_FOUND',
  RESOURCE_NOT_FOUND = 'RESOURCE_NOT_FOUND',

  // バリデーションエラー (400)
  BAD_REQUEST = 'BAD_REQUEST',
  INVALID_INPUT = 'INVALID_INPUT',
  MISSING_REQUIRED_FIELD = 'MISSING_REQUIRED_FIELD',
  INVALID_FORMAT = 'INVALID_FORMAT',

  // サーバーエラー (500)
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  DATABASE_ERROR = 'DATABASE_ERROR',
  EXTERNAL_API_ERROR = 'EXTERNAL_API_ERROR',

  // その他
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

// ========================================
// エラーレスポンス生成ヘルパー
// ========================================

/**
 * 401 Unauthorized - 認証エラー
 */
export function unauthorized(
  message: string = 'Unauthorized',
  details?: unknown
): NextResponse<ApiErrorResponse> {
  return NextResponse.json(
    {
      error: ApiErrorType.UNAUTHORIZED,
      message,
      details,
      timestamp: new Date().toISOString(),
    },
    { status: 401 }
  );
}

/**
 * 403 Forbidden - 権限エラー
 */
export function forbidden(
  message: string = 'Forbidden',
  details?: unknown
): NextResponse<ApiErrorResponse> {
  return NextResponse.json(
    {
      error: ApiErrorType.FORBIDDEN,
      message,
      details,
      timestamp: new Date().toISOString(),
    },
    { status: 403 }
  );
}

/**
 * 404 Not Found - リソースが見つからない
 */
export function notFound(
  resource: string = 'Resource',
  details?: unknown
): NextResponse<ApiErrorResponse> {
  return NextResponse.json(
    {
      error: ApiErrorType.NOT_FOUND,
      message: `${resource} not found`,
      details,
      timestamp: new Date().toISOString(),
    },
    { status: 404 }
  );
}

/**
 * 400 Bad Request - バリデーションエラー
 */
export function badRequest(
  message: string = 'Bad request',
  details?: unknown
): NextResponse<ApiErrorResponse> {
  return NextResponse.json(
    {
      error: ApiErrorType.BAD_REQUEST,
      message,
      details,
      timestamp: new Date().toISOString(),
    },
    { status: 400 }
  );
}

/**
 * 500 Internal Server Error - サーバーエラー
 */
export function internalError(
  message: string = 'Internal server error',
  details?: unknown
): NextResponse<ApiErrorResponse> {
  console.error('Internal server error:', { message, details });
  return NextResponse.json(
    {
      error: ApiErrorType.INTERNAL_ERROR,
      message,
      details: process.env.NODE_ENV === 'development' ? details : undefined,
      timestamp: new Date().toISOString(),
    },
    { status: 500 }
  );
}

// ========================================
// 特定エラータイプのヘルパー
// ========================================

/**
 * トークン期限切れエラー
 */
export function tokenExpired(): NextResponse<ApiErrorResponse> {
  return NextResponse.json(
    {
      error: ApiErrorType.TOKEN_EXPIRED,
      message: 'Access token has expired',
      code: 'TOKEN_EXPIRED',
      timestamp: new Date().toISOString(),
    },
    { status: 401 }
  );
}

/**
 * ユーザーが見つからないエラー
 */
export function userNotFound(): NextResponse<ApiErrorResponse> {
  return NextResponse.json(
    {
      error: ApiErrorType.USER_NOT_FOUND,
      message: 'User not found',
      code: 'USER_NOT_FOUND',
      timestamp: new Date().toISOString(),
    },
    { status: 404 }
  );
}

/**
 * グループメンバーではないエラー
 */
export function notGroupMember(groupId?: string): NextResponse<ApiErrorResponse> {
  return NextResponse.json(
    {
      error: ApiErrorType.NOT_GROUP_MEMBER,
      message: 'You are not a member of this group',
      details: groupId ? { groupId } : undefined,
      timestamp: new Date().toISOString(),
    },
    { status: 403 }
  );
}

/**
 * 必須フィールド不足エラー
 */
export function missingRequiredField(fieldName: string): NextResponse<ApiErrorResponse> {
  return NextResponse.json(
    {
      error: ApiErrorType.MISSING_REQUIRED_FIELD,
      message: `Missing required field: ${fieldName}`,
      details: { field: fieldName },
      timestamp: new Date().toISOString(),
    },
    { status: 400 }
  );
}

/**
 * データベースエラー
 */
export function databaseError(error: unknown): NextResponse<ApiErrorResponse> {
  console.error('Database error:', error);
  return NextResponse.json(
    {
      error: ApiErrorType.DATABASE_ERROR,
      message: 'Database operation failed',
      details: process.env.NODE_ENV === 'development' ? error : undefined,
      timestamp: new Date().toISOString(),
    },
    { status: 500 }
  );
}

/**
 * 外部API呼び出しエラー
 */
export function externalApiError(
  apiName: string,
  error: unknown
): NextResponse<ApiErrorResponse> {
  console.error(`External API error (${apiName}):`, error);
  return NextResponse.json(
    {
      error: ApiErrorType.EXTERNAL_API_ERROR,
      message: `External API call failed: ${apiName}`,
      details: process.env.NODE_ENV === 'development' ? error : undefined,
      timestamp: new Date().toISOString(),
    },
    { status: 500 }
  );
}

// ========================================
// 成功レスポンス生成ヘルパー
// ========================================

/**
 * 200 OK - 成功レスポンス
 */
export function success<T = unknown>(
  data?: T,
  message?: string
): NextResponse<ApiSuccessResponse<T>> {
  return NextResponse.json({
    success: true,
    data,
    message,
    timestamp: new Date().toISOString(),
  });
}

/**
 * 201 Created - 作成成功レスポンス
 */
export function created<T = unknown>(
  data?: T,
  message?: string
): NextResponse<ApiSuccessResponse<T>> {
  return NextResponse.json(
    {
      success: true,
      data,
      message: message || 'Resource created successfully',
      timestamp: new Date().toISOString(),
    },
    { status: 201 }
  );
}

/**
 * 204 No Content - コンテンツなし成功
 */
export function noContent(): NextResponse {
  return new NextResponse(null, { status: 204 });
}

// ========================================
// エラーハンドリングユーティリティ
// ========================================

/**
 * try-catchブロック用のエラーハンドラー
 * @param error キャッチされたエラー
 * @param context エラーコンテキスト
 * @returns 適切なエラーレスポンス
 */
export function handleError(
  error: unknown,
  context?: string
): NextResponse<ApiErrorResponse> {
  console.error(`Error ${context ? `in ${context}` : ''}:`, error);

  // Prismaエラー
  if (error && typeof error === 'object' && 'code' in error) {
    const prismaError = error as { code: string; meta?: unknown };
    if (prismaError.code === 'P2002') {
      return badRequest('Duplicate entry', prismaError.meta);
    }
    if (prismaError.code === 'P2025') {
      return notFound('Resource');
    }
    return databaseError(error);
  }

  // Errorオブジェクト
  if (error instanceof Error) {
    return internalError(error.message, { stack: error.stack });
  }

  // その他
  return internalError('Unknown error occurred', error);
}

/**
 * 認証チェック用ヘルパー
 * @param session NextAuthセッション
 * @returns セッションがない場合はunauthorizedレスポンス、ある場合はnull
 */
export function checkAuth(session: unknown): NextResponse<ApiErrorResponse> | null {
  if (!session || typeof session !== 'object' || !('user' in session)) {
    return unauthorized('Authentication required');
  }
  const userSession = session as { user?: { email?: string } };
  if (!userSession.user?.email) {
    return unauthorized('User email not found in session');
  }
  return null;
}
