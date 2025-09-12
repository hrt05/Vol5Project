'use client';

import React from 'react';
import { X, CheckCircle, Link, Mail, Copy, Clock, Lightbulb } from 'lucide-react';
import styles from './InviteResultModal.module.css';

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

  const copyUrl = async (email: string, token: string) => {
    const url = `${window.location.origin}/invite/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      alert(`${email}の招待URLをコピーしました`);
    } catch {
      console.error('コピーに失敗しました');
    }
  };

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerContent}>
            <h3 className={styles.title}>招待完了</h3>
            <p className={styles.subtitle}>
              グループ「{groupName}」に {successInvites.length}名を招待しました
            </p>
          </div>
          <button
            onClick={onClose}
            className={styles.closeButton}
          >
            <X />
          </button>
        </div>

        {/* Content */}
        <div className={styles.content}>
          {/* Success Message */}
          <div className={styles.successMessage}>
            <CheckCircle className={styles.successIcon} />
            <p className={styles.successText}>
              グループ「{groupName}」に {successInvites.length}名を招待しました
            </p>
          </div>

          {/* Invite URLs Section */}
          <div className={styles.section}>
            <h4 className={styles.sectionTitle}>
              <Link className={styles.sectionIcon} />
              招待URL
            </h4>
            
            <button
              onClick={copyAllUrls}
              className={styles.copyAllButton}
            >
              <Copy className={styles.copyAllIcon} />
              全てコピー
            </button>

            {successInvites.map((invite, index) => (
              <div key={`invite-${invite.email}-${index}`} className={styles.inviteItem}>
                <div className={styles.inviteHeader}>
                  <div className={styles.emailAddress}>
                    <Mail className={styles.emailIcon} />
                    {invite.email}
                  </div>
                  <button
                    onClick={() => copyUrl(invite.email, invite.token)}
                    className={styles.copyButton}
                  >
                    <Copy />
                    コピー
                  </button>
                </div>
                <div className={styles.urlContainer}>
                  {window.location.origin}/invite/{invite.token}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className={styles.footer}>
          <div className={styles.footerContent}>
            <div className={styles.hint}>
              <Lightbulb className={styles.hintIcon} />
              招待URLをメールやチャットで共有して、メンバーを招待しましょう
            </div>
            
            <div className={styles.expiry}>
              <Clock className={styles.expiryIcon} />
              招待の有効期限は7日間です
            </div>
            
            <button
              onClick={onClose}
              className={styles.closeFooterButton}
            >
              閉じる
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default InviteResultModal;