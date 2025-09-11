import { NextRequest, NextResponse } from 'next/server';
import { ICloudMailService } from '@/services/icloud-mail';

export async function POST(request: NextRequest) {
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json({
        success: false,
        message: 'メールアドレスとパスワードが必要です'
      }, { status: 400 });
    }

    console.log('=== iCloud IMAP接続テスト開始 ===');
    console.log('Email:', email);

    const icloudService = new ICloudMailService(email, password);
    const result = await icloudService.testConnection();

    console.log('接続テスト結果:', result);

    if (result.success) {
      // 接続成功時は簡単なメール取得もテスト
      try {
        console.log('📧 メール取得テスト開始...');
        const emails = await icloudService.getRecentEmails(5);
        
        return NextResponse.json({
          ...result,
          emailsTest: {
            success: true,
            count: emails.length,
            samples: emails.slice(0, 3).map(email => ({
              subject: email.subject,
              from: email.from,
              date: email.date,
              source: email.source
            }))
          }
        });
      } catch (emailError) {
        console.error('メール取得テストエラー:', emailError);
        
        return NextResponse.json({
          ...result,
          emailsTest: {
            success: false,
            error: emailError instanceof Error ? emailError.message : String(emailError)
          }
        });
      }
    }

    return NextResponse.json(result);

  } catch (error) {
    console.error('iCloud IMAP テストAPI エラー:', error);
    
    return NextResponse.json({
      success: false,
      message: 'iCloud IMAP接続テストでエラーが発生しました',
      error: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}