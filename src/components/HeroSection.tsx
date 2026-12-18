import { ArrowDownRight, ShieldCheck, Sparkles } from 'lucide-react';
import type { LeadItem, SourceStatus } from '../types/radar';

interface HeroSectionProps {
  leads: LeadItem[];
  sources: SourceStatus[];
  isScanning: boolean;
  onScanClick: () => void;
  onClaimClick: () => void;
}

export function HeroSection({
  leads,
  sources,
  isScanning,
  onScanClick,
  onClaimClick,
}: HeroSectionProps) {
  const totalLeads = leads.length;
  const contractCount = leads.filter((l) => l.isContractOrBounty).length;
  const directContactCount = leads.filter(
    (l) => l.extractedEmails.length > 0 || l.extractedUrls.length > 0
  ).length;
  const liveFeedCount = sources.filter((s) => s.status === 'live').length || 4;

  return (
    <section
      id="top"
      className="relative overflow-hidden border-b border-zinc-800/80 bg-[#09090B]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 radar-grid-bg opacity-40"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-96 w-[720px] -translate-x-1/2 rounded-full bg-emerald-500/10 blur-3xl"
      />

      <div className="relative mx-auto max-w-6xl px-4 pt-14 pb-12 sm:px-6 lg:pt-20 lg:pb-16">
        {/* Live Telemetry Indicator tied directly to active feed scanning */}
        <div className="mb-6 inline-flex items-center gap-2.5 border border-zinc-800 bg-[#111114] px-3.5 py-1.5 rounded-md text-xs font-mono tracking-tight text-zinc-300">
          <span
            className={`inline-block h-2 w-2 rounded-full bg-emerald-400 ${
              isScanning ? 'animate-ping' : 'animate-pulse'
            }`}
            aria-hidden="true"
          />
          <span className="text-emerald-400 font-semibold">
            {isScanning ? 'SCANNING FEEDS' : 'LIVE RADAR ACTIVE'}
          </span>
          <span className="text-zinc-600" aria-hidden="true">
            —
          </span>
          <span className="tabular-nums">
            {isScanning
              ? 'Querying 4 Global Startup & Bounty Feeds…'
              : `Scanning 4 Global Startup & Bounty Feeds (${liveFeedCount}/4 Live)`}
          </span>
        </div>

        <h1 className="max-w-4xl font-display text-[clamp(2.2rem,4.5vw,3.75rem)] font-bold leading-[1.08] tracking-tight text-zinc-50 text-balance">
          Land High-Paying Startup Contracts Before 200 Applicants Flood Their Inbox.
        </h1>

        <p className="mt-5 max-w-2xl text-base sm:text-lg leading-relaxed text-zinc-400">
          Stop losing 20% to Upwork fees. SniperRadar monitors Hacker News Hiring threads,
          Remotive, Arbeitnow, and GitHub Bounties in real time, filters for contract &amp;
          freelance signal, extracts direct contact paths, and drafts a tailored pitch in 1
          click.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={onScanClick}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-6 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            Scan Live Leads Free
            <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onClaimClick}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-[#111114] px-5 py-3 text-sm font-medium text-zinc-200 hover:border-zinc-500 hover:text-zinc-50 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400"
          >
            <Sparkles className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            Claim Founding Lifetime Deal ($19)
          </button>
        </div>

        {/* Real-time Trust & Proof Strip */}
        <div className="mt-10 border-t border-zinc-800/90 pt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm font-mono tabular-nums text-zinc-300">
            <span>
              <strong className="text-emerald-400 font-semibold">
                {totalLeads > 0 ? totalLeads : '—'}
              </strong>{' '}
              Active Leads Loaded
            </span>
            <span className="text-zinc-700" aria-hidden="true">
              ·
            </span>
            <span>
              <strong className="text-zinc-100 font-semibold">
                {totalLeads > 0 ? contractCount : '—'}
              </strong>{' '}
              Contract &amp; Bounty Signals
            </span>
            <span className="text-zinc-700" aria-hidden="true">
              ·
            </span>
            <span>
              <strong className="text-zinc-100 font-semibold">
                {totalLeads > 0 ? directContactCount : '—'}
              </strong>{' '}
              Direct Links &amp; Emails Extracted
            </span>
            <span className="text-zinc-700" aria-hidden="true">
              ·
            </span>
            <span className="text-zinc-300">0% Platform Commission</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
              7-Day No-Questions Refund Guarantee
            </span>
            <span className="text-zinc-700 hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span>No Login Required to Preview Live Leads</span>
          </div>
        </div>
      </div>
    </section>
  );
}
