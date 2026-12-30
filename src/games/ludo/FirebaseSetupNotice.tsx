import { AlertTriangle, Bot, Users } from 'lucide-react';
import { getMissingFirebaseEnvKeys } from '@/core/multiplayer';

export function FirebaseSetupNotice({
  onSwitchLocal,
}: {
  onSwitchLocal?: (mode: 'vs_bots' | 'pass_and_play') => void;
}) {
  const missing = getMissingFirebaseEnvKeys();

  return (
    <div className="rounded-2xl border border-amber-400/35 bg-amber-400/10 p-4 sm:p-5 text-left space-y-3">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-extrabold text-amber-200">
            Online Multiplayer Setup Needed
          </h3>
          <p className="mt-1 text-xs text-slate-300 leading-relaxed">
            Play with Friends and Play Online connect directly to Firebase Realtime Database with
            Anonymous Auth. Add your Firebase Web App keys to <code className="text-amber-200">.env</code>{' '}
            (or Cloudflare Pages environment variables) to enable live rooms.
          </p>
        </div>
      </div>

      {missing.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
            Missing Vite Variables ({missing.length})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {missing.map((key) => (
              <code
                key={key}
                className="rounded-md bg-slate-900 border border-slate-800 px-2 py-0.5 font-mono-tabular text-[10px] text-amber-300"
              >
                {key}
              </code>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-slate-400">
            See <code className="text-slate-200">.env.example</code> and{' '}
            <code className="text-slate-200">firebase.database.rules.json</code> in the repository root.
          </p>
        </div>
      )}

      {onSwitchLocal && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => onSwitchLocal('vs_bots')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300 transition-colors cursor-pointer"
          >
            <Bot className="h-3.5 w-3.5" />
            Play vs. Bots Now
          </button>
          <button
            type="button"
            onClick={() => onSwitchLocal('pass_and_play')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-slate-500 hover:text-white transition-colors cursor-pointer"
          >
            <Users className="h-3.5 w-3.5" />
            Pass &amp; Play
          </button>
        </div>
      )}
    </div>
  );
}
