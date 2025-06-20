'use client';

import { useSession, getSession } from 'next-auth/react';
import { useEffect, useState } from 'react';

export default function TestTokensPage() {
  const { data: session, status } = useSession();
  const [serverSession, setServerSession] = useState<any>(null);

  useEffect(() => {
    getSession().then(setServerSession);
  }, []);

  const handleTestApiCall = async () => {
    try {
      const response = await fetch('/api/test-calendar', {
        method: 'GET',
      });
      const data = await response.json();
      console.log('API Test Result:', data);
      alert(JSON.stringify(data, null, 2));
    } catch (error) {
      console.error('API Test Error:', error);
      alert('API Test Failed: ' + error);
    }
  };

  return (
    <div style={{ padding: 20, fontFamily: 'monospace' }}>
      <h1>NextAuth Token Test</h1>
      
      <h2>Client Session (useSession)</h2>
      <pre style={{ background: '#f5f5f5', padding: 10, overflow: 'auto' }}>
        {JSON.stringify(session, null, 2)}
      </pre>

      <h2>Server Session (getSession)</h2>
      <pre style={{ background: '#f5f5f5', padding: 10, overflow: 'auto' }}>
        {JSON.stringify(serverSession, null, 2)}
      </pre>

      <h2>Status</h2>
      <p>Status: {status}</p>
      <p>Has Access Token: {session?.accessToken ? 'YES' : 'NO'}</p>
      <p>Has Error: {(session as any)?.error ? 'YES' : 'NO'}</p>
      {(session as any)?.error && <p>Error: {(session as any).error}</p>}

      <button onClick={handleTestApiCall} style={{ marginTop: 20, padding: 10 }}>
        Test Calendar API Call
      </button>
    </div>
  );
}