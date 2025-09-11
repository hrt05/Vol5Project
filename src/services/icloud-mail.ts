import Imap from 'node-imap';
import { simpleParser } from 'mailparser';

export interface ICloudEmail {
  id: string;
  subject: string;
  from: string;
  date: Date;
  snippet: string;
  bodyText: string;
  bodyHtml: string;
  source: 'icloud';
}

export class ICloudMailService {
  private email: string;
  private password: string;

  constructor(email: string, password: string) {
    this.email = email;
    this.password = password;
  }

  async connect(): Promise<Imap> {
    const imap = new Imap({
      user: this.email,
      password: this.password,
      host: 'imap.mail.me.com',
      port: 993,
      tls: true,
      tlsOptions: {
        rejectUnauthorized: false
      }
    });

    return new Promise((resolve, reject) => {
      imap.once('ready', () => {
        console.log('✅ iCloud IMAP接続成功');
        resolve(imap);
      });

      imap.once('error', (err: Error) => {
        console.error('❌ iCloud IMAP接続エラー:', err);
        reject(err);
      });

      imap.connect();
    });
  }

  async getRecentEmails(maxCount: number = 20): Promise<ICloudEmail[]> {
    const imap = await this.connect();
    
    try {
      await this.openInbox(imap);
      
      console.log(`📧 最新 ${maxCount} 件のメールを取得中...`);
      
      // 最新のメールを取得
      const messages = await this.fetchMessages(imap, maxCount);
      
      console.log(`✅ ${messages.length} 件のメールを取得完了`);
      return messages;
      
    } finally {
      imap.end();
    }
  }

  private openInbox(imap: Imap): Promise<void> {
    return new Promise((resolve, reject) => {
      imap.openBox('INBOX', true, (err, box) => {
        if (err) {
          console.error('INBOX開くエラー:', err);
          reject(err);
        } else {
          console.log(`📬 INBOX開く成功: ${box?.messages.total} 件のメッセージ`);
          resolve();
        }
      });
    });
  }

  private fetchMessages(imap: Imap, maxCount: number): Promise<ICloudEmail[]> {
    return new Promise((resolve, reject) => {
      const emails: ICloudEmail[] = [];
      
      // メールボックスにメールがない場合は空配列を返す
      if (!imap._box || imap._box.messages.total === 0) {
        console.log('📧 メールボックスが空です');
        resolve([]);
        return;
      }
      
      const totalMessages = imap._box.messages.total;
      const fetchCount = Math.min(maxCount, totalMessages);
      
      // 最新のメールから取得
      const fetchRange = totalMessages > fetchCount ? 
        `${totalMessages - fetchCount + 1}:${totalMessages}` : 
        `1:${totalMessages}`;
        
      console.log(`📧 メール取得範囲: ${fetchRange} (全${totalMessages}件中)`);
      
      const fetch = imap.seq.fetch(fetchRange, {
        bodies: '',
        struct: true
      });

      fetch.on('message', (msg, seqno) => {
        console.log(`📨 メッセージ ${seqno} 処理中...`);
        
        let buffer = '';
        
        msg.on('body', (stream) => {
          stream.on('data', (chunk) => {
            buffer += chunk.toString('utf8');
          });
        });

        msg.once('end', async () => {
          try {
            const parsed = await simpleParser(buffer);
            
            const email: ICloudEmail = {
              id: `icloud-${seqno}-${Date.now()}`,
              subject: parsed.subject || '(件名なし)',
              from: this.parseFromAddress(parsed.from),
              date: parsed.date || new Date(),
              snippet: this.createSnippet(parsed.text || parsed.html || ''),
              bodyText: parsed.text || '',
              bodyHtml: parsed.html || '',
              source: 'icloud'
            };

            emails.push(email);
            console.log(`✅ メール解析完了: ${email.subject}`);
            
          } catch (error) {
            console.error(`❌ メール解析エラー (seqno: ${seqno}):`, error);
          }
        });
      });

      fetch.once('error', (err) => {
        console.error('メッセージ取得エラー:', err);
        reject(err);
      });

      fetch.once('end', () => {
        console.log(`📧 全 ${emails.length} 件のメール処理完了`);
        // 日付順でソート（新しい順）
        emails.sort((a, b) => b.date.getTime() - a.date.getTime());
        resolve(emails);
      });
    });
  }

  private parseFromAddress(from: any): string {
    if (typeof from === 'string') {
      return from;
    }
    
    if (from && typeof from === 'object') {
      if (Array.isArray(from.value) && from.value.length > 0) {
        const firstFrom = from.value[0];
        if (firstFrom.name && firstFrom.address) {
          return `${firstFrom.name} <${firstFrom.address}>`;
        }
        return firstFrom.address || firstFrom.name || '不明';
      }
      
      if (from.text) {
        return from.text;
      }
    }
    
    return '不明な送信者';
  }

  private createSnippet(content: string): string {
    // HTMLタグを除去
    const textContent = content.replace(/<[^>]*>/g, '');
    
    // 改行や余分な空白を正規化
    const normalized = textContent
      .replace(/\s+/g, ' ')
      .trim();
    
    // 最初の150文字を抜粋
    if (normalized.length <= 150) {
      return normalized;
    }
    
    return normalized.substring(0, 150) + '...';
  }

  async testConnection(): Promise<{ success: boolean; message: string; details?: any }> {
    try {
      console.log('🔧 iCloud IMAP接続テスト開始...');
      const imap = await this.connect();
      
      await this.openInbox(imap);
      
      imap.end();
      
      return {
        success: true,
        message: 'iCloud IMAP接続テスト成功',
        details: {
          server: 'imap.mail.me.com',
          port: 993,
          email: this.email
        }
      };
      
    } catch (error) {
      console.error('❌ iCloud IMAP接続テストエラー:', error);
      
      return {
        success: false,
        message: 'iCloud IMAP接続テスト失敗',
        details: {
          error: error instanceof Error ? error.message : String(error),
          server: 'imap.mail.me.com',
          port: 993,
          email: this.email
        }
      };
    }
  }
}