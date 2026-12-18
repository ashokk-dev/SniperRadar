import { Check, Lock, Sparkles } from 'lucide-react';
import type { LicenseTier } from '../types/radar';

interface PricingSectionProps {
  licenseTier: LicenseTier;
  onSelectLifetime: () => void;
  onSelectPro: () => void;
  onOpenUnlock: () => void;
}

export function PricingSection({
  licenseTier,
  onSelectLifetime,
  onSelectPro,
  onOpenUnlock,
}: PricingSectionProps) {
  const totalCap = 25;
  const claimedCount = 3; // Batch 1: 3 claimed, 2 of 5 spots left
  const progressPct = Math.round((claimedCount / totalCap) * 100);

  return (
    <section id="pricing" className="border-b border-zinc-800/80 bg-[#09090B] py-14 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-50">
            Founding Lifetime Ladder vs. Pro Autopilot
          </h2>
          <p className="mt-2 text-sm sm:text-base text-zinc-400">
            Lifetime access is strictly capped at 25 founding seats. Once Batch 3 fills,
            Lifetime closes permanently and only the monthly plan remains.
          </p>
        </div>

        {/* 25-Spot Founding Lifetime Cap Progress Bar */}
        <div className="mt-8 rounded-xl border border-zinc-800 bg-[#111114] p-5 sm:p-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="font-display text-base font-semibold text-zinc-100">
                25-Spot Founding Lifetime Cap
              </span>
              <span className="ml-3 font-mono text-xs text-emerald-400 tabular-nums">
                Batch 1 Active · 2 of 5 spots left at $19 — jumps to $29 next
              </span>
            </div>
            <span className="font-mono text-xs text-zinc-400 tabular-nums">
              {claimedCount} / {totalCap} Claimed
            </span>
          </div>

          <div
            className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-zinc-800"
            role="progressbar"
            aria-valuenow={claimedCount}
            aria-valuemin={0}
            aria-valuemax={totalCap}
          >
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* 3-Batch Honest Ladder */}
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/5 p-4">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="font-semibold text-emerald-400">Batch 1 · Alpha</span>
                <span className="text-emerald-300 tabular-nums">2 of 5 left</span>
              </div>
              <div className="mt-2 font-display text-2xl font-bold text-zinc-50 tabular-nums">
                $19 <span className="text-xs font-normal text-zinc-400">One-Time</span>
              </div>
              <p className="mt-1 text-xs text-zinc-400">Active right now</p>
            </div>

            <div className="rounded-lg border border-zinc-800 bg-[#0D0D10] p-4 opacity-75">
              <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
                <span>Batch 2 · Early</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Lock className="h-3 w-3" aria-hidden="true" /> 10 spots
                </span>
              </div>
              <div className="mt-2 font-display text-2xl font-bold text-zinc-300 tabular-nums">
                $29 <span className="text-xs font-normal text-zinc-500">One-Time</span>
              </div>
              <p className="mt-1 text-xs text-zinc-500">Unlocks after Batch 1 fills</p>
            </div>

            <div className="rounded-lg border border-zinc-800 bg-[#0D0D10] p-4 opacity-60">
              <div className="flex items-center justify-between text-xs font-mono text-zinc-500">
                <span>Batch 3 · Final</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Lock className="h-3 w-3" aria-hidden="true" /> 10 spots
                </span>
              </div>
              <div className="mt-2 font-display text-2xl font-bold text-zinc-400 tabular-nums">
                $39 <span className="text-xs font-normal text-zinc-500">One-Time</span>
              </div>
              <p className="mt-1 text-xs text-zinc-500">Final lifetime batch</p>
            </div>
          </div>
        </div>

        {/* Plan Comparison Cards */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Founding Lifetime BYOK */}
          <div className="flex flex-col justify-between rounded-xl border border-emerald-500/40 bg-[#111114] p-6 sm:p-8">
            <div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-xs font-mono font-semibold text-emerald-400">
                  For Independent Builders · BYOK
                </span>
                <span className="text-xs font-mono text-zinc-400 tabular-nums">
                  2 of 5 spots at $19
                </span>
              </div>
              <h3 className="mt-2 font-display text-2xl font-bold text-zinc-50">
                Founding Lifetime (BYOK)
              </h3>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-display text-4xl font-bold text-zinc-50 tabular-nums">
                  $19
                </span>
                <span className="text-sm text-zinc-400">one-time payment</span>
              </div>
              <p className="mt-3 text-sm text-zinc-400 leading-relaxed">
                Full lifetime access to all 4 live feeds, contract-only filtering, direct email
                extraction, and unlimited $0-cost AI pitches using your own free Gemini API key
                stored strictly in browser localStorage.
              </p>

              <ul className="mt-6 space-y-2.5 text-sm text-zinc-300">
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  Unlimited live leads across Hacker News, GitHub, Remotive &amp; Arbeitnow
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  Contract-only &amp; direct email extraction filters unlocked permanently
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  BYOK Gemini key runs client-side from your browser ($0 recurring fee)
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  7-day no-questions refund guarantee
                </li>
              </ul>
            </div>

            <div className="mt-8 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onSelectLifetime}
                className="w-full rounded-lg bg-emerald-500 px-5 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 transition-colors cursor-pointer"
              >
                {licenseTier === 'lifetime_byok'
                  ? 'Founding Lifetime Active'
                  : 'Claim Batch 1 Lifetime — $19'}
              </button>
              <button
                type="button"
                onClick={onOpenUnlock}
                className="w-full rounded-lg border border-zinc-800 px-4 py-2 text-xs font-mono text-zinc-400 hover:border-zinc-700 hover:text-zinc-200 transition-colors cursor-pointer"
              >
                Test immediately with code FOUNDER2026
              </button>
            </div>
          </div>

          {/* Pro Autopilot Monthly */}
          <div className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-[#111114] p-6 sm:p-8">
            <div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-xs font-mono font-semibold text-zinc-300">
                  Zero Setup — No API Key Needed
                </span>
                <span className="text-xs font-mono text-zinc-500 tabular-nums">
                  300 pitches / mo
                </span>
              </div>
              <h3 className="mt-2 font-display text-2xl font-bold text-zinc-50">
                Pro Autopilot
              </h3>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-display text-4xl font-bold text-zinc-50 tabular-nums">
                  $15
                </span>
                <span className="text-sm text-zinc-400">/ month</span>
              </div>
              <p className="mt-3 text-sm text-zinc-400 leading-relaxed">
                Zero configuration. Includes 300 built-in AI pitches per month powered by our
                server-side Gemini engine, instant desktop keyword alerts, and saved pitch
                tracking.
              </p>

              <ul className="mt-6 space-y-2.5 text-sm text-zinc-300">
                <li className="flex items-start gap-2.5">
                  <Sparkles className="mt-0.5 h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  300 built-in AI pitches / month (server-side Gemini, no API key required)
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  Instant browser desktop alerts for matching contract keywords
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  All 4 live feeds, full contact extraction &amp; pitched tracker
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  Cancel anytime · 7-day refund guarantee
                </li>
              </ul>
            </div>

            <div className="mt-8 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onSelectPro}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-100 px-5 py-3 text-sm font-semibold text-zinc-950 hover:bg-white transition-colors cursor-pointer"
              >
                {licenseTier === 'pro_autopilot'
                  ? 'Pro Autopilot Active'
                  : 'Start Pro Autopilot — $15/mo'}
              </button>
              <button
                type="button"
                onClick={onOpenUnlock}
                className="w-full rounded-lg border border-zinc-800 px-4 py-2 text-xs font-mono text-zinc-400 hover:border-zinc-700 hover:text-zinc-200 transition-colors cursor-pointer"
              >
                Test immediately with code PRO2026
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
