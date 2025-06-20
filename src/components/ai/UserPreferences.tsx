'use client';

import React from 'react';
import { Code, Dumbbell, BookOpen, Users, Coffee, Heart } from 'lucide-react';
import { UserPreferences as UserPreferencesType, SuggestionCategory } from '../../types/calendar';
import styles from '../calendar/Calendar.module.css';

interface UserPreferencesProps {
  userPreferences: UserPreferencesType;
  getPreferredCategories: (limit?: number) => [string, { score: number; frequency: number }][];
}

const SUGGESTION_CATEGORIES: SuggestionCategory[] = [
  { id: 'productivity', name: '生産性', icon: Code, color: 'blue' },
  { id: 'health', name: '健康', icon: Dumbbell, color: 'green' },
  { id: 'learning', name: '学習', icon: BookOpen, color: 'purple' },
  { id: 'social', name: '社交', icon: Users, color: 'yellow' },
  { id: 'relaxation', name: 'リラックス', icon: Coffee, color: 'pink' },
  { id: 'wellness', name: 'ウェルネス', icon: Heart, color: 'red' },
];

const UserPreferences: React.FC<UserPreferencesProps> = ({
  userPreferences,
  getPreferredCategories,
}) => {
  return (
    <div className={styles.preferencesPanel}>
      <h3 className={styles.preferencesTitle}>学習済みの好み</h3>
      <div className={styles.preferencesGrid}>
        {SUGGESTION_CATEGORIES.map(category => {
          const pref = userPreferences.categories[category.id];
          const IconComponent = category.icon;
          return (
            <div key={category.id} className={styles.preferenceItem}>
              <IconComponent size={16} />
              <span>{category.name}</span>
              <div className={styles.preferenceBar}>
                <div 
                  className={styles.preferenceProgress}
                  style={{ 
                    width: `${Math.max(0, ((pref?.score || 0) + 1) * 50)}%`
                  }}
                />
              </div>
              <span className={styles.preferenceScore}>
                {pref ? `${(pref.score * 100).toFixed(0)}%` : '0%'}
              </span>
            </div>
          );
        })}
      </div>
      <p className={styles.preferenceNote}>
        フィードバックに基づいて自動学習されます
      </p>
    </div>
  );
};

export default UserPreferences;