'use client';

import React from 'react';
import InviteResultCard from './InviteResultCard';

interface InviteResult {
  email: string;
  token: string;
  status: string;
}

interface InviteResultListProps {
  inviteResults: InviteResult[];
  onCopyAll: () => void;
}

const InviteResultList: React.FC<InviteResultListProps> = ({
  inviteResults,
  onCopyAll
}) => {
  const successInvites = inviteResults.filter(inv => inv.status === 'invited');

  if (successInvites.length === 0) {
    return null;
  }

  return (
    <>
      <div className="flex justify-between items-center mb-4">
        <h4 className="font-medium">招待URL</h4>
        <button
          onClick={onCopyAll}
          className="text-sm px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
        >
          全てコピー
        </button>
      </div>

      <div className="space-y-3">
        {successInvites.map((invite) => (
          <InviteResultCard key={invite.token} invite={invite} />
        ))}
      </div>

      <div className="mt-4 text-xs text-gray-500">
        <p>💡 招待URLをメールやチャットで共有して、メンバーを招待しましょう</p>
        <p>⏰ 招待の有効期限は7日間です</p>
      </div>
    </>
  );
};

export default InviteResultList;