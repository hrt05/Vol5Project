'use client';

import React, { useState, useEffect } from 'react';
import { InviteAcceptPage } from '@/components/invite';

export default function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const [token, setToken] = useState<string>('');

  useEffect(() => {
    const getToken = async () => {
      const resolvedParams = await params;
      setToken(resolvedParams.token);
    };
    getToken();
  }, [params]);

  if (!token) {
    return (
      <div style={{
        minHeight: '100vh',
        backgroundColor: 'var(--mono-surface)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <div style={{ color: 'var(--mono-text-secondary)' }}>読み込み中...</div>
      </div>
    );
  }

  return <InviteAcceptPage token={token} />;
}