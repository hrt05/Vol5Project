'use client';

import React from 'react';
import { useSession } from 'next-auth/react';

const DebugSession: React.FC = () => {
  const { data: session, status } = useSession();

  return (
    <div style={{ 
      position: 'fixed', 
      top: 10, 
      right: 10, 
      background: 'white', 
      border: '1px solid #ccc', 
      padding: 10, 
      borderRadius: 5,
      fontSize: 12,
      maxWidth: 300,
      maxHeight: 400,
      overflow: 'auto',
      zIndex: 9999
    }}>
      <h4>セッション情報</h4>
      <p><strong>Status:</strong> {status}</p>
      <p><strong>Access Token:</strong> {session?.accessToken ? 'あり' : 'なし'}</p>
      {session?.accessToken && (
        <p><strong>Token:</strong> {session.accessToken.substring(0, 20)}...</p>
      )}
      <details>
        <summary>詳細</summary>
        <pre style={{ fontSize: 10, overflow: 'auto' }}>
          {JSON.stringify({ session, status }, null, 2)}
        </pre>
      </details>
    </div>
  );
};

export default DebugSession;