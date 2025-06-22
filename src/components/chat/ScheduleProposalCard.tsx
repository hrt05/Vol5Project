'use client';

import { useState } from 'react';
import type { ScheduleProposal } from '@/services/sageService';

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

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return 'text-green-600 bg-green-100';
    if (confidence >= 0.6) return 'text-yellow-600 bg-yellow-100';
    return 'text-red-600 bg-red-100';
  };

  const getConfidenceText = (confidence: number) => {
    if (confidence >= 0.8) return '高';
    if (confidence >= 0.6) return '中';
    return '低';
  };

  return (
    <div className="border border-blue-200 rounded-lg p-4 bg-blue-50 space-y-3">
      {/* ヘッダー */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <span className="text-lg">📅</span>
          <h3 className="font-medium text-blue-900">{proposal.title}</h3>
        </div>
        <div className={`px-2 py-1 rounded-full text-xs font-medium ${getConfidenceColor(proposal.confidence)}`}>
          確信度: {getConfidenceText(proposal.confidence)}
        </div>
      </div>

      {/* 詳細情報 */}
      <div className="space-y-2 text-sm text-gray-700">
        <div className="flex items-start space-x-2">
          <span className="text-blue-600 font-medium">📝 説明:</span>
          <span>{proposal.description}</span>
        </div>
        
        <div className="flex items-center space-x-2">
          <span className="text-blue-600 font-medium">🕐 開始:</span>
          <span>{formatDateTime(proposal.startTime)}</span>
        </div>
        
        <div className="flex items-center space-x-2">
          <span className="text-blue-600 font-medium">🕐 終了:</span>
          <span>{formatDateTime(proposal.endTime)}</span>
        </div>

        {proposal.location && (
          <div className="flex items-center space-x-2">
            <span className="text-blue-600 font-medium">📍 場所:</span>
            <span>{proposal.location}</span>
          </div>
        )}

        <div className="flex items-start space-x-2">
          <span className="text-blue-600 font-medium">💭 理由:</span>
          <span className="text-xs text-gray-600">{proposal.reason}</span>
        </div>
      </div>

      {/* アクションボタン */}
      <div className="flex justify-end space-x-2 pt-2 border-t border-blue-200">
        {created ? (
          <div className="flex items-center space-x-2 text-green-600">
            <span className="text-sm">✅</span>
            <span className="text-sm font-medium">スケジュール作成済み</span>
          </div>
        ) : (
          <button
            onClick={handleCreateSchedule}
            disabled={creating}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              creating
                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {creating ? (
              <div className="flex items-center space-x-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>作成中...</span>
              </div>
            ) : (
              'スケジュールを作成'
            )}
          </button>
        )}
      </div>
    </div>
  );
}