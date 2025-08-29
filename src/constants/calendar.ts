import { Code, Dumbbell, BookOpen, Users, Coffee, Heart } from 'lucide-react';
import { SuggestionCategory } from '@/types/calendar';

export const SUGGESTION_CATEGORIES: SuggestionCategory[] = [
  { id: 'productivity', name: '生産性', icon: Code, color: 'blue' },
  { id: 'health', name: '健康', icon: Dumbbell, color: 'green' },
  { id: 'learning', name: '学習', icon: BookOpen, color: 'purple' },
  { id: 'social', name: '社交', icon: Users, color: 'yellow' },
  { id: 'relaxation', name: 'リラックス', icon: Coffee, color: 'pink' },
  { id: 'wellness', name: 'ウェルネス', icon: Heart, color: 'red' },
];

export const CATEGORY_COLORS: { [key: string]: string } = {
  productivity: '1', // 青
  health: '2', // 緑
  learning: '3', // 紫
  social: '5', // 黄
  relaxation: '4', // 赤
  wellness: '6', // オレンジ
};

export const API_CONFIG = {
  DISCOVERY_DOC: 'https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest',
  SCOPES: 'https://www.googleapis.com/auth/calendar',
  GEMINI_API_URL: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent',
} as const;