'use client';

import React, { useState } from 'react';
import GroupManager from '@/components/GroupManager';
import { GroupCalendarView } from '@/components/calendar';

export default function GroupsPage() {
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-2xl font-bold text-gray-900 mb-8">グループカレンダー</h1>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Panel - Group Manager */}
          <div>
            <GroupManager
              onGroupSelect={setSelectedGroupId}
              selectedGroupId={selectedGroupId}
            />
          </div>
          
          {/* Right Panel - Group Calendar View */}
          <div>
            {selectedGroupId ? (
              <GroupCalendarView
                groupId={selectedGroupId}
                startTime={new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()}
                endTime={new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()}
              />
            ) : (
              <div className="bg-white rounded-lg shadow-md p-6 h-64 flex items-center justify-center">
                <div className="text-center text-gray-500">
                  <p className="text-lg mb-2">グループを選択してください</p>
                  <p className="text-sm">左側からグループを選択するとカレンダーが表示されます</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}