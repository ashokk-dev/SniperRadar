import { useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ExternalLink,
  Lock,
  Mail,
  RefreshCw,
  Search,
  Zap,
} from 'lucide-react';
import type {
  LeadCategory,
  LeadItem,
  LicenseTier,
  SourceStatus,
} from '../types/radar';
import { formatRelativeTime, safeExternalUrl } from '../utils/pitchClient';

interface LeadRadarSectionProps {
  leads: LeadItem[];
  sources: SourceStatus[];
  fetchedAtMs: number | null;
  isLoading: boolean;
  errorMsg: string | null;
  licenseTier: LicenseTier;
  pitchedIds: Set<string>;
  onRefresh: () => void;
  onSelectLeadForPitch: (lead: LeadItem) => void;
  onOpenUnlock: () => void;
}

const CATEGORIES: LeadCategory[] = [
  'All',
  'Engineering',
  'Design & UI',
  'AI & Automation',
  'Bounties',
];

export function LeadRadarSection({
  leads,
  sources,
  fetchedAtMs,
  isLoading,
  errorMsg,
  licenseTier,
  pitchedIds,
  onRefresh,
  onSelectLeadForPitch,
  onOpenUnlock,
}: LeadRadarSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<LeadCategory>('All');
  const [contractOnly, setContractOnly] = useState(false);
  const [directContactOnly, setDirectContactOnly] = useState(false);
  const [alertFeedback, setAlertFeedback] = useState<string | null>(null);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      if (selectedCategory !== 'All' && lead.category !== selectedCategory) {
        return false;
      }
      if (contractOnly && !lead.isContractOrBounty) {
        return false;
      }
      if (
        directContactOnly &&
        lead.extractedEmails.length === 0 &&
        lead.extractedUrls.length === 0
      ) {
        return false;
      }
      if (q) {
        const haystack = `${lead.title} ${lead.companyOrAuthor} ${lead.summary} ${lead.source} ${lead.tags.join(' ')}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [leads, searchQuery, selectedCategory, contractOnly, directContactOnly]);

  const categoryCounts = useMemo(() => {
    const counts: Record<LeadCategory, number> = {
      All: leads.length,
      Engineering: 0,
      'Design & UI': 0,
      'AI & Automation': 0,
      Bounties: 0,
    };
    for (const lead of leads) {
      counts[lead.category] = (counts[lead.category] || 0) + 1;
    }
    return counts;
  }, [leads]);

  const isUnlocked = licenseTier !== 'free';
  const visibleUnlockedLeads = isUnlocked ? filteredLeads : filteredLeads.slice(0, 4);
  const lockedPreviewLeads = isUnlocked ? [] : filteredLeads.slice(4, 7);
  const totalLockedCount = isUnlocked ? 0 : Math.max(0, filteredLeads.length - 4);

  async function handleTestDesktopAlert() {
    if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
      setAlertFeedback('Browser notifications are not supported in this context.');
      return;
    }

    try {
      const inCrossOriginFrame = (() => {
        try {
          return window.self !== window.top;
        } catch {
          return true;
        }
      })();

      if (inCrossOriginFrame && Notification.permission === 'default') {
        setAlertFeedback(
          'Desktop alerts require opening SniperRadar in its own browser tab to grant notification permission.'
        );
        return;
      }

      let permission: NotificationPermission = Notification.permission;
      if (permission === 'default' && typeof Notification.requestPermission === 'function') {
        permission = await Promise.resolve(Notification.requestPermission());
      }

      if (permission === 'granted') {
        const sampleLead = filteredLeads[0] || leads[0];
        new Notification('SniperRadar: New Contract Signal', {
          body: sampleLead
            ? `${sampleLead.title} (${sampleLead.source}) — ${sampleLead.compensationTag || 'Direct Apply'}`
            : 'Founding Next.js Contract ($120/hr) detected on Hacker News.',
        });
        setAlertFeedback('Sample desktop alert sent.');
      } else {
        setAlertFeedback('Notification permission denied. Enable alerts in browser settings.');
      }
    } catch {
      setAlertFeedback(
        'Desktop alerts require top-level tab permission (blocked inside embedded frames).'
      );
    }
  }

  return (
    <section
      id="radar-engine"
      className="border-b border-zinc-800/80 bg-[#09090B] py-12 sm:py-16"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Section Header + Primary Actions */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-50">
              Live Lead Radar
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Real-time signals aggregated from Hacker News, GitHub Bounties, Remotive, and
              Arbeitnow.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleTestDesktopAlert}
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-[#111114] px-3.5 py-2 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-zinc-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Bell className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              Test Desktop Alert
            </button>

            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {isLoading ? 'Scanning Feeds…' : 'Refresh Radar'}
            </button>
          </div>
        </div>

        {alertFeedback && (
          <div className="mt-3 rounded-lg border border-zinc-800 bg-[#111114] px-3.5 py-2 text-xs text-zinc-300 flex items-center justify-between gap-4">
            <span>{alertFeedback}</span>
            <button
              type="button"
              onClick={() => setAlertFeedback(null)}
              className="text-zinc-500 hover:text-zinc-200 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Source Telemetry Line */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-y border-zinc-800/80 py-3 text-xs font-mono tabular-nums text-zinc-400">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {sources.map((src) => (
              <span key={src.source} className="inline-flex items-center gap-1.5">
                <span
                  className={
                    src.status === 'live' ? 'text-emerald-400' : 'text-amber-400'
                  }
                >
                  {src.source}
                </span>
                <span className="text-zinc-500">
                  ({src.count} {src.status === 'live' ? 'live' : 'cached'})
                </span>
              </span>
            ))}
          </div>
          <span className="text-zinc-500">
            {fetchedAtMs
              ? `Last synced ${formatRelativeTime(fetchedAtMs)}`
              : 'Syncing feeds…'}
          </span>
        </div>

        {/* Filter Toolbar */}
        <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search stack, role, company, or bounty..."
              aria-label="Search leads"
              className="w-full rounded-lg border border-zinc-800 bg-[#111114] py-2.5 pl-10 pr-4 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Segmented Category Filter */}
            <div
              role="group"
              aria-label="Lead categories"
              className="flex flex-wrap items-center gap-1 rounded-lg border border-zinc-800 bg-[#111114] p-1"
            >
              {CATEGORIES.map((cat) => {
                const active = selectedCategory === cat;
                const count = categoryCounts[cat];
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                      active
                        ? 'bg-emerald-500 text-zinc-950 font-semibold'
                        : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {cat}
                    {leads.length > 0 && (
                      <span
                        className={`ml-1.5 font-mono text-[11px] ${
                          active ? 'text-zinc-950/75' : 'text-zinc-500'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Functional Signal Toggles */}
            <button
              type="button"
              onClick={() => setContractOnly((v) => !v)}
              aria-pressed={contractOnly}
              className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                contractOnly
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                  : 'border-zinc-800 bg-[#111114] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Contract / Freelance Only
            </button>

            <button
              type="button"
              onClick={() => setDirectContactOnly((v) => !v)}
              aria-pressed={directContactOnly}
              className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                directContactOnly
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                  : 'border-zinc-800 bg-[#111114] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Has Direct Email / Link
            </button>
          </div>
        </div>

        {/* Error Banner */}
        {errorMsg && (
          <div className="mt-5 rounded-xl border border-rose-500/30 bg-rose-950/20 px-4 py-3 text-sm text-rose-300">
            {errorMsg}
          </div>
        )}

        {/* Loading Skeletons */}
        {isLoading && leads.length === 0 ? (
          <div className="mt-6 grid grid-cols-1 gap-4">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="animate-pulse rounded-xl border border-zinc-800 bg-[#111114] p-5"
              >
                <div className="h-3 w-48 rounded bg-zinc-800" />
                <div className="mt-3 h-5 w-3/4 rounded bg-zinc-800" />
                <div className="mt-3 h-4 w-full rounded bg-zinc-800/80" />
                <div className="mt-2 h-4 w-2/3 rounded bg-zinc-800/80" />
              </div>
            ))}
          </div>
        ) : filteredLeads.length === 0 ? (
          /* Empty State */
          <div className="mt-8 rounded-xl border border-zinc-800 bg-[#111114] p-10 text-center">
            <p className="font-display text-base font-semibold text-zinc-200">
              No leads match your current filter combination
            </p>
            <p className="mt-1.5 text-sm text-zinc-400">
              Clear your search query or disable strict toggles to inspect all live signals.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All');
                setContractOnly(false);
                setDirectContactOnly(false);
              }}
              className="mt-5 rounded-lg bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-white transition-colors cursor-pointer"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          /* Lead Feed List */
          <div className="mt-6 space-y-4">
            {visibleUnlockedLeads.map((lead) => (
              <LeadCard
                key={lead.id}
                lead={lead}
                isPitched={pitchedIds.has(lead.id)}
                onGeneratePitch={() => onSelectLeadForPitch(lead)}
              />
            ))}

            {/* Freemium Gate for Leads #5+ */}
            {!isUnlocked && totalLockedCount > 0 && (
              <div className="relative mt-6 overflow-hidden rounded-xl border border-zinc-800 bg-[#111114]">
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none space-y-4 p-4 blur-[6px] opacity-40"
                >
                  {lockedPreviewLeads.map((lead) => (
                    <LeadCard
                      key={lead.id}
                      lead={lead}
                      isPitched={false}
                      onGeneratePitch={() => {}}
                    />
                  ))}
                </div>

                <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-t from-[#09090B] via-[#09090B]/90 to-[#09090B]/70 p-6 text-center">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-700 bg-[#141418] text-emerald-400">
                    <Lock className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3 font-display text-xl font-bold text-zinc-50 tabular-nums">
                    {totalLockedCount} More Live Leads Ready to Pitch
                  </h3>
                  <p className="mt-1.5 max-w-md text-sm text-zinc-400">
                    Free visitors get 4 live leads unlocked. Claim a $19 Founding Lifetime
                    spot (BYOK) or test immediately with demo code{' '}
                    <span className="font-mono text-emerald-400">FOUNDER2026</span>.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={onOpenUnlock}
                      className="rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Unlock All {filteredLeads.length} Leads ($19)
                    </button>
                    <button
                      type="button"
                      onClick={onOpenUnlock}
                      className="rounded-lg border border-zinc-700 bg-[#141418] px-4 py-2.5 text-sm font-medium text-zinc-200 hover:border-zinc-500 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Enter Demo Code
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

interface LeadCardProps {
  lead: LeadItem;
  isPitched: boolean;
  onGeneratePitch: () => void;
}

function LeadCard({ lead, isPitched, onGeneratePitch }: LeadCardProps) {
  const safeSourceHref = safeExternalUrl(lead.sourceUrl);
  const directEmail = lead.extractedEmails[0] || null;

  return (
    <article className="rounded-xl border border-zinc-800 bg-[#111114] p-5 transition-colors hover:border-zinc-700">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          {/* Zero-pill quiet metadata line */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono tabular-nums text-zinc-400">
            <span className="font-semibold text-emerald-400">{lead.source}</span>
            <span aria-hidden="true" className="text-zinc-600">
              ·
            </span>
            <span>{formatRelativeTime(lead.createdAtMs)}</span>
            <span aria-hidden="true" className="text-zinc-600">
              ·
            </span>
            <span>{lead.category}</span>
            {lead.isContractOrBounty && (
              <>
                <span aria-hidden="true" className="text-zinc-600">
                  ·
                </span>
                <span className="text-zinc-200">Contract / Bounty</span>
              </>
            )}
            {lead.compensationTag && (
              <>
                <span aria-hidden="true" className="text-zinc-600">
                  ·
                </span>
                <span className="font-semibold text-emerald-300">
                  {lead.compensationTag}
                </span>
              </>
            )}
            {isPitched && (
              <>
                <span aria-hidden="true" className="text-zinc-600">
                  ·
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Pitched
                </span>
              </>
            )}
          </div>

          <h3 className="mt-2 font-display text-lg font-semibold text-zinc-50 leading-snug">
            {lead.title}
          </h3>

          <div className="mt-1 text-xs text-zinc-400">
            <span className="font-medium text-zinc-300">{lead.companyOrAuthor}</span>
            <span className="mx-1.5 text-zinc-600" aria-hidden="true">
              ·
            </span>
            <span>{lead.location}</span>
            {lead.tags.length > 0 && (
              <>
                <span className="mx-1.5 text-zinc-600" aria-hidden="true">
                  ·
                </span>
                <span className="text-zinc-400">{lead.tags.join(' / ')}</span>
              </>
            )}
          </div>

          <p className="mt-3 text-sm leading-relaxed text-zinc-300">{lead.summary}</p>

          {directEmail && (
            <div className="mt-3 inline-flex items-center gap-2 text-xs font-mono text-emerald-300">
              <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Direct Contact: {directEmail}</span>
            </div>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5 lg:flex-col lg:items-stretch lg:w-48 shrink-0">
          <button
            type="button"
            onClick={onGeneratePitch}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 shadow-[0_0_20px_rgba(16,185,129,0.2)] hover:bg-emerald-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
            Generate AI Pitch
          </button>

          <a
            href={safeSourceHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-[#141418] px-4 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-500 hover:text-zinc-50 transition-colors whitespace-nowrap shrink-0"
          >
            View Source / Apply
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </article>
  );
}
