'use client';

import { useState } from 'react';
import type { ScheduleProposal } from '@/services/sageService';
import styles from './ChatContainer.module.css';
import EditNoteIcon from '@mui/icons-material/EditNote';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import AccessTimeFilledIcon from '@mui/icons-material/AccessTimeFilled';
import PlaceIcon from'@mui/icons-material/Place';
import TextsmsIcon from '@mui/icons-material/Textsms';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';


interface ScheduleProposalCardProps {
  proposal: ScheduleProposal;
  groupId: string;
  onScheduleCreate?: (success: boolean, message: string) => void;
}

export default function ScheduleProposalCard({ 
  proposal, 
  groupId, 
  onScheduleCreate 
}: ScheduleProposalCardProps) {
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState(false);

  const formatDateTime = (dateTime: string) => {
    return new Date(dateTime).toLocaleString('ja-JP', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const handleCreateSchedule = async () => {
    if (creating || created) return;

    setCreating(true);
    try {
      const response = await fetch(`/api/groups/${groupId}/sage/schedule`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          proposal,
          participants: proposal.participants
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'スケジュールの作成に失敗しました');
      }

      await response.json();
      setCreated(true);
      onScheduleCreate?.(true, 'スケジュールが正常に作成されました');
      
      // ページ更新でカレンダー情報を最新化（完璧ではないが確実）
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('schedule-created'));
      }, 500);
    } catch (error) {
      console.error('Schedule creation error:', error);
      const message = error instanceof Error ? error.message : 'スケジュールの作成に失敗しました';
      onScheduleCreate?.(false, message);
    } finally {
      setCreating(false);
    }
  };

  const getConfidenceClass = (confidence: number) => {
    if (confidence >= 0.8) return styles.high;
    if (confidence >= 0.6) return styles.medium;
    return styles.low;
  };

  const getConfidenceText = (confidence: number) => {
    if (confidence >= 0.8) return '高';
    if (confidence >= 0.6) return '中';
    return '低';
  };

  return (
    <div className={styles.scheduleProposalCard}>
      {/* ヘッダー */}
      <div className={styles.proposalHeader}>
        <div className={styles.proposalTitleSection}>
          <span className={styles.proposalIcon}>🧙‍♂️</span>
          <h3 className={styles.proposalTitle}>{proposal.title}</h3>
        </div>
        <div className={`${styles.confidenceBadge} ${getConfidenceClass(proposal.confidence)}`}>
          確信度: {getConfidenceText(proposal.confidence)}
        </div>
      </div>

      {/* 詳細情報 */}
      <div className={styles.proposalContent}>
        <div className={styles.proposalDetail}>
          <span className={styles.proposalLabel}> <EditNoteIcon></EditNoteIcon>説明:</span>
          <span className={styles.proposalValue}>{proposal.description}</span>
        </div>
        
        <div className={styles.proposalDetail}>
          <span className={styles.proposalLabel}> <AccessTimeIcon></AccessTimeIcon>開始:</span>
          <span className={styles.proposalValue}>{formatDateTime(proposal.startTime)}</span>
        </div>
        
        <div className={styles.proposalDetail}>
          <span className={styles.proposalLabel}><AccessTimeFilledIcon></AccessTimeFilledIcon>終了:</span>
          <span className={styles.proposalValue}>{formatDateTime(proposal.endTime)}</span>
        </div>

        {proposal.location && (
          <div className={styles.proposalDetail}>
            <span className={styles.proposalLabel}><PlaceIcon></PlaceIcon>場所:</span>
            <span className={styles.proposalValue}>{proposal.location}</span>
          </div>
        )}

        <div className={styles.proposalDetail}>
          <span className={styles.proposalLabel}><TextsmsIcon></TextsmsIcon>理由:</span>
          <span className={`${styles.proposalValue} ${styles.proposalReason}`}>{proposal.reason}</span>
        </div>
      </div>

      {/* アクションボタン */}
      <div className={styles.proposalFooter}>
        {created ? (
          <div className={`${styles.proposalButton} ${styles.created}`}>
            <span>✅</span>
            <span>スケジュール作成済み</span>
          </div>
        ) : (
          <button
            onClick={handleCreateSchedule}
            disabled={creating}
            className={`${styles.proposalButton} ${creating ? '' : styles.create}`}
          >
            {creating ? (
              <>
                <div className={styles.loadingSpinnerSmall}></div>
                <span>作成中...</span>
              </>
            ) : (
              <>
                <span><CalendarMonthIcon/></span>
                <span>スケジュールを作成</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}