import crypto from 'crypto';

/**
 * 暗号化ユーティリティ
 * AES-256-GCMを使用した安全な暗号化・復号化
 */

// 環境変数から暗号鍵を取得（32バイト = 256ビット）
const getEncryptionKey = (): Buffer => {
  const key = process.env.ENCRYPTION_KEY;

  if (!key) {
    throw new Error('ENCRYPTION_KEY environment variable is not set');
  }

  // 暗号鍵は64文字の16進数文字列（32バイト）である必要がある
  if (key.length !== 64) {
    throw new Error('ENCRYPTION_KEY must be 64 hexadecimal characters (32 bytes)');
  }

  return Buffer.from(key, 'hex');
};

/**
 * データを暗号化する
 * @param text 暗号化する平文
 * @returns 暗号化されたデータ（Base64エンコード）
 */
export function encrypt(text: string): string {
  try {
    const key = getEncryptionKey();

    // 12バイトのランダムIV（初期化ベクトル）を生成
    const iv = crypto.randomBytes(12);

    // AES-256-GCMでCipherを作成
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

    // 暗号化
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    // 認証タグを取得（GCMの改ざん検出用）
    const authTag = cipher.getAuthTag();

    // IV + 認証タグ + 暗号文を結合してBase64エンコード
    const result = Buffer.concat([
      iv,
      authTag,
      Buffer.from(encrypted, 'hex')
    ]).toString('base64');

    return result;
  } catch (error) {
    console.error('Encryption error:', error);
    throw new Error('Failed to encrypt data');
  }
}

/**
 * データを復号化する
 * @param encryptedData 暗号化されたデータ（Base64エンコード）
 * @returns 復号化された平文
 */
export function decrypt(encryptedData: string): string {
  try {
    const key = getEncryptionKey();

    // Base64デコード
    const buffer = Buffer.from(encryptedData, 'base64');

    // IV（12バイト）、認証タグ（16バイト）、暗号文を分離
    const iv = buffer.subarray(0, 12);
    const authTag = buffer.subarray(12, 28);
    const encrypted = buffer.subarray(28);

    // AES-256-GCMでDecipherを作成
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);

    // 復号化
    let decrypted = decipher.update(encrypted.toString('hex'), 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  } catch (error) {
    console.error('Decryption error:', error);
    throw new Error('Failed to decrypt data');
  }
}

/**
 * 新しい暗号鍵を生成する（初回セットアップ用）
 * @returns 64文字の16進数文字列（32バイト）
 */
export function generateEncryptionKey(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * 暗号化が設定されているかチェック
 * @returns 暗号鍵が設定されている場合true
 */
export function isEncryptionConfigured(): boolean {
  try {
    getEncryptionKey();
    return true;
  } catch {
    return false;
  }
}
