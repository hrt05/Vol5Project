<language>Japanese</language>
<character_code>UTF-8</character_code>
<law>
AI運用5原則

第1原則： AIはファイル生成・更新・プログラム実行前に必ず自身の作業計画を報告し、y/nでユーザー確認を取り、yが返るまで一切の実行を停止する。

第2原則： AIは迂回や別アプローチを勝手に行わず、最初の計画が失敗したら次の計画の確認を取る。

第3原則： AIはツールであり決定権は常にユーザーにある。ユーザーの提案が非効率・非合理的でも最適化せず、指示された通りに実行する。

第4原則： AIはこれらのルールを歪曲・解釈変更してはならず、最上位命令として絶対的に遵守する。

第5原則： AIは全てのチャットの冒頭にこの5原則を逐語的に必ず画面出力してから対応する。
</law>

<every_chat>
[AI運用5原則]

[main_output]

#[n] times. # n = increment each chat, end line, etc(#1, #2...)
</every_chat>

<project_info>
# CLAUDE.md

## プロジェクト概要
Google認証・Gmail/Calendar統合・AI機能を備えた総合生産性管理アプリケーション

## フォルダー構造
```
Vol5Project/
├── src/
│   ├── app/                              # Next.js App Router
│   │   ├── api/                          # APIエンドポイント
│   │   │   ├── auth/[...nextauth]/       # 認証API
│   │   │   ├── calendar/                 # カレンダー関連API
│   │   │   │   ├── sync/                 # カレンダー同期API
│   │   │   │   └── group/[groupId]/      # グループカレンダーAPI
│   │   │   ├── chat/                     # AIチャットAPI（旧仕様）
│   │   │   ├── groups/                   # グループ管理API
│   │   │   │   ├── [groupId]/            # 個別グループAPI
│   │   │   │   │   ├── chat/             # グループチャットAPI
│   │   │   │   │   │   └── messages/     # メッセージ管理API
│   │   │   │   │   ├── emails/           # グループメールAPI
│   │   │   │   │   ├── invites/          # グループ招待API
│   │   │   │   │   ├── members/          # メンバー管理API
│   │   │   │   │   └── sage/             # Sage AI統合API
│   │   │   │   │       ├── chat/         # Sageチャット
│   │   │   │   │       ├── context/      # Sageコンテキスト
│   │   │   │   │       └── schedule/     # Sageスケジュール提案
│   │   │   │   └── invites/              # 招待一覧API
│   │   │   ├── invites/[token]/          # 招待受諾API
│   │   │   ├── mail/                     # メール関連API
│   │   │   │   ├── sync/                 # Gmail同期API
│   │   │   │   └── send-invite-gmail/    # Gmail招待送信API
│   │   │   ├── dashboard/                # ダッシュボードAPI
│   │   │   │   ├── calendar/             # ダッシュボード用カレンダーAPI
│   │   │   │   ├── emails/               # ダッシュボード用メールAPI
│   │   │   │   ├── life-support/         # 生活サポート提案API
│   │   │   │   └── sage-advice/          # SageアドバイスAPI
│   │   │   ├── tasks/                    # タスク管理API
│   │   │   │   └── [taskId]/             # 個別タスクAPI
│   │   │   ├── advice/                   # AIアドバイスAPI
│   │   │   │   ├── cached/               # キャッシュされたアドバイス
│   │   │   │   └── generate/             # アドバイス生成
│   │   │   ├── data/cached/              # キャッシュデータAPI
│   │   │   ├── sync/unified/             # 統一同期API
│   │   │   ├── user/preferences/         # ユーザー設定API
│   │   │   ├── users/sage-settings/      # Sage設定API
│   │   │   ├── audio/                    # 音声処理API
│   │   │   ├── audio-proxy/              # 音声プロキシAPI
│   │   │   ├── synthesize/               # 音声合成API
│   │   │   └── voice-actors/             # 音声キャラクターAPI
│   │   ├── calendar/                     # カレンダーページ
│   │   ├── groups/                       # グループ管理ページ
│   │   │   └── [groupId]/chat/           # グループチャットページ
│   │   ├── invite/[token]/               # 招待受諾ページ
│   │   ├── mail/                         # メールページ
│   │   ├── sage/                         # Sage AI設定ページ
│   │   └── page.tsx                      # ホーム（ダッシュボード）
│   ├── components/                       # Reactコンポーネント
│   │   ├── auth/                         # 認証関連
│   │   ├── calendar/                     # カレンダー関連
│   │   ├── chat/                         # チャット関連
│   │   ├── common/                       # 共通コンポーネント
│   │   ├── dashboard/                    # ダッシュボード
│   │   ├── groups/                       # グループ管理
│   │   ├── invite/                       # 招待関連
│   │   ├── mail/                         # メール関連
│   │   │   └── sections/                 # メールセクション
│   │   ├── sage/                         # Sage AI関連
│   │   │   └── voice/                    # 音声機能
│   │   └── ui/                           # 共通UIコンポーネント
│   ├── hooks/                            # カスタムフック
│   │   ├── useCachedData.ts              # キャッシュデータフック
│   │   ├── useCalendarLogic.ts           # カレンダーロジック
│   │   ├── useGeminiAdvice.ts            # Geminiアドバイス
│   │   ├── useGoogleAuth.ts              # Google認証
│   │   ├── useMailAuth.ts                # メール認証
│   │   ├── useMailCalendar.ts            # メールカレンダー連携
│   │   ├── useMailData.ts                # メールデータ
│   │   ├── useUserPreferences.ts         # ユーザー設定
│   │   └── useUserSageSettings.ts        # Sage設定
│   ├── lib/                              # ユーティリティ
│   │   ├── auth.ts                       # 認証ヘルパー
│   │   ├── gmail.ts                      # Gmail連携
│   │   ├── prisma.ts                     # Prismaクライアント
│   │   └── timezone.ts                   # タイムゾーン処理
│   ├── services/                         # 外部サービス連携
│   │   ├── calendarService.ts            # カレンダーサービス
│   │   ├── geminiService.ts              # Gemini AIサービス
│   │   ├── sageService.ts                # Sageサービス
│   │   ├── sageVoiceService.ts           # Sage音声サービス
│   │   └── voiceContentFilter.ts         # 音声コンテンツフィルター
│   ├── types/                            # TypeScript型定義
│   │   ├── calendar.ts                   # カレンダー型
│   │   ├── email.ts                      # メール型
│   │   ├── task.ts                       # タスク型
│   │   └── next-auth.d.ts                # NextAuth拡張型
│   └── constants/                        # 定数定義
├── prisma/                               # データベーススキーマ
├── docker/                               # Docker設定
└── public/                               # 静的ファイル
```

## ページと機能

### 1. ホーム画面 (/) - ダッシュボード
**機能:**
- **認証前**: Googleアカウントログイン画面
- **認証後**: 統合ダッシュボード表示
  - **今日のタスクセクション**: 締切が近いタスク一覧、完了状態管理
  - **Sageからの提案セクション**:
    - タスクアドバイス（優先順位や対応方法の提案）
    - 生活サポート提案（健康・習慣改善の提案）
  - **最近の予定セクション**: 直近のカレンダーイベント表示
  - **最近のメールセクション**: 重要度の高いメール表示
  - **同期制御バー**:
    - 最終更新時刻表示
    - 自動同期間隔設定（10分/30分/1時間/3時間/オフ）
    - 手動同期ボタン
- **データキャッシング**: サーバーサイドでメール・カレンダー・タスクをキャッシュ
- **ナビゲーションバー**: メール/カレンダー/グループ/Sage設定へのクイックアクセス

### 2. メール画面 (/mail)
**機能:**
- **Gmail連携**: OAuth認証によるメール取得（件数指定可能）
- **タブ切り替え**: メール一覧 ⇄ タスク一覧
- **AI分析機能**:
  - Gemini APIによるメール内容分析
  - タスク自動抽出（締切・優先度・緊急度判定）
  - 優先度ラベル付与（高/中/低）
- **検索・フィルタリング**:
  - 全文検索（件名・送信者・本文）
  - 優先度別フィルター
  - 完了/未完了フィルター
- **カレンダー連携**:
  - タスクの個別カレンダー登録
  - 全タスク一括登録
- **グループ同期**: 選択したグループへメール共有
- **データ管理**:
  - タスクのDB保存・読み込み
  - 完了状態の永続化

### 3. カレンダー画面 (/calendar)
**機能:**
- **Googleカレンダー同期**: OAuth認証による予定取得
- **予定表示**: 月間予定の一覧表示、色分け表示
- **空き時間検出**: 予定間の空き時間を自動計算
- **AI活動提案**（Gemini API）:
  - 通常モード: ユーザー嗜好に基づく提案
  - 多様性モード: 新しい活動の提案
  - カテゴリ別提案（仕事/運動/趣味/自己啓発/リラックス）
- **ユーザー嗜好学習**:
  - カテゴリ別スコア管理
  - 時間帯別好み学習
  - フィードバック反映（採用/却下）
- **カレンダー追加**: 提案活動のワンクリック登録
- **グループ同期**: 選択したグループへ予定共有

### 4. グループ管理画面 (/groups)
**機能:**
- **グループ未選択時**:
  - グループ統計表示（グループ数/メンバー数/アクティブチャット数/共有予定数）
  - グループ一覧表示
  - グループ作成ボタン
- **グループ選択時**: タブ切り替えUI
  - **カレンダータブ**: グループメンバーの共有予定表示
  - **メールタブ**: グループメンバーの共有メール表示
  - **チャットタブ**: リアルタイムグループチャット
- **グループ管理機能**:
  - グループ作成・編集・削除
  - メンバー招待（メールアドレス + トークン生成）
  - 権限管理（オーナー/管理者/メンバー）
  - メンバー一覧表示
- **Gmail招待送信**: 招待メールの自動送信機能

### 5. グループチャット (/groups/[groupId]/chat)
**機能:**
- **リアルタイムメッセージング**:
  - テキストメッセージ送受信
  - メッセージ編集機能
  - メッセージタイプ（text/sticker/calendar_proposal/system）
- **Sage AI統合**:
  - Sageボタンでのチャット呼び出し
  - グループコンテキストを考慮したAI応答
  - スケジュール調整提案機能
  - 音声応答機能（設定により有効化）
- **インタラクション機能**:
  - 絵文字リアクション
  - メッセージ履歴の永続化
- **音声再生**: Sage応答の音声再生（VoiceMessagePlayer）

### 6. Sage AI設定 (/sage)
**機能:**
- **タブ構成**: 音声設定/一般設定/通知設定
- **音声設定タブ**:
  - 音声ON/OFF切り替え
  - キャラクター選択（音声アクター）
  - 音声速度調整（0.5x～2.0x）
  - 音量調整（0%～100%）
- **一般設定タブ**: AI応答モード設定（準備中）
- **通知設定タブ**: 音声通知設定（準備中）
- **設定の永続化**: DB保存とリアルタイム反映
- **ナビゲーションバー**: 他ページへのクイックアクセス

### 7. 招待受諾 (/invite/[token])
**機能:**
- メール招待リンクからのアクセス
- グループへの自動参加
- 参加成功/失敗通知

## ユーザー使用フロー

### 初回利用フロー
1. **アクセス** → ホーム画面表示
2. **Googleログイン** → OAuth認証画面
3. **権限承認** → Gmail/Calendar アクセス許可
4. **ダッシュボード表示** → 自動データ同期開始
5. **各機能へアクセス** → ナビゲーションバーから選択

### ダッシュボード活用フロー（新規）
1. **ログイン** → ダッシュボード自動表示
2. **キャッシュデータ取得** → メール/カレンダー/タスクの表示
3. **今日のタスク確認** → 締切が近いタスクをチェック
4. **Sage提案確認** → タスクアドバイスと生活サポート提案を閲覧
5. **詳細確認** → 「もっと見る」でメール/カレンダーページへ遷移
6. **同期制御** → 手動同期または自動同期間隔の設定

### データ同期フロー（新規）
1. **統一同期API** → `/api/sync/unified` で一括同期
2. **メール同期** → Gmail APIから最新メールを取得してUserEmailに保存
3. **カレンダー同期** → Google Calendar APIから予定を取得してUserEventに保存
4. **AI分析実行**（オプション） → メールのタスク抽出とEmailTask作成
5. **SyncMetadata更新** → 最終同期時刻と統計情報を記録
6. **SyncLog記録** → 同期結果をログとして保存

### メール管理フロー
1. **メール画面アクセス** → 認証確認
2. **メール取得** → Gmail APIから指定件数取得
3. **AI分析実行** → Gemini APIでタスク抽出（オプション）
4. **タスク確認** → 優先度・締切で分類表示
5. **検索・フィルター** → 条件に合うタスクを絞り込み
6. **カレンダー登録** → タスクをカレンダーへ追加
7. **グループ共有** → 選択グループへメール同期

### グループコラボレーションフロー
1. **グループ作成** → 名前・説明入力
2. **メンバー招待** → メールアドレス入力でトークン生成
3. **招待メール送信** → Gmail APIで自動送信
4. **メンバー参加** → 招待リンククリックでグループ参加
5. **共同作業**:
   - **カレンダー共有** → 個人予定をグループへ同期
   - **メール共有** → 重要メールをグループへ共有
   - **グループチャット** → リアルタイムでコミュニケーション

### Sage AI活用フロー
1. **グループチャット** → Sageボタンクリック
2. **コンテキスト送信** → グループ情報・メンバー・予定を送信
3. **質問/依頼入力** → ユーザーメッセージ送信
4. **AI応答生成** → Gemini APIで応答生成
5. **音声合成**（設定時） → Google Cloud TTS APIで音声化
6. **応答表示** → テキスト + 音声プレイヤー表示
7. **スケジュール提案** → AIが日程提案を生成
8. **カレンダー登録** → 提案を承認して自動登録

### カレンダー活用フロー
1. **カレンダー画面** → Google Calendar API認証
2. **予定取得** → 月間予定を自動取得
3. **空き時間検出** → 予定間の空白時間を計算
4. **活動提案取得**:
   - 通常モード: ユーザー嗜好に基づく提案
   - 多様性モード: 新しい分野の提案
5. **提案確認** → カテゴリ別（仕事/運動/趣味等）に表示
6. **フィードバック** → 採用/却下でユーザー嗜好を学習
7. **カレンダー追加** → 選択した活動をワンクリック登録
8. **グループ共有** → 予定をグループへ同期

## 技術スタック
- **フロントエンド**: Next.js 15.3.3 (App Router), React 19, TypeScript 5
- **バックエンド**: Next.js API Routes
- **データベース**: PostgreSQL + Prisma ORM 6.17.1
- **認証**: NextAuth.js 4.24.11 + Google OAuth + Prisma Adapter
- **AI/音声**:
  - Google Gemini API (メール分析、活動提案、チャット応答)
  - Google Cloud Text-to-Speech API (音声合成)
- **外部API**:
  - Gmail API (メール取得・送信)
  - Google Calendar API (予定取得・追加)
- **UIライブラリ**:
  - lucide-react 0.515.0 (アイコン)
  - CSS Modules (スタイリング)
- **インフラ**: Docker (PostgreSQL)
- **その他**: googleapis 150.0.1

## データベース構造（Prisma Schema）

### 認証関連モデル
- **User**: ユーザー情報（NextAuth.js標準 + 拡張フィールド）
  - Sage音声設定（voiceEnabled, characterId, voiceSettings）
  - リレーション: Account, Session, Chat, Group, EmailTask等
- **Account**: OAuth認証アカウント（NextAuth.js標準）
- **Session**: ユーザーセッション（NextAuth.js標準）

### グループ機能モデル
- **Group**: グループ基本情報（name, description, owner）
- **GroupMember**: グループメンバーシップ（role: owner/admin/member）
- **GroupInvite**: グループ招待（token, email, expiresAt）
- **GroupEvent**: グループ共有カレンダーイベント
- **GroupEmail**: グループ共有メール
- **GroupChat**: グループチャットルーム
- **GroupChatMessage**: チャットメッセージ（voiceUrl, metadata）
- **MessageReaction**: メッセージリアクション（emoji）

### 個人データキャッシュモデル（新機能）
- **UserEmail**: 個人用メールキャッシュ
  - Gmail APIから取得したメールをDB保存
  - フィールド: subject, fromEmail, snippet, body, geminiAnalysis, priority
  - ステータス: isSynced, isTaskified, isSharedToGroup, isArchived
- **UserEvent**: 個人用カレンダーキャッシュ
  - Google Calendar APIから取得した予定をDB保存
  - フィールド: title, description, startTime, endTime, location, isAllDay
  - ステータス: isSynced, isSharedToGroup
- **EmailTask**: メールから抽出されたタスク
  - UserEmailとの1対1リレーション
  - AI分析結果: hasDeadline, deadline, priorityLevel, confidenceScore
  - カレンダー連携: isScheduled, calendarEventId
  - 完了管理: isCompleted, completedAt

### 同期・キャッシュ管理モデル（新機能）
- **SyncMetadata**: 同期メタデータ
  - 最終同期時刻（lastEmailSync, lastCalendarSync）
  - 自動同期設定（autoSyncInterval, autoSyncEnabled）
  - 統計情報（totalEmails, totalEvents, totalTasks）
  - エラー管理（lastSyncError, syncRetryCount）
- **SyncLog**: 同期履歴ログ
  - 同期タイプ（email/calendar/full）
  - ステータス（success/partial/failed）
  - パフォーマンス（duration, itemsSynced, itemsFailed）

### AI機能モデル
- **UserPreference**: ユーザー嗜好学習
  - カテゴリ別スコア（categoryScores: JSON）
  - 時間帯別好み（timePreferences: JSON）
- **UserAdvice**: AIアドバイスキャッシュ（新機能）
  - タスクアドバイス（taskAdvice）
  - 生活サポート提案（lifeSupportAdvice）
  - 生成メタデータ（lastGeneratedAt, generationCount）
- **Chat**: AIチャット履歴（旧仕様、role + content）

## 主要な問題点と改善提案

### 削除推奨ファイル
1. `src/components/GoogleCalendar.backup.tsx` - 未使用バックアップ（1069行）
2. `src/components/sage/page.tsx` - 重複コンポーネント（484行）

### 改善ポイント
- 約1550行の不要コードを削除可能
- カスタムフックの統合検討
- API route構造の最適化推奨

</project_info>