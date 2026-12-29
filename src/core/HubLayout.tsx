import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Volume2, VolumeX } from 'lucide-react';
import { HUB_NAME } from './config';
import { AvatarIcon, useProfile } from './profile';
import { ProfileModal } from './ProfileModal';
import { soundManager, useSound } from './sound';
import { AdBannerSlot } from './ui/AdBannerSlot';

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      to="/"
      onClick={() => soundManager.playClick()}
      className="inline-flex items-center gap-2.5 group focus:outline-none"
    >
      <svg
        width={compact ? 30 : 34}
        height={compact ? 30 : 34}
        viewBox="0 0 64 64"
        fill="none"
        className="shrink-0 drop-shadow-sm transition-transform group-hover:scale-105"
        aria-hidden="true"
      >
        <rect width="64" height="64" rx="16" fill="#131C31" />
        <rect x="2.5" y="2.5" width="59" height="59" rx="13.5" stroke="#334155" strokeWidth="2.5" />
        <rect x="11" y="11" width="19" height="19" rx="5" fill="#EF4444" />
        <circle cx="20.5" cy="20.5" r="3.4" fill="#FFFFFF" />
        <rect x="34" y="11" width="19" height="19" rx="5" fill="#22C55E" />
        <circle cx="43.5" cy="20.5" r="3.4" fill="#FFFFFF" />
        <rect x="11" y="34" width="19" height="19" rx="5" fill="#3B82F6" />
        <circle cx="20.5" cy="43.5" r="3.4" fill="#FFFFFF" />
        <rect x="34" y="34" width="19" height="19" rx="5" fill="#FACC15" />
        <circle cx="43.5" cy="43.5" r="3.4" fill="#0F172A" />
      </svg>
      <span className="text-base sm:text-lg font-extrabold tracking-tight text-white">
        {HUB_NAME.split(' ').slice(0, 2).join(' ')}{' '}
        <span className="text-amber-400">{HUB_NAME.split(' ').slice(2).join(' ')}</span>
      </span>
    </Link>
  );
}

export function HubLayout({
  children,
  showFooter = true,
  showAdSlot = true,
}: {
  children: React.ReactNode;
  showFooter?: boolean;
  showAdSlot?: boolean;
}) {
  const { profile } = useProfile();
  const { muted, toggleMute } = useSound();
  const [profileOpen, setProfileOpen] = useState(false);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#0B1120] text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#0B1120]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-3.5 sm:px-6">
          <BrandLogo />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundManager.playClick();
                setProfileOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-full border border-slate-700/80 bg-[#131C31] py-1 pl-1 pr-3 text-xs font-semibold text-slate-100 hover:border-amber-400/60 hover:bg-slate-800/90 transition-colors cursor-pointer"
              title="Edit Guest Profile"
            >
              <AvatarIcon avatarId={profile.avatarId} size={26} />
              <span className="max-w-[96px] sm:max-w-[140px] truncate">{profile.nickname}</span>
            </button>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              title={muted ? 'Unmute sounds' : 'Mute sounds'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-700/80 bg-[#131C31] text-slate-200 hover:border-slate-500 hover:text-white transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-emerald-400" />}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      {showFooter && (
        <footer className="border-t border-slate-800/80 bg-[#090E1B]">
          <div className="mx-auto flex max-w-5xl flex-col sm:flex-row items-center justify-between gap-3 px-4 py-5 text-xs text-slate-400">
            <p className="font-medium text-slate-400">
              © {new Date().getFullYear()} {HUB_NAME}. 100% browser-based tabletop fun.
            </p>
            <nav className="flex flex-wrap items-center justify-center gap-5" aria-label="Footer navigation">
              <Link
                to="/how-to-play-ludo"
                className="hover:text-amber-300 transition-colors"
              >
                How to Play Ludo
              </Link>
              <Link to="/privacy" className="hover:text-amber-300 transition-colors">
                Privacy Policy
              </Link>
              <Link to="/terms" className="hover:text-amber-300 transition-colors">
                Terms
              </Link>
            </nav>
          </div>
        </footer>
      )}

      {showAdSlot && <AdBannerSlot />}

      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  );
}
