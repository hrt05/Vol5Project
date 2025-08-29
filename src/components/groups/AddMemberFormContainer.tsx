'use client';

import React, { useState } from 'react';
import { AddMemberForm } from './index';
import InviteResultModal from '../InviteResultModal';

interface AddMemberFormContainerProps {
  isOpen: boolean;
  onClose: () => void;
  groupId: string;
}

const AddMemberFormContainer: React.FC<AddMemberFormContainerProps> = ({ 
  isOpen, 
  onClose, 
  groupId 
}) => {
  const [loading, setLoading] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteResults, setInviteResults] = useState<Array<{email: string; token: string; status: string}>>([]);
  const [currentGroupName, setCurrentGroupName] = useState('');

  const handleAddMember = async (data: {
    memberEmails: string[];
    role: string;
  }) => {
    setLoading(true);

    try {
      const memberEmails = data.memberEmails.filter(email => email.trim() !== '');
      
      const response = await fetch(`/api/groups/${groupId}/members`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          memberEmails,
          role: data.role
        }),
      });

      if (response.ok) {
        const responseData = await response.json();
        console.log('メンバー追加APIレスポンス:', responseData);
        const successResults = responseData.results.filter((r: {status: string}) => r.status === 'invited');
        const successCount = successResults.length;
        console.log('招待成功結果:', successResults);
        
        // 招待URLを表示
        if (successCount > 0) {
          // グループ名を取得（APIから取得するか、現在のグループIDから推測）
          const response2 = await fetch(`/api/groups/${groupId}`);
          if (response2.ok) {
            const groupData = await response2.json();
            setCurrentGroupName(groupData.group?.name || 'グループ');
          } else {
            setCurrentGroupName('グループ');
          }
          
          setInviteResults(successResults);
          setShowInviteModal(true);
        } else {
          alert('招待可能な新規メンバーがいませんでした');
        }
        
        onClose();
      } else {
        const errorData = await response.json();
        alert(errorData.error || 'メンバーの追加に失敗しました');
      }
    } catch {
      alert('メンバーの追加中にエラーが発生しました');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <AddMemberForm
        isOpen={isOpen}
        onClose={onClose}
        onSubmit={handleAddMember}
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

export default AddMemberFormContainer;