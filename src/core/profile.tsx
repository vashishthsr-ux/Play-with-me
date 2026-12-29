import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export interface AvatarOption {
  id: string;
  label: string;
  bg: string;
  accent: string;
  fg: string;
  pattern: 'crown' | 'bolt' | 'star' | 'fox' | 'comet' | 'knight' | 'gem' | 'dice';
}

export const AVATAR_OPTIONS: readonly AvatarOption[] = [
  { id: 'crown', label: 'Royal', bg: '#F59E0B', accent: '#FEF3C7', fg: '#0F172A', pattern: 'crown' },
  { id: 'bolt', label: 'Spark', bg: '#3B82F6', accent: '#DBEAFE', fg: '#FFFFFF', pattern: 'bolt' },
  { id: 'star', label: 'Nova', bg: '#EF4444', accent: '#FEE2E2', fg: '#FFFFFF', pattern: 'star' },
  { id: 'fox', label: 'Ace', bg: '#F97316', accent: '#FFEDD5', fg: '#0F172A', pattern: 'fox' },
  { id: 'comet', label: 'Dash', bg: '#22C55E', accent: '#DCFCE7', fg: '#0F172A', pattern: 'comet' },
  { id: 'knight', label: 'Knight', bg: '#8B5CF6', accent: '#EDE9FE', fg: '#FFFFFF', pattern: 'knight' },
  { id: 'gem', label: 'Prism', bg: '#06B6D4', accent: '#CFFAFE', fg: '#0F172A', pattern: 'gem' },
  { id: 'dice', label: 'Lucky', bg: '#EC4899', accent: '#FCE7F3', fg: '#FFFFFF', pattern: 'dice' },
] as const;

export interface GuestProfile {
  nickname: string;
  avatarId: string;
}

const STORAGE_KEY = 'pwm_guest_profile_v1';

function createDefaultProfile(): GuestProfile {
  const num = Math.floor(1000 + Math.random() * 9000);
  return {
    nickname: `Player ${num}`,
    avatarId: 'crown',
  };
}

export function loadGuestProfile(): GuestProfile {
  if (typeof window === 'undefined') {
    return { nickname: 'Player 1', avatarId: 'crown' };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = createDefaultProfile();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<GuestProfile>;
    const validAvatar = AVATAR_OPTIONS.some((a) => a.id === parsed.avatarId)
      ? (parsed.avatarId as string)
      : 'crown';
    const cleanName =
      typeof parsed.nickname === 'string' && parsed.nickname.trim().length > 0
        ? parsed.nickname.trim().slice(0, 16)
        : 'Player 1';
    return { nickname: cleanName, avatarId: validAvatar };
  } catch {
    return createDefaultProfile();
  }
}

export function saveGuestProfile(profile: GuestProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors in private browsing modes
  }
}

export function getAvatarOption(avatarId: string): AvatarOption {
  return AVATAR_OPTIONS.find((a) => a.id === avatarId) ?? AVATAR_OPTIONS[0];
}

export function AvatarIcon({
  avatarId,
  size = 32,
  className = '',
}: {
  avatarId: string;
  size?: number;
  className?: string;
}) {
  const avatar = getAvatarOption(avatarId);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className={`shrink-0 rounded-full ${className}`}
      aria-hidden="true"
    >
      <circle cx="20" cy="20" r="20" fill={avatar.bg} />
      <circle cx="20" cy="20" r="18" stroke={avatar.accent} strokeOpacity="0.45" strokeWidth="1.5" />
      {avatar.pattern === 'crown' && (
        <path
          d="M10 27L12 15L17 20L20 12L23 20L28 15L30 27H10Z"
          fill={avatar.fg}
          stroke={avatar.fg}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      )}
      {avatar.pattern === 'bolt' && (
        <path d="M22 9L12 22H19L17 31L28 18H21L22 9Z" fill={avatar.fg} />
      )}
      {avatar.pattern === 'star' && (
        <path
          d="M20 9L23.2 15.6L30.5 16.6L25.2 21.7L26.5 29L20 25.5L13.5 29L14.8 21.7L9.5 16.6L16.8 15.6L20 9Z"
          fill={avatar.fg}
        />
      )}
      {avatar.pattern === 'fox' && (
        <>
          <path d="M11 12L16 17H24L29 12L28 24L20 30L12 24L11 12Z" fill={avatar.fg} />
          <circle cx="16.5" cy="21" r="1.6" fill={avatar.bg} />
          <circle cx="23.5" cy="21" r="1.6" fill={avatar.bg} />
        </>
      )}
      {avatar.pattern === 'comet' && (
        <>
          <circle cx="24" cy="16" r="6" fill={avatar.fg} />
          <path
            d="M10 29L18 21M12 22L17 17M17 29L22 24"
            stroke={avatar.fg}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </>
      )}
      {avatar.pattern === 'knight' && (
        <path
          d="M13 29V25L16 22V18L13 17L16 11H24L27 16L24 21L27 25V29H13Z"
          fill={avatar.fg}
        />
      )}
      {avatar.pattern === 'gem' && (
        <path d="M14 12H26L30 18L20 30L10 18L14 12Z" fill={avatar.fg} />
      )}
      {avatar.pattern === 'dice' && (
        <>
          <rect x="11" y="11" width="18" height="18" rx="4" fill={avatar.fg} />
          <circle cx="15.5" cy="15.5" r="1.8" fill={avatar.bg} />
          <circle cx="24.5" cy="15.5" r="1.8" fill={avatar.bg} />
          <circle cx="20" cy="20" r="1.8" fill={avatar.bg} />
          <circle cx="15.5" cy="24.5" r="1.8" fill={avatar.bg} />
          <circle cx="24.5" cy="24.5" r="1.8" fill={avatar.bg} />
        </>
      )}
    </svg>
  );
}

interface ProfileContextValue {
  profile: GuestProfile;
  updateProfile: (next: GuestProfile) => void;
}

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<GuestProfile>(() => loadGuestProfile());

  useEffect(() => {
    saveGuestProfile(profile);
  }, [profile]);

  const updateProfile = useCallback((next: GuestProfile) => {
    const cleanName = next.nickname.trim().slice(0, 16) || 'Player 1';
    const validAvatar = AVATAR_OPTIONS.some((a) => a.id === next.avatarId)
      ? next.avatarId
      : 'crown';
    setProfile({ nickname: cleanName, avatarId: validAvatar });
  }, []);

  return (
    <ProfileContext.Provider value={{ profile, updateProfile }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile(): ProfileContextValue {
  const ctx = useContext(ProfileContext);
  if (!ctx) {
    throw new Error('useProfile must be used within ProfileProvider');
  }
  return ctx;
}
