import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function debugUser() {
  try {
    console.log('=== ユーザーデータベース状態確認 ===');
    
    // すべてのユーザーを取得
    const users = await prisma.user.findMany({
      include: {
        accounts: true
      }
    });
    
    console.log('ユーザー数:', users.length);
    
    users.forEach((user, index) => {
      console.log(`\n--- ユーザー ${index + 1} ---`);
      console.log('ID:', user.id);
      console.log('Email:', user.email);
      console.log('Name:', user.name);
      console.log('Apple CalDAV Email:', user.appleCalDavEmail);
      console.log('Apple CalDAV Password:', user.appleCalDavPassword ? '***MASKED***' : null);
      console.log('Accounts:', user.accounts.map(acc => ({
        id: acc.id,
        provider: acc.provider,
        type: acc.type
      })));
    });
    
    // 特定のユーザーを検索
    const targetUser = await prisma.user.findUnique({
      where: { email: 'koukiandroko4649@gmail.com' },
      include: { accounts: true }
    });
    
    if (targetUser) {
      console.log('\n=== ターゲットユーザー詳細 ===');
      console.log('User:', targetUser);
    } else {
      console.log('\n❌ ターゲットユーザーが見つかりません');
    }
    
  } catch (error) {
    console.error('エラー:', error);
  } finally {
    await prisma.$disconnect();
  }
}

debugUser();