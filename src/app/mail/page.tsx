// src/app/page.tsx
'use client';

import Gmail from '@/components/mail/Gmail';

export default function Home() {
  return (
    <main style={{ 
      minHeight: '100vh', 
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      padding: '2rem 0'
    }}>
      <Gmail />
    </main>
  );
}