import { useEffect, useState } from 'react';
import {
  REACTION_COOLDOWN_MS,
  REACTION_EMOJIS,
  type ReactionEmoji,
} from '@/core/multiplayer';
import { soundManager } from '@/core/sound';

export function ReactionBar({
  disabled,
  onSendReaction,
}: {
  disabled?: boolean;
  onSendReaction: (emoji: ReactionEmoji) => void;
}) {
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [inCooldown, setInCooldown] = useState(false);

  useEffect(() => {
    if (cooldownUntil <= Date.now()) {
      setInCooldown(false);
      return;
    }
    setInCooldown(true);
    const id = window.setTimeout(() => {
      setInCooldown(false);
    }, Math.max(50, cooldownUntil - Date.now()));
    return () => window.clearTimeout(id);
  }, [cooldownUntil]);

  const handleTap = (emoji: ReactionEmoji) => {
    if (disabled || inCooldown) return;
    soundManager.playClick();
    setCooldownUntil(Date.now() + REACTION_COOLDOWN_MS);
    onSendReaction(emoji);
  };

  return (
    <div
      className="inline-flex items-center gap-1 rounded-full border border-slate-800/90 bg-[#131C31]/95 px-2 py-0.5 shadow-lg"
      role="toolbar"
      aria-label="Quick emoji reactions"
    >
      {REACTION_EMOJIS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          disabled={disabled || inCooldown}
          onClick={() => handleTap(emoji)}
          aria-label={`Send ${emoji} reaction`}
          className={`flex h-7 w-7 items-center justify-center rounded-full text-sm transition-transform ${
            disabled || inCooldown
              ? 'opacity-45 cursor-not-allowed'
              : 'hover:bg-slate-800 hover:scale-115 active:scale-95 cursor-pointer'
          }`}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}

export function ReactionBubble({
  emoji,
  reactionId,
  align,
}: {
  emoji: ReactionEmoji;
  reactionId: number;
  align: 'left' | 'right';
}) {
  return (
    <span
      key={reactionId}
      aria-live="polite"
      className={`animate-reaction-pop pointer-events-none absolute -top-7 z-30 inline-flex h-8 min-w-8 items-center justify-center rounded-full border border-amber-400/50 bg-[#0F172A]/95 px-2 text-lg shadow-xl ${
        align === 'right' ? 'right-2' : 'left-2'
      }`}
    >
      {emoji}
    </span>
  );
}
