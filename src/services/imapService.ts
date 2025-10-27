// src/services/imapService.ts
import imaps from 'imap-simple';
import { simpleParser } from 'mailparser';

export interface IMAPEmail {
  id: string;
  messageId: string;
  threadId: string;
  from: string;
  fromEmail: string;
  to: string[];
  subject: string;
  snippet: string;
  body: string;
  date: string;
  internalDate: string;
  isRead: boolean;
  labelIds: string[];
}

export class IMAPService {
  private email: string;
  private password: string;
  private connection: any = null;

  constructor(email: string, password: string) {
    this.email = email;
    this.password = password;
  }

  async connect(): Promise<boolean> {
    try {
      console.log('=== IMAP接続開始 ===');
      console.log('接続パラメータ:', {
        email: this.email,
        host: 'imap.mail.me.com',
        port: 993
      });

      const config = {
        imap: {
          user: this.email,
          password: this.password,
          host: 'imap.mail.me.com',
          port: 993,
          tls: true,
          authTimeout: 10000,
          tlsOptions: {
            rejectUnauthorized: false
          }
        }
      };

      this.connection = await imaps.connect(config);
      console.log('=== IMAP接続成功 ===');
      return true;
    } catch (error) {
      console.error('=== IMAP接続エラー ===', {
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        email: this.email
      });
      return false;
    }
  }

  async fetchEmails(maxResults: number = 10): Promise<IMAPEmail[]> {
    if (!this.connection) {
      throw new Error('IMAP接続が確立されていません');
    }

    try {
      console.log('=== メール取得開始 ===', { maxResults });

      // INBOXを開く
      await this.connection.openBox('INBOX');

      // 最新のメールを取得
      const searchCriteria = ['ALL'];
      const fetchOptions = {
        bodies: ['HEADER', 'TEXT', ''],
        markSeen: false,
        struct: true
      };

      const messages = await this.connection.search(searchCriteria, fetchOptions);
      console.log('取得したメッセージ数:', messages.length);

      // 最新のmaxResults件を取得
      const recentMessages = messages.slice(-maxResults).reverse();
      const emails: IMAPEmail[] = [];

      for (const item of recentMessages) {
        try {
          // メッセージ全体を取得
          const all = item.parts.find((part: any) => part.which === '');
          if (!all || !all.body) {
            console.warn('メッセージ本文が見つかりません:', item.attributes.uid);
            continue;
          }

          // mailparserでパース
          const parsed = await simpleParser(all.body);

          // Fromアドレスを解析
          const fromAddress = parsed.from?.value?.[0];
          const fromEmail = fromAddress?.address || '';
          const fromName = fromAddress?.name || fromEmail;

          // Toアドレスを解析
          const toAddresses = parsed.to?.value?.map((addr: any) => addr.address) || [];

          // 本文を取得（HTML優先、なければテキスト）
          let body = '';
          if (parsed.html) {
            body = parsed.html.toString();
          } else if (parsed.text) {
            body = parsed.text.toString();
          }

          // スニペットを作成（最初の150文字）
          const snippet = parsed.text
            ? parsed.text.toString().substring(0, 150).replace(/\n/g, ' ')
            : '';

          // フラグから既読状態を判定
          const flags = item.attributes.flags || [];
          const isRead = flags.includes('\\Seen');

          const email: IMAPEmail = {
            id: `icloud-${item.attributes.uid}`,
            messageId: parsed.messageId || `icloud-${item.attributes.uid}`,
            threadId: `icloud-thread-${item.attributes.uid}`,
            from: fromName,
            fromEmail: fromEmail,
            to: toAddresses,
            subject: parsed.subject || '(件名なし)',
            snippet: snippet,
            body: body,
            date: parsed.date ? parsed.date.toISOString() : new Date().toISOString(),
            internalDate: parsed.date ? parsed.date.toISOString() : new Date().toISOString(),
            isRead: isRead,
            labelIds: isRead ? ['INBOX'] : ['INBOX', 'UNREAD']
          };

          emails.push(email);
        } catch (parseError) {
          console.error('メッセージパースエラー:', parseError);
          continue;
        }
      }

      console.log('=== メール取得完了 ===', { count: emails.length });
      return emails;
    } catch (error) {
      console.error('=== メール取得エラー ===', {
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    if (this.connection) {
      try {
        await this.connection.end();
        console.log('IMAP接続を切断しました');
      } catch (error) {
        console.error('IMAP切断エラー:', error);
      }
    }
  }
}
