import { useState } from 'react';
import { CheckCircle2, ExternalLink, KeyRound, ShieldCheck, X } from 'lucide-react';
import type { LicenseTier } from '../types/radar';

interface UnlockModalProps {
  isOpen: boolean;
  licenseTier: LicenseTier;
  onClose: () => void;
  onUnlockSuccess: (tier: LicenseTier, demoIncludedKey: boolean) => void;
  onResetToFree: () => void;
}

export function UnlockModal({
  isOpen,
  licenseTier,
  onClose,
  onUnlockSuccess,
  onResetToFree,
}: UnlockModalProps) {
  const [code, setCode] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  async function verifyCode(inputCode: string) {
    setIsVerifying(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/license/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: inputCode }),
      });
      const data = (await res.json()) as {
        valid?: boolean;
        tier?: LicenseTier;
        demoIncludedKey?: boolean;
        message?: string;
        error?: string;
      };

      if (!res.ok || !data.valid || !data.tier) {
        setErrorMsg(data.error || 'Invalid license code.');
        return;
      }

      setSuccessMsg(data.message || 'Access unlocked.');
      onUnlockSuccess(data.tier, Boolean(data.demoIncludedKey));
    } catch {
      setErrorMsg('Could not verify license code right now.');
    } finally {
      setIsVerifying(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void verifyCode(code);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Unlock or Verify SniperRadar License"
    >
      <div className="relative w-full max-w-lg rounded-2xl border border-zinc-800 bg-[#111114] p-6 sm:p-7 text-zinc-100 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-zinc-50">
              Unlock Full Lead Radar &amp; AI Pitches
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Claim Batch 1 Founding access, start Pro Autopilot, or test immediately with a
              demo code.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close unlock modal"
            className="rounded-lg border border-zinc-800 p-2 text-zinc-400 hover:text-zinc-100 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Active Status */}
        {licenseTier !== 'free' && (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs">
            <span className="inline-flex items-center gap-2 font-medium text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              Active Plan:{' '}
              {licenseTier === 'pro_autopilot'
                ? 'Pro Autopilot ($15/mo)'
                : 'Founding Lifetime ($19)'}
            </span>
            <button
              type="button"
              onClick={onResetToFree}
              className="text-zinc-400 hover:text-zinc-200 underline cursor-pointer"
            >
              Switch to Free Preview
            </button>
          </div>
        )}

        {/* License / Demo Code Verification Form */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <label className="block text-xs font-mono font-semibold text-zinc-300">
            Verify License or Demo Code
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Enter FOUNDER2026 or PRO2026"
              className="flex-1 rounded-lg border border-zinc-800 bg-[#09090B] px-3.5 py-2.5 text-sm font-mono text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isVerifying || !code.trim()}
              className="rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isVerifying ? 'Checking…' : 'Activate'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
            <span>Quick demo test:</span>
            <button
              type="button"
              onClick={() => {
                setCode('FOUNDER2026');
                void verifyCode('FOUNDER2026');
              }}
              className="rounded border border-zinc-800 bg-[#09090B] px-2.5 py-1 font-mono text-emerald-400 hover:border-emerald-500/50 cursor-pointer"
            >
              FOUNDER2026
            </button>
            <button
              type="button"
              onClick={() => {
                setCode('PRO2026');
                void verifyCode('PRO2026');
              }}
              className="rounded border border-zinc-800 bg-[#09090B] px-2.5 py-1 font-mono text-zinc-300 hover:border-zinc-600 cursor-pointer"
            >
              PRO2026
            </button>
          </div>
        </form>

        {errorMsg && (
          <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-300">
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div className="mt-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
            {successMsg}
          </div>
        )}

        {/* Checkout Links (Ready to Swap with Dodo Payments URLs) */}
        <div className="mt-6 border-t border-zinc-800 pt-5 space-y-3">
          <div className="text-xs font-mono text-zinc-400">
            Direct Checkout (Dodo Payments Ready)
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <a
              href="https://checkout.dodopayments.com/buy/sniperradar-founding-19"
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col justify-between rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-4 hover:border-emerald-400 transition-colors"
            >
              <div className="flex items-center justify-between text-xs font-mono text-emerald-400">
                <span>Batch 1 · 2/5 left</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
              <div className="mt-2 font-display text-base font-bold text-zinc-50">
                Founding Lifetime — $19
              </div>
              <div className="mt-1 text-xs text-zinc-400">One-time · Includes BYOK</div>
            </a>

            <a
              href="https://checkout.dodopayments.com/buy/sniperradar-pro-15"
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-[#09090B] p-4 hover:border-zinc-600 transition-colors"
            >
              <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
                <span>300 pitches/mo</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
              <div className="mt-2 font-display text-base font-bold text-zinc-50">
                Pro Autopilot — $15/mo
              </div>
              <div className="mt-1 text-xs text-zinc-400">Zero API setup needed</div>
            </a>
          </div>

          <div className="flex items-center justify-between pt-2 text-[11px] text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              7-Day No-Questions Refund Guarantee
            </span>
            <span className="inline-flex items-center gap-1">
              <KeyRound className="h-3 w-3" aria-hidden="true" />
              Instant License Delivery
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
