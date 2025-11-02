import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { google } from 'googleapis';
import { IMAPService } from '@/services/imapService';
import { CalDAVService } from '@/services/caldav';

/**
 * 統合同期APIエンドポイント
 * Gmail/Google Calendar または iCloud IMAP/CalDAV のデータを一括でDBにキャッシュ
 */
export async function POST(request: NextRequest) {
  const startTime = Date.now();

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // ユーザー取得
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: {
        syncMetadata: true,
        accounts: true
      }
    });

    if (!user) {
      // ★ 404ではなく200で空データを返す（修正）
      return NextResponse.json({
        success: false,
        emailsSynced: 0,
        eventsSynced: 0,
        tasksExtracted: 0,
        syncDuration: Date.now() - startTime,
        message: 'User not found. Please try logging in again.',
        needsAuth: true
      }, { status: 200 });
    }

    // リクエストボディをパース
    const body = await request.json();
    const {
      syncEmail = true,
      syncCalendar = true,
      runAIAnalysis = false,
      emailCount = 50,
      analysisCount = 10
    } = body;

    let emailsSynced = 0;
    let eventsSynced = 0;
    const tasksExtracted = 0;
    const syncErrors: string[] = [];

    // ★ プロバイダー判定（新規追加）
    const provider = (session as any).provider || 'google';
    const isAppleCalDAV = provider === 'apple-caldav';

    console.log('=== Unified Sync API ===', {
      provider,
      isAppleCalDAV,
      syncEmail,
      syncCalendar
    });

    // ★ Google OAuth2 クライアント設定（Google用）
    let account = null;
    let oauth2Client = null;

    if (!isAppleCalDAV) {
      account = await prisma.account.findFirst({
        where: {
          userId: user.id,
          provider: 'google'
        }
      });

      if (!account?.access_token) {
        return NextResponse.json({
          error: 'No Google account linked',
          needsAuth: true
        }, { status: 200 });
      }

      oauth2Client = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        process.env.NEXTAUTH_URL + '/api/auth/callback/google'
      );

      oauth2Client.setCredentials({
        access_token: account.access_token,
        refresh_token: account.refresh_token,
      });
    }

    // === メール同期 ===
    if (syncEmail) {
      try {
        // ★ プロバイダー別の処理（新規追加）
        if (isAppleCalDAV) {
          // Apple CalDAV: iCloud IMAP処理
          const appleEmail = (session as any).appleCalDavEmail || user.appleCalDavEmail || user.email;
          const applePassword = (session as any).appleCalDavPassword || user.appleCalDavPassword;

          if (!appleEmail || !applePassword) {
            syncErrors.push('Apple CalDAV credentials not found');
          } else {
            const imapService = new IMAPService(appleEmail, applePassword);
            const connected = await imapService.connect();

            if (connected) {
              const emails = await imapService.fetchEmails(emailCount);

              for (const email of emails) {
                try {
                  await prisma.userEmail.upsert({
                    where: {
                      userId_icloudMessageId: {
                        userId: user.id,
                        icloudMessageId: email.id
                      }
                    },
                    update: {
                      subject: email.subject || '(No Subject)',
                      fromEmail: email.fromEmail || email.from || 'unknown@unknown.com',
                      fromName: email.from || null,
                      snippet: email.snippet || email.body?.substring(0, 200) || '',
                      body: email.body || null,
                      receivedAt: new Date(email.date || email.internalDate),
                      priority: 'low',
                      lastSyncedAt: new Date(),
                      syncVersion: { increment: 1 }
                    },
                    create: {
                      userId: user.id,
                      provider: 'apple-caldav',
                      icloudMessageId: email.id,
                      subject: email.subject || '(No Subject)',
                      fromEmail: email.fromEmail || email.from || 'unknown@unknown.com',
                      fromName: email.from || null,
                      snippet: email.snippet || email.body?.substring(0, 200) || '',
                      body: email.body || null,
                      receivedAt: new Date(email.date || email.internalDate),
                      priority: 'low',
                      isSynced: true
                    }
                  });
                  emailsSynced++;
                } catch (emailError) {
                  syncErrors.push(`Email ${email.id}: ${emailError instanceof Error ? emailError.message : 'Unknown error'}`);
                }
              }

              await imapService.disconnect();
            } else {
              syncErrors.push('Failed to connect to iCloud IMAP');
            }
          }
        } else {
          // Google: Gmail API処理（既存コード）
          const gmail = google.gmail({ version: 'v1', auth: oauth2Client });

        // 差分同期用クエリ（最終同期時刻以降のメールを取得）
        let query = 'in:inbox';
        if (user.syncMetadata?.lastEmailSync) {
          const lastSyncDate = Math.floor(user.syncMetadata.lastEmailSync.getTime() / 1000);
          query += ` after:${lastSyncDate}`;
        }

        const response = await gmail.users.messages.list({
          userId: 'me',
          maxResults: emailCount,
          q: query
        });

        if (response.data.messages) {
          for (const message of response.data.messages) {
            try {
              const messageDetail = await gmail.users.messages.get({
                userId: 'me',
                id: message.id!,
                format: 'metadata',
                metadataHeaders: ['From', 'Subject', 'Date']
              });

              const headers = messageDetail.data.payload?.headers || [];
              const fromHeader = headers.find(h => h.name === 'From')?.value || '';
              const subjectHeader = headers.find(h => h.name === 'Subject')?.value || 'No Subject';
              const dateHeader = headers.find(h => h.name === 'Date')?.value || '';

              // 差出人の名前とメールアドレスを分離
              const fromMatch = fromHeader.match(/^(.*?)\s*<(.+)>$/) || fromHeader.match(/^(.+)$/);
              const fromName = fromMatch?.[1]?.replace(/"/g, '').trim() || 'Unknown';
              const fromEmail = fromMatch?.[2] || fromMatch?.[1] || '';

              const snippet = messageDetail.data.snippet || '';

              // 優先度を判定
              let priority: 'high' | 'medium' | 'low' = 'low';
              const urgentKeywords = ['urgent', '緊急', '急ぎ', '至急', 'asap', '重要'];
              const mediumKeywords = ['important', '重要', '確認', 'review', 'meeting'];

              const content = (subjectHeader + ' ' + snippet).toLowerCase();
              if (urgentKeywords.some(keyword => content.includes(keyword))) {
                priority = 'high';
              } else if (mediumKeywords.some(keyword => content.includes(keyword))) {
                priority = 'medium';
              }

              // UserEmailにupsert
              await prisma.userEmail.upsert({
                where: {
                  userId_gmailMessageId: {
                    userId: user.id,
                    gmailMessageId: message.id!
                  }
                },
                update: {
                  subject: subjectHeader,
                  fromEmail,
                  fromName,
                  snippet,
                  receivedAt: dateHeader ? new Date(dateHeader) : new Date(),
                  priority,
                  lastSyncedAt: new Date()
                },
                create: {
                  userId: user.id,
                  gmailMessageId: message.id!,
                  subject: subjectHeader,
                  fromEmail,
                  fromName,
                  snippet,
                  receivedAt: dateHeader ? new Date(dateHeader) : new Date(),
                  priority,
                  isSynced: true
                }
              });

              emailsSynced++;
            } catch (messageError) {
              console.error(`Error syncing message ${message.id}:`, messageError);
              syncErrors.push(`Email ${message.id}: ${messageError instanceof Error ? messageError.message : 'Unknown error'}`);
            }
          }
        }
        } // ★ Google処理の終了括弧（新規追加）

        // 同期メタデータ更新
        await prisma.syncMetadata.upsert({
          where: { userId: user.id },
          update: {
            lastEmailSync: new Date(),
            totalEmails: emailsSynced
          },
          create: {
            userId: user.id,
            lastEmailSync: new Date(),
            totalEmails: emailsSynced
          }
        });

      } catch (emailError) {
        console.error('Email sync error:', emailError);
        syncErrors.push(`Email sync: ${emailError instanceof Error ? emailError.message : 'Unknown error'}`);
      }
    }

    // === カレンダー同期 ===
    if (syncCalendar) {
      try {
        // 日付範囲設定（共通）
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

        // ★ プロバイダー別の処理（新規追加）
        if (isAppleCalDAV) {
          // Apple CalDAV: CalDAV処理
          const appleEmail = (session as any).appleCalDavEmail || user.appleCalDavEmail || user.email;
          const applePassword = (session as any).appleCalDavPassword || user.appleCalDavPassword;

          if (!appleEmail || !applePassword) {
            syncErrors.push('Apple CalDAV credentials not found');
          } else {
            const caldavService = new CalDAVService(appleEmail, applePassword);
            const connected = await caldavService.connect();

            if (connected) {
              const events = await caldavService.getEvents(undefined, today, endOfMonth);

              for (const event of events) {
                try {
                  // 既存イベントを検索
                  const existingEvent = await prisma.userEvent.findFirst({
                    where: {
                      userId: user.id,
                      caldavEventId: event.id
                    } as any
                  });

                  const eventData = {
                    title: event.title || '(No Title)',
                    description: event.description || null,
                    startTime: new Date(event.startTime),
                    endTime: new Date(event.endTime),
                    location: event.location || null,
                    isAllDay: event.isAllDay || false,
                    lastSyncedAt: new Date()
                  };

                  if (existingEvent) {
                    await prisma.userEvent.update({
                      where: { id: existingEvent.id },
                      data: {
                        ...eventData,
                        syncVersion: existingEvent.syncVersion + 1
                      }
                    });
                  } else {
                    await prisma.userEvent.create({
                      data: {
                        ...eventData,
                        userId: user.id,
                        caldavEventId: event.id,
                        provider: 'apple-caldav',
                        isSynced: true
                      } as any
                    });
                  }
                  eventsSynced++;
                } catch (eventError) {
                  syncErrors.push(`Event ${event.id}: ${eventError instanceof Error ? eventError.message : 'Unknown error'}`);
                }
              }
            } else {
              syncErrors.push('Failed to connect to iCloud CalDAV');
            }
          }
        } else {
          // Google: Google Calendar API処理（既存コード）
          const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

        const response = await calendar.events.list({
          calendarId: 'primary',
          timeMin: user.syncMetadata?.lastCalendarSync ? user.syncMetadata.lastCalendarSync.toISOString() : today.toISOString(),
          timeMax: endOfMonth.toISOString(),
          singleEvents: true,
          orderBy: 'startTime',
          maxResults: 50
        });

        if (response.data.items) {
          for (const event of response.data.items) {
            try {
              await prisma.userEvent.upsert({
                where: {
                  userId_googleEventId: {
                    userId: user.id,
                    googleEventId: event.id!
                  }
                },
                update: {
                  title: event.summary || 'No Title',
                  description: event.description || null,
                  startTime: event.start?.dateTime || event.start?.date || new Date().toISOString(),
                  endTime: event.end?.dateTime || event.end?.date || new Date().toISOString(),
                  location: event.location || null,
                  isAllDay: !event.start?.dateTime,
                  color: event.colorId || null,
                  lastSyncedAt: new Date()
                },
                create: {
                  userId: user.id,
                  googleEventId: event.id!,
                  title: event.summary || 'No Title',
                  description: event.description || null,
                  startTime: event.start?.dateTime || event.start?.date || new Date().toISOString(),
                  endTime: event.end?.dateTime || event.end?.date || new Date().toISOString(),
                  location: event.location || null,
                  isAllDay: !event.start?.dateTime,
                  color: event.colorId || null,
                  isSynced: true
                }
              });

              eventsSynced++;
            } catch (eventError) {
              console.error(`Error syncing event ${event.id}:`, eventError);
              syncErrors.push(`Event ${event.id}: ${eventError instanceof Error ? eventError.message : 'Unknown error'}`);
            }
          }
        }
        } // ★ Google処理の終了括弧（新規追加）

        // 同期メタデータ更新
        await prisma.syncMetadata.upsert({
          where: { userId: user.id },
          update: {
            lastCalendarSync: new Date(),
            totalEvents: eventsSynced
          },
          create: {
            userId: user.id,
            lastCalendarSync: new Date(),
            totalEvents: eventsSynced
          }
        });

      } catch (calendarError) {
        console.error('Calendar sync error:', calendarError);
        syncErrors.push(`Calendar sync: ${calendarError instanceof Error ? calendarError.message : 'Unknown error'}`);
      }
    }

    // 同期ログ記録
    const duration = Date.now() - startTime;
    const syncStatus = syncErrors.length === 0 ? 'success' : (emailsSynced > 0 || eventsSynced > 0) ? 'partial' : 'failed';

    await prisma.syncLog.create({
      data: {
        userId: user.id,
        syncType: syncEmail && syncCalendar ? 'full' : syncEmail ? 'email' : 'calendar',
        status: syncStatus,
        itemsSynced: emailsSynced + eventsSynced,
        itemsFailed: syncErrors.length,
        duration,
        errorMessage: syncErrors.length > 0 ? syncErrors.join('; ') : null
      }
    });

    return NextResponse.json({
      success: syncStatus !== 'failed',
      emailsSynced,
      eventsSynced,
      tasksExtracted,
      syncDuration: duration,
      lastSyncTime: new Date().toISOString(),
      errors: syncErrors.length > 0 ? syncErrors : undefined
    });

  } catch (error) {
    console.error('Unified sync error:', error);

    // エラーログ記録
    const duration = Date.now() - startTime;
    try {
      const session = await getServerSession(authOptions);
      if (session?.user?.email) {
        const user = await prisma.user.findUnique({
          where: { email: session.user.email }
        });

        if (user) {
          await prisma.syncLog.create({
            data: {
              userId: user.id,
              syncType: 'full',
              status: 'failed',
              itemsSynced: 0,
              itemsFailed: 1,
              duration,
              errorMessage: error instanceof Error ? error.message : 'Unknown error'
            }
          });
        }
      }
    } catch (logError) {
      console.error('Error logging sync failure:', logError);
    }

    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
