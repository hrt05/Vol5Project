'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import GroupManager from '@/components/GroupManager';
import { GroupCalendarView } from '@/components/calendar';
import GroupEmailView from '@/components/groups/GroupEmailView';

export default function GroupsPage() {
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'calendar' | 'emails' | 'chat'>('calendar');

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-2xl font-bold text-gray-900 mb-8">グループ管理</h1>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Panel - Group Manager */}
          <div>
            <GroupManager
              onGroupSelect={setSelectedGroupId}
              selectedGroupId={selectedGroupId}
            />
          </div>
          
          {/* Right Panel - Content View */}
          <div>
            {selectedGroupId ? (
              <div>
                {/* Tab Navigation */}
                <div className="bg-white rounded-lg shadow-md mb-4">
                  <div className="border-b border-gray-200">
                    <nav className="-mb-px flex">
                      <button
                        onClick={() => setActiveTab('calendar')}
                        className={`py-3 px-6 text-sm font-medium border-b-2 ${
                          activeTab === 'calendar'
                            ? 'border-blue-500 text-blue-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                        }`}
                      >
                        📅 カレンダー
                      </button>
                      <button
                        onClick={() => setActiveTab('emails')}
                        className={`py-3 px-6 text-sm font-medium border-b-2 ${
                          activeTab === 'emails'
                            ? 'border-blue-500 text-blue-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                        }`}
                      >
                        📧 メール
                      </button>
                      <button
                        onClick={() => setActiveTab('chat')}
                        className={`py-3 px-6 text-sm font-medium border-b-2 ${
                          activeTab === 'chat'
                            ? 'border-blue-500 text-blue-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                        }`}
                      >
                        💬 チャット
                      </button>
                    </nav>
                  </div>
                </div>

                {/* Tab Content */}
                {activeTab === 'calendar' ? (
                  <GroupCalendarView
                    groupId={selectedGroupId}
                    startTime={new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()}
                    endTime={new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()}
                  />
                ) : activeTab === 'emails' ? (
                  <GroupEmailView groupId={selectedGroupId} />
                ) : (
                  <div className="bg-white rounded-lg shadow-md p-6">
                    <div className="text-center">
                      <div className="text-6xl mb-4">💬</div>
                      <h3 className="text-lg font-medium text-gray-900 mb-2">
                        グループチャット
                      </h3>
                      <p className="text-gray-600 mb-6">
                        グループメンバーとリアルタイムでコミュニケーションできます
                      </p>
                      <Link
                        href={`/groups/${selectedGroupId}/chat`}
                        className="inline-flex items-center px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                      >
                        <span className="mr-2">💬</span>
                        チャットを開く
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-white rounded-lg shadow-md p-6 h-64 flex items-center justify-center">
                <div className="text-center text-gray-500">
                  <p className="text-lg mb-2">グループを選択してください</p>
                  <p className="text-sm">左側からグループを選択すると内容が表示されます</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}