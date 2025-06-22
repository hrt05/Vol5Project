# グループ管理 モノクロデザインシステム

このドキュメントは、グループ管理機能で使用するモノクロデザインシステムの仕様をまとめています。

## 📋 概要

シンプルで洗練されたモノクロデザインシステムにより、ユーザーが機能に集中できる直感的なインターフェースを提供します。

## 🎨 カラーパレット

### グレースケール
```css
--mono-white: #ffffff       /* 背景色 */
--mono-gray-50: #fafafa     /* 薄いサーフェス */
--mono-gray-100: #f5f5f5    /* ホバー状態 */
--mono-gray-200: #e5e5e5    /* ボーダー */
--mono-gray-300: #d4d4d4    /* ボーダーホバー */
--mono-gray-400: #a3a3a3    /* ミュートテキスト */
--mono-gray-500: #737373    /* セカンダリテキスト */
--mono-gray-600: #525252    /* セカンダリテキスト */
--mono-gray-700: #404040    /* フォーカス */
--mono-gray-800: #262626    /* プライマリ */
--mono-gray-900: #171717    /* プライマリテキスト */
--mono-black: #000000       /* 最高コントラスト */
```

### セマンティックカラー
```css
--mono-primary: var(--mono-gray-900)      /* メインアクション */
--mono-secondary: var(--mono-gray-600)    /* セカンダリアクション */
--mono-muted: var(--mono-gray-400)        /* ミュート状態 */
--mono-background: var(--mono-white)      /* メイン背景 */
--mono-surface: var(--mono-gray-50)       /* サーフェス背景 */
--mono-border: var(--mono-gray-200)       /* 通常ボーダー */
--mono-border-hover: var(--mono-gray-300) /* ホバーボーダー */
```

## 🔧 インタラクティブ状態

### 状態カラー
```css
--mono-hover: var(--mono-gray-100)        /* ホバー背景 */
--mono-active: var(--mono-gray-200)       /* アクティブ背景 */
--mono-selected: var(--mono-gray-800)     /* 選択状態 */
--mono-selected-bg: var(--mono-gray-100)  /* 選択背景 */
--mono-focus: var(--mono-gray-700)        /* フォーカス */
```

### アニメーション
```css
--mono-transition: all 0.2s ease-in-out  /* 標準トランジション */
--mono-transition-fast: all 0.15s ease-in-out /* 高速トランジション */
```

## 🎯 コンポーネント仕様

### カード
- **背景**: `var(--mono-background)`
- **ボーダー**: `1px solid var(--mono-border)`
- **角丸**: `0.75rem`
- **シャドウ**: `var(--mono-shadow)`
- **ホバー効果**: 軽微な上昇 + シャドウ強化

### ボタン
#### プライマリボタン
- **背景**: `var(--mono-gray-800)`
- **テキスト**: `var(--mono-white)`
- **ホバー**: `var(--mono-gray-700)`

#### セカンダリボタン
- **背景**: `var(--mono-background)`
- **ボーダー**: `1px solid var(--mono-border)`
- **テキスト**: `var(--mono-text-secondary)`
- **ホバー**: `var(--mono-hover)`

### タブナビゲーション
- **非アクティブ**: `var(--mono-text-secondary)`
- **アクティブ**: `var(--mono-text-primary)` + 下ボーダー
- **ホバー**: `var(--mono-hover)` 背景

## 📐 レイアウト

### 間隔
- **xs**: `0.25rem` (4px)
- **sm**: `0.5rem` (8px)
- **md**: `0.75rem` (12px)
- **lg**: `1rem` (16px)
- **xl**: `1.5rem` (24px)
- **2xl**: `2rem` (32px)

### シャドウ
```css
--mono-shadow-sm: 0 1px 2px 0 rgba(0, 0, 0, 0.05)
--mono-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)
--mono-shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)
--mono-shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)
```

## 🎨 適用されたコンポーネント

### ✅ 実装済み
- [x] `src/app/groups/page.tsx` - グループ管理メインページ
- [x] `src/app/groups/groups.module.css` - ページスタイル
- [x] `src/components/groups/GroupCard.tsx` - グループカード
- [x] `src/components/groups/GroupCard.module.css` - カードスタイル
- [x] `src/components/groups/GroupList.tsx` - グループリスト
- [x] `src/components/GroupManager.tsx` - グループマネージャー
- [x] `src/components/groups/CreateGroupForm.module.css` - フォームスタイル
- [x] `src/app/invite/[token]/page.tsx` - 招待ページ

## 🧭 使用ガイドライン

### Do's ✅
- CSS変数を使用して一貫性を保つ
- 適切なコントラスト比を維持
- インタラクティブ要素には明確なフィードバックを提供
- アクセシビリティを考慮したフォーカス状態

### Don'ts ❌
- ハードコードされた色値を使用しない
- 過度なアニメーションを避ける
- 低コントラストの組み合わせを避ける
- 複雑すぎるレイアウトを作らない

## 📱 レスポンシブ対応

### ブレークポイント
- **モバイル**: `< 768px`
- **タブレット**: `768px - 1024px`
- **デスクトップ**: `> 1024px`

### モバイル最適化
- タッチターゲットの最小サイズ: `44px`
- 読みやすいフォントサイズ
- 適切な間隔とパディング

## 🚀 今後の拡張

このデザインシステムは他の機能領域にも適用可能です：
- カレンダー機能
- メール機能
- 設定画面
- ダッシュボード

---

*このデザインシステムは、ユーザビリティとアクセシビリティを重視したモノクロデザインの美学に基づいています。*