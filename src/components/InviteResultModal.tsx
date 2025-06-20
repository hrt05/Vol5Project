'use client';

import React, { useState } from 'react';
import { Copy, Check, X, Mail } from 'lucide-react';

interface InviteResult {
  email: string;
  token: string;
  status: string;
}

interface InviteResultModalProps {
  isOpen: boolean;
  onClose: () => void;
  inviteResults: InviteResult[];
  groupName: string;
}

const InviteResultModal: React.FC<InviteResultModalProps> = ({ 
  isOpen, 
  onClose, 
  inviteResults, 
  groupName 
}) => {
  const [copiedTokens, setCopiedTokens] = useState<Set<string>>(new Set());

  if (!isOpen) return null;

  const successInvites = inviteResults.filter(inv => inv.status === 'invited');

  const copyToClipboard = async (token: string) => {
    const inviteUrl = `${window.location.origin}/invite/${token}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedTokens(prev => new Set([...prev, token]));
      setTimeout(() => {
        setCopiedTokens(prev => {
          const newSet = new Set(prev);
          newSet.delete(token);
          return newSet;
        });
      }, 2000);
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

  const copyAllUrls = async () => {
    const allUrls = successInvites.map(inv => 
      `${inv.email}: ${window.location.origin}/invite/${inv.token}`
    ).join('\n');
    
    try {
      await navigator.clipboard.writeText(allUrls);
      alert('全ての招待URLをコピーしました');
    } catch {
      console.error('コピーに失敗しました');
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">招待完了</h3>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mb-4">
          <p className="text-gray-600">
            グループ「{groupName}」に {successInvites.length}名を招待しました
          </p>
        </div>

        {successInvites.length > 0 && (
          <>
            <div className="flex justify-between items-center mb-4">
              <h4 className="font-medium">招待URL</h4>
              <button
                onClick={copyAllUrls}
                className="text-sm px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
              >
                全てコピー
              </button>
            </div>

            <div className="space-y-3">
              {successInvites.map((invite) => (
                <div key={invite.token} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-gray-400" />
                      <span className="font-medium">{invite.email}</span>
                    </div>
                    <button
                      onClick={() => copyToClipboard(invite.token)}
                      className={`flex items-center gap-1 px-2 py-1 text-sm rounded transition-colors ${
                        copiedTokens.has(invite.token)
                          ? 'bg-green-100 text-green-700'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {copiedTokens.has(invite.token) ? (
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
              ))}
            </div>

            <div className="mt-4 text-xs text-gray-500">
              <p>💡 招待URLをメールやチャットで共有して、メンバーを招待しましょう</p>
              <p>⏰ 招待の有効期限は7日間です</p>
            </div>
          </>
        )}

        <div className="flex justify-end mt-6">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 transition-colors"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
};

export default InviteResultModal;