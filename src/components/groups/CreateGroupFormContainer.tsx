'use client';

import React, { useState } from 'react';
import { CreateGroupForm } from './index';
import InviteResultModal from '../InviteResultModal';

interface CreateGroupFormContainerProps {
  isOpen: boolean;
  onClose: () => void;
}

const CreateGroupFormContainer: React.FC<CreateGroupFormContainerProps> = ({ isOpen, onClose }) => {
  const [loading, setLoading] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteResults, setInviteResults] = useState<Array<{email: string; token: string; status: string}>>([]);
  const [currentGroupName, setCurrentGroupName] = useState('');

  const handleCreateGroup = async (data: {
    name: string;
    description: string;
    memberEmails: string[];
  }) => {
    setLoading(true);

    try {
      const memberEmails = data.memberEmails.filter(email => email.trim() !== '');
      
      const response = await fetch('/api/groups', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: data.name,
          description: data.description,
          memberEmails
        }),
      });

      if (response.ok) {
        const responseData = await response.json();
        
        // 招待結果を表示
        if (responseData.invites && responseData.invites.length > 0) {
          const successInvites = responseData.invites.filter((inv: {status: string}) => inv.status === 'invited');
          if (successInvites.length > 0) {
            setInviteResults(successInvites);
            setCurrentGroupName(responseData.group.name);
            setShowInviteModal(true);
          } else {
            alert('グループを作成しました');
          }
        } else {
          alert('グループを作成しました');
        }
        
        onClose();
      } else {
        const errorData = await response.json();
        alert(errorData.error || 'グループの作成に失敗しました');
      }
    } catch {
      alert('グループの作成中にエラーが発生しました');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <CreateGroupForm
        isOpen={isOpen}
        onClose={onClose}
        onSubmit={handleCreateGroup}
        loading={loading}
      />
      
      <InviteResultModal
        isOpen={showInviteModal}
        onClose={() => {
          setShowInviteModal(false);
          // ページをリロードしてグループリストを更新
          window.location.reload();
        }}
        inviteResults={inviteResults}
        groupName={currentGroupName}
      />
    </>
  );
};

export default CreateGroupFormContainer;