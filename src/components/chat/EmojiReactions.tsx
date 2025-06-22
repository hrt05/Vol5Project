'use client';

interface Reaction {
  id: string;
  emoji: string;
  user: {
    id: string;
    name: string;
  };
}

interface EmojiReactionsProps {
  reactions: Reaction[];
  onToggleReaction: (emoji: string) => void;
  currentUserId?: string;
}

export default function EmojiReactions({ 
  reactions, 
  onToggleReaction, 
  currentUserId 
}: EmojiReactionsProps) {
  // 絵文字ごとにグループ化
  const groupedReactions = reactions.reduce((acc, reaction) => {
    if (!acc[reaction.emoji]) {
      acc[reaction.emoji] = [];
    }
    acc[reaction.emoji].push(reaction);
    return acc;
  }, {} as Record<string, Reaction[]>);

  if (Object.keys(groupedReactions).length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-1">
      {Object.entries(groupedReactions).map(([emoji, emojiReactions]) => {
        const count = emojiReactions.length;
        const hasCurrentUserReaction = currentUserId ? 
          emojiReactions.some(r => r.user.id === currentUserId) : false;
        
        // ツールチップ用のユーザー名リスト
        const userNames = emojiReactions.map(r => r.user.name).join(', ');
        const tooltipText = count === 1 
          ? `${userNames}がリアクションしました`
          : `${userNames}など${count}人がリアクションしました`;

        return (
          <button
            key={emoji}
            onClick={() => onToggleReaction(emoji)}
            className={`inline-flex items-center space-x-1 px-2 py-1 rounded-full text-xs transition-colors ${
              hasCurrentUserReaction
                ? 'bg-blue-100 text-blue-800 border border-blue-200'
                : 'bg-gray-100 text-gray-700 border border-gray-200 hover:bg-gray-200'
            }`}
            title={tooltipText}
          >
            <span>{emoji}</span>
            <span className="font-medium">{count}</span>
          </button>
        );
      })}
    </div>
  );
}