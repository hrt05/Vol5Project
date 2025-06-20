'use client';

import { useSession, signIn, signOut } from 'next-auth/react';
import { useEffect, useState } from 'react';

export default function DebugAuthPage() {
  const { data: session, status } = useSession();
  const [logs, setLogs] = useState<string[]>([]);

  useEffect(() => {
    // コンソールログをキャプチャ
    const originalLog = console.log;
    const originalError = console.error;
    
    console.log = (...args) => {
      const message = args.map(arg => 
        typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg)
      ).join(' ');
      setLogs(prev => [...prev, `[LOG] ${message}`]);
      originalLog(...args);
    };

    console.error = (...args) => {
      const message = args.map(arg => 
        typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg)
      ).join(' ');
      setLogs(prev => [...prev, `[ERROR] ${message}`]);
      originalError(...args);
    };

    return () => {
      console.log = originalLog;
      console.error = originalError;
    };
  }, []);

  const handleSignIn = () => {
    console.log("Starting Google sign in...");
    signIn('google', { callbackUrl: '/debug-auth' });
  };

  const handleSignOut = () => {
    console.log("Signing out...");
    signOut();
  };

  const clearLogs = () => {
    setLogs([]);
  };

  return (
    <div style={{ padding: 20, fontFamily: 'monospace', maxWidth: 1200 }}>
      <h1>NextAuth Debug Page</h1>
      
      <div style={{ marginBottom: 20 }}>
        <button onClick={handleSignIn} disabled={status === 'authenticated'}>
          Sign In with Google
        </button>
        <button onClick={handleSignOut} disabled={status !== 'authenticated'} style={{ marginLeft: 10 }}>
          Sign Out
        </button>
        <button onClick={clearLogs} style={{ marginLeft: 10 }}>
          Clear Logs
        </button>
      </div>

      <div style={{ display: 'flex', gap: 20 }}>
        <div style={{ flex: 1 }}>
          <h2>Session Info</h2>
          <div style={{ background: '#f5f5f5', padding: 10, borderRadius: 5 }}>
            <p><strong>Status:</strong> {status}</p>
            <p><strong>Has Session:</strong> {session ? 'Yes' : 'No'}</p>
            <p><strong>Has Access Token:</strong> {(session as any)?.accessToken ? 'Yes' : 'No'}</p>
            <p><strong>User Email:</strong> {session?.user?.email || 'N/A'}</p>
          </div>

          <h3>Full Session</h3>
          <pre style={{ background: '#f5f5f5', padding: 10, fontSize: 12, overflow: 'auto', maxHeight: 300 }}>
            {JSON.stringify(session, null, 2)}
          </pre>
        </div>

        <div style={{ flex: 1 }}>
          <h2>Console Logs</h2>
          <div style={{ 
            background: '#000', 
            color: '#0f0', 
            padding: 10, 
            height: 500, 
            overflow: 'auto', 
            fontSize: 12,
            fontFamily: 'monospace'
          }}>
            {logs.map((log, index) => (
              <div key={index} style={{ marginBottom: 5 }}>
                {log}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ marginTop: 20 }}>
        <h2>Environment Check</h2>
        <div style={{ background: '#f5f5f5', padding: 10, borderRadius: 5 }}>
          <p><strong>NEXTAUTH_URL:</strong> {process.env.NEXTAUTH_URL || 'Not set (client side)'}</p>
          <p><strong>Google Client ID:</strong> {process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ? 'Set' : 'Not set'}</p>
        </div>
      </div>

      <div style={{ marginTop: 20 }}>
        <h2>Manual Auth Test</h2>
        <p>Current URL: {typeof window !== 'undefined' ? window.location.href : 'Server side'}</p>
        <button onClick={() => {
          console.log("Manual auth test clicked");
          window.location.href = '/api/auth/signin';
        }}>
          Manual Auth Test
        </button>
      </div>
    </div>
  );
}