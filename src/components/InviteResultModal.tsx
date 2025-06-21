'use client';

import React from 'react';
import { X } from 'lucide-react';
import { InviteResultList } from './invite';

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
  if (!isOpen) return null;

  const successInvites = inviteResults.filter(inv => inv.status === 'invited');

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

        <InviteResultList
          inviteResults={inviteResults}
          onCopyAll={copyAllUrls}
        />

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