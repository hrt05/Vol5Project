import { decrypt, encrypt, isEncryptionConfigured } from './encryption';
import type { User } from '@prisma/client';

/**
 * CalDAV認証情報ヘルパー
 * 暗号化されたパスワードを復号化して取得
 */

/**
 * ユーザーのCalDAVパスワードを取得（復号化）
 * @param user Prisma Userオブジェクト
 * @returns 復号化されたパスワード、または null
 */
export function getCalDavPassword(user: User): string | null {
  try {
    // 暗号化が設定されていない場合は処理をスキップ
    if (!isEncryptionConfigured()) {
      console.warn('Encryption is not configured. Using unencrypted password (deprecated).');
      return user.appleCalDavPassword || null;
    }

    // 暗号化されたパスワードが存在する場合は復号化
    if (user.appleCalDavPasswordEncrypted) {
      return decrypt(user.appleCalDavPasswordEncrypted);
    }

    // 暗号化されたパスワードがない場合、旧フィールドを確認（後方互換性）
    if (user.appleCalDavPassword) {
      console.warn('Using unencrypted password (deprecated). Please migrate to encrypted password.');
      return user.appleCalDavPassword;
    }

    return null;
  } catch (error) {
    console.error('Failed to get CalDAV password:', error);
    return null;
  }
}

/**
 * CalDAVパスワードを暗号化して保存用の形式に変換
 * @param password 平文のパスワード
 * @returns 暗号化されたパスワード
 */
export function encryptCalDavPassword(password: string): string {
  if (!isEncryptionConfigured()) {
    throw new Error('Encryption is not configured. Please set ENCRYPTION_KEY environment variable.');
  }

  return encrypt(password);
}

/**
 * CalDAV認証情報を安全に検証
 * @param user Prisma Userオブジェクト
 * @returns { email: string | null, password: string | null }
 */
export function getCalDavCredentials(user: User): { email: string | null; password: string | null } {
  const email = user.appleCalDavEmail || user.email || null;
  const password = getCalDavPassword(user);

  return { email, password };
}
