import React, { useEffect, useState } from 'react';
import { X, Check } from 'lucide-react';
import { AVATAR_OPTIONS, AvatarIcon, useProfile } from './profile';
import { soundManager } from './sound';

export function ProfileModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { profile, updateProfile } = useProfile();
  const [nickname, setNickname] = useState(profile.nickname);
  const [avatarId, setAvatarId] = useState(profile.avatarId);

  useEffect(() => {
    if (open) {
      setNickname(profile.nickname);
      setAvatarId(profile.avatarId);
    }
  }, [open, profile]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    soundManager.playClick();
    updateProfile({ nickname, avatarId });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guest-profile-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-slate-700/80 bg-[#131C31] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 id="guest-profile-title" className="text-lg font-bold text-white">
            Guest Profile
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
            aria-label="Close profile dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center gap-3.5 rounded-xl bg-slate-900/70 p-3 border border-slate-800">
            <AvatarIcon avatarId={avatarId} size={48} />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Preview
              </p>
              <p className="truncate text-base font-bold text-white">
                {nickname.trim() || 'Player 1'}
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="guest-nickname-input"
              className="block text-xs font-semibold text-slate-300 mb-1.5"
            >
              Nickname
            </label>
            <input
              id="guest-nickname-input"
              type="text"
              maxLength={16}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Enter nickname"
              className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm font-semibold text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/25"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Saved locally on your device — no account needed.
            </p>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-300 mb-2">
              Choose Avatar
            </span>
            <div className="grid grid-cols-4 gap-2.5">
              {AVATAR_OPTIONS.map((option) => {
                const selected = option.id === avatarId;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => {
                      soundManager.playClick();
                      setAvatarId(option.id);
                    }}
                    className={`flex flex-col items-center gap-1 rounded-xl border p-2 transition-all ${
                      selected
                        ? 'border-amber-400 bg-amber-400/10 ring-2 ring-amber-400/30'
                        : 'border-slate-800 bg-slate-900/60 hover:border-slate-600'
                    }`}
                  >
                    <AvatarIcon avatarId={option.id} size={36} />
                    <span className="text-[11px] font-medium text-slate-300">
                      {option.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 hover:bg-amber-300 active:scale-[0.99] transition-all cursor-pointer"
          >
            <Check className="h-4 w-4" />
            Save Profile
          </button>
        </form>
      </div>
    </div>
  );
}
