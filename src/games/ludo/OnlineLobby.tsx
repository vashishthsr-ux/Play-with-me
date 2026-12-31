import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Check,
  Clock,
  Copy,
  Crown,
  Link2,
  Pencil,
  Play,
  Share2,
  UserMinus,
  Users,
} from 'lucide-react';
import { buildSiteUrl } from '@/core/config';
import { getOrderedSeats, type RoomRecord } from '@/core/multiplayer';
import { AvatarIcon, useProfile } from '@/core/profile';
import { soundManager } from '@/core/sound';
import { COLOR_LABELS, getColorsForMatch } from './engine';
import type { MatchState, PlayerColor } from './types';

const COLOR_DOT: Record<PlayerColor, string> = {
  red: 'bg-red-500',
  green: 'bg-green-500',
  yellow: 'bg-yellow-400',
  blue: 'bg-blue-500',
};

export function OnlineLobby({
  room,
  myUid,
  mySeatIndex,
  isConnected,
  starting,
  onLeave,
  onUpdateNickname,
  onToggleFillWithBots,
  onKickSeat,
  onStartNow,
}: {
  room: RoomRecord<MatchState>;
  myUid: string;
  mySeatIndex: number;
  isConnected: boolean;
  starting: boolean;
  onLeave: () => void;
  onUpdateNickname: (nextName: string) => Promise<void>;
  onToggleFillWithBots: (next: boolean) => Promise<void>;
  onKickSeat: (seatIndex: number) => Promise<void>;
  onStartNow: () => Promise<void>;
}) {
  const { profile, updateProfile } = useProfile();
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(profile.nickname);
  const [savingName, setSavingName] = useState(false);
  const [copiedKind, setCopiedKind] = useState<'code' | 'link' | null>(null);

  const isHost = room.hostUid === myUid;
  const orderedSeats = getOrderedSeats(room.seats);
  const humanSeats = orderedSeats.filter((s) => !s.isBot && Boolean(s.uid));
  const seatColors = getColorsForMatch(room.maxPlayers, 'red');
  const inviteUrl = buildSiteUrl(`/games/ludo?room=${room.roomCode}`);
  const formattedCode = `${room.roomCode.slice(0, 3)} ${room.roomCode.slice(3)}`;
  const canStart = isHost && humanSeats.length >= 2 && !starting;

  const mySeat = room.seats[String(mySeatIndex)];
  useEffect(() => {
    if (!editingName && mySeat?.name) {
      setDraftName(mySeat.name);
    }
  }, [mySeat?.name, editingName]);

  const handleCopy = async (text: string, kind: 'code' | 'link') => {
    soundManager.playClick();
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKind(kind);
      window.setTimeout(() => setCopiedKind((prev) => (prev === kind ? null : prev)), 1800);
    } catch {
      // Fallback for non-HTTPS/restricted clipboards
      const input = document.createElement('input');
      input.value = text;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopiedKind(kind);
      window.setTimeout(() => setCopiedKind((prev) => (prev === kind ? null : prev)), 1800);
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `Join my Play With Me Ludo room! Code: ${room.roomCode}\n${inviteUrl}`
  )}`;

  const handleSaveNickname = async () => {
    const clean = draftName.trim().slice(0, 16);
    if (!clean) return;
    setSavingName(true);
    try {
      await onUpdateNickname(clean);
      updateProfile({ nickname: clean, avatarId: profile.avatarId });
      setEditingName(false);
    } catch (err) {
      console.error('[OnlineLobby] updateNickname failed:', err);
    } finally {
      setSavingName(false);
    }
  };

  const hostSeat = orderedSeats.find((s) => s.uid === room.hostUid);

  return (
    <div className="mx-auto max-w-xl px-4 py-5 sm:py-7 space-y-5">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            soundManager.playClick();
            onLeave();
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#131C31] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-slate-600 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Leave Room
        </button>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/90 px-2.5 py-1 text-[11px] font-bold text-slate-300">
            {room.speed === 'quick_5m' ? (
              <>
                <Clock className="h-3 w-3 text-amber-400" />
                Quick 5m
              </>
            ) : (
              <>
                <Crown className="h-3 w-3 text-emerald-400" />
                Classic
              </>
            )}
            <span className="text-slate-600">·</span>
            {room.maxPlayers}P
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-bold ${
              isConnected
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
              }`}
            />
            {isConnected ? 'Live' : 'Syncing'}
          </span>
        </div>
      </div>

      {/* Room Code & One-Tap Invite Card */}
      <div className="rounded-3xl border border-amber-400/35 bg-gradient-to-br from-[#17233D] via-[#131C31] to-[#0E1629] p-5 text-center shadow-xl">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-300/90">
          Private Room Code
        </p>
        <p className="mt-2 font-mono-tabular text-4xl sm:text-5xl font-extrabold tracking-[0.16em] text-white select-all">
          {formattedCode}
        </p>
        <p className="mt-1.5 text-xs text-slate-400">
          Share the code or link so friends jump straight into an open seat.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => void handleCopy(room.roomCode, 'code')}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2.5 text-xs font-bold text-slate-100 hover:border-slate-500 transition-colors cursor-pointer"
          >
            {copiedKind === 'code' ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Code Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-amber-300" />
                Copy Code
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleCopy(inviteUrl, 'link')}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2.5 text-xs font-bold text-slate-100 hover:border-slate-500 transition-colors cursor-pointer"
          >
            {copiedKind === 'link' ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Link Copied
              </>
            ) : (
              <>
                <Link2 className="h-3.5 w-3.5 text-sky-300" />
                Copy Invite Link
              </>
            )}
          </button>
        </div>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => soundManager.playClick()}
          className="mt-2.5 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-400 transition-colors"
        >
          <Share2 className="h-4 w-4" />
          Share on WhatsApp
        </a>
      </div>

      {/* Inline Nickname Editor */}
      <div className="rounded-2xl border border-slate-800 bg-[#131C31] px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <AvatarIcon avatarId={profile.avatarId} size={32} />
          {editingName ? (
            <form
              className="flex items-center gap-2 flex-1 min-w-0"
              onSubmit={(e) => {
                e.preventDefault();
                void handleSaveNickname();
              }}
            >
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                maxLength={16}
                autoFocus
                placeholder="Your nickname"
                className="w-full min-w-0 rounded-lg border border-amber-400/70 bg-slate-950 px-2.5 py-1.5 text-xs font-bold text-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingName || !draftName.trim()}
                className="shrink-0 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-50 cursor-pointer"
              >
                Save
              </button>
            </form>
          ) : (
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Your Lobby Name
              </p>
              <p className="truncate text-sm font-bold text-white">
                {mySeat?.name ?? profile.nickname}
              </p>
            </div>
          )}
        </div>
        {!editingName && (
          <button
            type="button"
            onClick={() => {
              soundManager.playClick();
              setEditingName(true);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:border-slate-500 hover:text-white cursor-pointer"
          >
            <Pencil className="h-3 w-3" />
            Edit
          </button>
        )}
      </div>

      {/* Connected Players Roster */}
      <div className="rounded-2xl border border-slate-800 bg-[#131C31] p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
            <Users className="h-3.5 w-3.5" />
            Players ({humanSeats.length}/{room.maxPlayers})
          </h2>
          {room.maxPlayers === 2 && (
            <span className="text-[11px] text-slate-500">Opposite corners: Red vs. Yellow</span>
          )}
        </div>

        <div className="space-y-2">
          {Array.from({ length: room.maxPlayers }).map((_, idx) => {
            const seat = room.seats[String(idx)];
            const color = (seat?.color ?? seatColors[idx] ?? 'red') as PlayerColor;
            const isSeatHost = seat?.uid === room.hostUid;
            const isMe = seat?.uid === myUid;

            if (!seat) {
              return (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-xl border border-dashed border-slate-800 bg-slate-950/40 px-3 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span className={`h-3 w-3 rounded-full opacity-45 ${COLOR_DOT[color]}`} />
                    <span className="text-xs font-semibold text-slate-500">
                      {COLOR_LABELS[color]} Seat —{' '}
                      {room.fillWithBots ? 'Open (or AI Bot on start)' : 'Waiting for friend…'}
                    </span>
                  </div>
                  {room.fillWithBots && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-800/80 px-2 py-0.5 text-[10px] font-semibold text-slate-400">
                      <Bot className="h-3 w-3" />
                      Bot option
                    </span>
                  )}
                </div>
              );
            }

            return (
              <div
                key={idx}
                className={`flex items-center justify-between rounded-xl border px-3 py-2.5 ${
                  isMe
                    ? 'border-amber-400/50 bg-amber-400/10'
                    : 'border-slate-800 bg-slate-900/75'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative shrink-0">
                    <AvatarIcon avatarId={seat.avatarId} size={32} />
                    <span
                      title={seat.connected ? 'Online' : 'Reconnecting'}
                      className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#131C31] ${
                        seat.connected ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-bold text-white">{seat.name}</span>
                      {isMe && (
                        <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                          You
                        </span>
                      )}
                      {isSeatHost && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                          <Crown className="h-2.5 w-2.5" />
                          Host
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <span className={`h-2 w-2 rounded-full ${COLOR_DOT[color]}`} />
                      <span>{COLOR_LABELS[color]}</span>
                      <span>·</span>
                      <span className={seat.connected ? 'text-emerald-400' : 'text-amber-300'}>
                        {seat.connected ? 'Connected' : 'Offline'}
                      </span>
                    </div>
                  </div>
                </div>

                {isHost && !isSeatHost && (
                  <button
                    type="button"
                    onClick={() => {
                      soundManager.playClick();
                      void onKickSeat(seat.seatIndex).catch((err) => {
                        console.error('[OnlineLobby] kickSeat failed:', err);
                      });
                    }}
                    title="Kick seat"
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-bold text-rose-300 hover:bg-rose-500/20 transition-colors cursor-pointer"
                  >
                    <UserMinus className="h-3 w-3" />
                    Kick
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Host Controls or Guest Status */}
      {isHost ? (
        <div className="space-y-3">
          {humanSeats.length < room.maxPlayers && (
            <label className="flex items-center justify-between rounded-2xl border border-slate-800 bg-[#131C31] px-4 py-3 cursor-pointer">
              <div className="flex items-center gap-2.5 pr-3">
                <Bot className="h-4 w-4 text-amber-300 shrink-0" />
                <div>
                  <p className="text-xs font-bold text-white">Fill empty seats with AI Bots</p>
                  <p className="text-[11px] text-slate-400">
                    When starting early, remaining seats are filled with smart bots.
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={room.fillWithBots}
                onChange={(e) => {
                  soundManager.playClick();
                  void onToggleFillWithBots(e.target.checked).catch((err) => {
                    console.error('[OnlineLobby] toggleFillWithBots failed:', err);
                  });
                }}
                className="h-4 w-4 accent-amber-400 cursor-pointer"
              />
            </label>
          )}

          <button
            type="button"
            disabled={!canStart}
            onClick={() => {
              soundManager.playClick();
              void onStartNow();
            }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-400 to-yellow-300 px-6 py-4 text-base font-extrabold text-slate-950 shadow-xl shadow-amber-500/25 hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed transition-all cursor-pointer"
          >
            <Play className="h-5 w-5 fill-slate-950" />
            {starting
              ? 'Starting Match…'
              : humanSeats.length < 2
                ? 'Waiting for at least 1 friend…'
                : 'Start Now'}
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-800 bg-[#131C31] px-4 py-4 text-center">
          <p className="text-sm font-bold text-white">
            Waiting for {hostSeat?.name ?? 'Host'} to start the match…
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Stay on this screen—the board opens automatically when the host taps Start.
          </p>
        </div>
      )}
    </div>
  );
}
