'use client';

import React, { useState } from 'react';
import { Copy, Check, Mail } from 'lucide-react';

interface InviteResult {
  email: string;
  token: string;
  status: string;
}

interface InviteResultCardProps {
  invite: InviteResult;
}

const InviteResultCard: React.FC<InviteResultCardProps> = ({ invite }) => {
  const [copied, setCopied] = useState(false);

  const copyToClipboard = async () => {
    const inviteUrl = `${window.location.origin}/invite/${invite.token}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      textArea.value = inviteUrl;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
    }
  };

  return (
    <div className="border border-gray-200 rounded-lg p-4">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Mail className="w-4 h-4 text-gray-400" />
          <span className="font-medium">{invite.email}</span>
        </div>
        <button
          onClick={copyToClipboard}
          className={`flex items-center gap-1 px-2 py-1 text-sm rounded transition-colors ${
            copied
              ? 'bg-green-100 text-green-700'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          {copied ? (
            <>
              <Check className="w-3 h-3" />
              コピー済み
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              コピー
            </>
          )}
        </button>
      </div>
      <div className="text-xs text-gray-500 font-mono bg-gray-50 p-2 rounded break-all">
        {window.location.origin}/invite/{invite.token}
      </div>
    </div>
  );
};

export default InviteResultCard;