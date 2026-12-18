import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  Mail,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  FreelancerProfile,
  GeneratedPitchResult,
  LeadItem,
  LicenseTier,
  PitchTone,
} from '../types/radar';
import {
  generatePitchViaByok,
  generatePitchViaServer,
  safeExternalUrl,
} from '../utils/pitchClient';

interface PitchDrawerProps {
  lead: LeadItem | null;
  profile: FreelancerProfile;
  onUpdateProfile: (profile: FreelancerProfile) => void;
  licenseTier: LicenseTier;
  hasDemoIncludedKey: boolean;
  byokApiKey: string;
  onUpdateByokApiKey: (key: string) => void;
  monthlyPitchCount: number;
  onIncrementMonthlyPitchCount: () => void;
  isPitched: boolean;
  onTogglePitched: (leadId: string) => void;
  onClose: () => void;
  onOpenUnlock: () => void;
}

const TONES: PitchTone[] = [
  'Direct & Punchy (<100 words)',
  'Consultative Value-First',
  'Quick Question Opener',
];

export function PitchDrawer({
  lead,
  profile,
  onUpdateProfile,
  licenseTier,
  hasDemoIncludedKey,
  byokApiKey,
  onUpdateByokApiKey,
  monthlyPitchCount,
  onIncrementMonthlyPitchCount,
  isPitched,
  onTogglePitched,
  onClose,
  onOpenUnlock,
}: PitchDrawerProps) {
  const [tone, setTone] = useState<PitchTone>('Direct & Punchy (<100 words)');
  const [preferByok, setPreferByok] = useState(
    licenseTier === 'lifetime_byok' && !hasDemoIncludedKey
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<GeneratedPitchResult | null>(null);
  const [editablePitch, setEditablePitch] = useState('');
  const [editableSubject, setEditableSubject] = useState('');
  const [copied, setCopied] = useState(false);

  // Sync mode default when tier changes
  useEffect(() => {
    if (licenseTier === 'lifetime_byok' && !hasDemoIncludedKey) {
      setPreferByok(true);
    } else if (licenseTier === 'pro_autopilot') {
      setPreferByok(false);
    }
  }, [licenseTier, hasDemoIncludedKey]);

  // Reset generated output when switching leads
  useEffect(() => {
    setResult(null);
    setErrorMsg(null);
    setEditablePitch('');
    setEditableSubject('');
    setCopied(false);
  }, [lead?.id]);

  if (!lead) return null;

  const canUseServerKey =
    licenseTier === 'pro_autopilot' ||
    (licenseTier === 'lifetime_byok' && hasDemoIncludedKey);

  const canUseByok = licenseTier === 'lifetime_byok';
  const usingByokNow = preferByok && canUseByok;

  const detectedEmail = lead.extractedEmails[0] || null;
  const fallbackApplyUrl = detectedEmail
    ? `mailto:${detectedEmail}?subject=${encodeURIComponent(
        editableSubject || `Re: ${lead.title}`
      )}&body=${encodeURIComponent(editablePitch)}`
    : safeExternalUrl(lead.sourceUrl);

  async function handleGenerate() {
    if (!lead) return;
    if (licenseTier === 'free') {
      onOpenUnlock();
      return;
    }

    setIsGenerating(true);
    setErrorMsg(null);
    setCopied(false);

    try {
      let generated: GeneratedPitchResult;
      if (usingByokNow) {
        generated = await generatePitchViaByok(byokApiKey, lead, profile, tone);
      } else {
        generated = await generatePitchViaServer(lead, profile, tone);
        onIncrementMonthlyPitchCount();
      }
      setResult(generated);
      setEditableSubject(generated.subjectLine);
      setEditablePitch(generated.pitch);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to generate pitch right now.'
      );
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleCopy() {
    const fullText = editableSubject
      ? `Subject: ${editableSubject}\n\n${editablePitch}`
      : editablePitch;
    if (!fullText) return;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMsg('Clipboard copy failed. Select the text manually to copy.');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="AI Pitch and Contact Extractor"
    >
      <div className="relative flex h-full w-full max-w-xl flex-col border-l border-zinc-800 bg-[#0D0D10] text-zinc-100 shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 border-b border-zinc-800 px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-zinc-400">
              <span className="text-emerald-400 font-semibold">{lead.source}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{lead.companyOrAuthor}</span>
              {lead.compensationTag && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-300">{lead.compensationTag}</span>
                </>
              )}
            </div>
            <h2 className="mt-1 font-display text-lg font-bold text-zinc-50 leading-snug">
              {lead.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close pitch drawer"
            className="rounded-lg border border-zinc-800 p-2 text-zinc-400 hover:border-zinc-700 hover:text-zinc-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Extracted Contact Path Box */}
          <div className="rounded-xl border border-zinc-800 bg-[#111114] p-4">
            <div className="text-xs font-mono font-semibold text-zinc-400">
              Extracted Contact / Direct Path
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
              {detectedEmail ? (
                <div className="flex items-center gap-2 text-sm font-mono text-emerald-300">
                  <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{detectedEmail}</span>
                </div>
              ) : (
                <div className="text-sm text-zinc-300">
                  Apply directly on {lead.source} thread
                </div>
              )}

              <a
                href={safeExternalUrl(lead.sourceUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 hover:text-emerald-400 underline underline-offset-4"
              >
                Open Original Post
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Freelancer Profile Bar (Saved in localStorage) */}
          <div className="rounded-xl border border-zinc-800 bg-[#111114] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-semibold text-zinc-300">
                Your Freelancer Profile (Saved Locally)
              </span>
              <span className="text-[11px] font-mono text-zinc-500">
                Auto-saved in browser
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="profile-name" className="block text-xs text-zinc-400 mb-1">
                  Your Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  autoComplete="name"
                  value={profile.name}
                  onChange={(e) =>
                    onUpdateProfile({ ...profile, name: e.target.value })
                  }
                  placeholder="Alex Rivera"
                  className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="profile-portfolio" className="block text-xs text-zinc-400 mb-1">
                  Portfolio / GitHub URL
                </label>
                <input
                  id="profile-portfolio"
                  type="url"
                  autoComplete="url"
                  value={profile.portfolioUrl}
                  onChange={(e) =>
                    onUpdateProfile({ ...profile, portfolioUrl: e.target.value })
                  }
                  placeholder="https://github.com/yourhandle"
                  className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="profile-skill" className="block text-xs text-zinc-400 mb-1">
                Core Skill / Stack
              </label>
              <input
                id="profile-skill"
                type="text"
                value={profile.coreSkill}
                onChange={(e) =>
                  onUpdateProfile({ ...profile, coreSkill: e.target.value })
                }
                placeholder="Full-Stack Next.js, TypeScript & AI Developer"
                className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="profile-result" className="block text-xs text-zinc-400 mb-1">
                1-Sentence Best Past Result
              </label>
              <input
                id="profile-result"
                type="text"
                value={profile.bestResult}
                onChange={(e) =>
                  onUpdateProfile({ ...profile, bestResult: e.target.value })
                }
                placeholder="Rebuilt checkout & analytics in Next.js, lifting trial-to-paid conversion by 34%."
                className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>
          </div>

          {/* Engine Mode: Server Pro Autopilot vs BYOK */}
          <div className="rounded-xl border border-zinc-800 bg-[#111114] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-mono font-semibold text-zinc-300">
                AI Engine Mode
              </span>
              {licenseTier === 'free' ? (
                <button
                  type="button"
                  onClick={onOpenUnlock}
                  className="text-xs font-mono text-emerald-400 hover:underline cursor-pointer"
                >
                  Unlock with FOUNDER2026
                </button>
              ) : (
                <span className="text-xs font-mono text-emerald-400 tabular-nums">
                  {usingByokNow
                    ? 'BYOK Mode · Unlimited ($0)'
                    : `Included Server AI · ${monthlyPitchCount} / 300 monthly pitches`}
                </span>
              )}
            </div>

            {licenseTier === 'lifetime_byok' && canUseServerKey && (
              <div className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-[#09090B] p-1">
                <button
                  type="button"
                  onClick={() => setPreferByok(false)}
                  className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    !preferByok
                      ? 'bg-emerald-500 text-zinc-950 font-semibold'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  Demo Server Key ({monthlyPitchCount}/300)
                </button>
                <button
                  type="button"
                  onClick={() => setPreferByok(true)}
                  className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    preferByok
                      ? 'bg-emerald-500 text-zinc-950 font-semibold'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  Own Gemini Key (BYOK)
                </button>
              </div>
            )}

            {usingByokNow && (
              <form onSubmit={(e) => e.preventDefault()} className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <label
                    htmlFor="byok-gemini-key"
                    className="text-zinc-400 inline-flex items-center gap-1.5"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    Your Gemini API Key (Stored Only in Browser)
                  </label>
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-emerald-400 hover:underline"
                  >
                    Get free key
                  </a>
                </div>
                <input
                  id="byok-gemini-key"
                  type="password"
                  autoComplete="new-password"
                  value={byokApiKey}
                  onChange={(e) => onUpdateByokApiKey(e.target.value)}
                  placeholder="Paste Gemini API key (stored locally in browser)"
                  className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
                />
              </form>
            )}
          </div>

          {/* Pitch Tone Selector */}
          <div>
            <div className="text-xs font-mono font-semibold text-zinc-300 mb-2">
              Pitch Tone
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {TONES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTone(t)}
                  className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                    tone === t
                      ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                      : 'border-zinc-800 bg-[#111114] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Generate CTA */}
          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-5 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Drafting Tailored Pitch…
              </>
            ) : licenseTier === 'free' ? (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Unlock to Generate Custom AI Pitch (Demo: FOUNDER2026)
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {result ? 'Regenerate Custom Pitch' : 'Generate Custom AI Pitch'}
              </>
            )}
          </button>

          {errorMsg && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-300">
              {errorMsg}
            </div>
          )}

          {/* AI Output Section */}
          {(result || editablePitch) && (
            <div className="rounded-xl border border-emerald-500/30 bg-[#111114] p-4 space-y-4">
              {result?.hookReason && (
                <div className="text-xs text-emerald-300">
                  <span className="font-mono font-semibold">Angle: </span>
                  {result.hookReason}
                </div>
              )}

              <div>
                <label htmlFor="pitch-subject" className="block text-xs font-mono text-zinc-400 mb-1">
                  Subject Line
                </label>
                <input
                  id="pitch-subject"
                  type="text"
                  value={editableSubject}
                  onChange={(e) => setEditableSubject(e.target.value)}
                  className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="pitch-body" className="block text-xs font-mono text-zinc-400 mb-1">
                  Tailored Pitch
                </label>
                <textarea
                  id="pitch-body"
                  rows={7}
                  value={editablePitch}
                  onChange={(e) => setEditablePitch(e.target.value)}
                  className="w-full rounded-lg border border-zinc-800 bg-[#09090B] p-3 text-sm leading-relaxed text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-white transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy Pitch
                    </>
                  )}
                </button>

                <a
                  href={fallbackApplyUrl}
                  target={detectedEmail ? undefined : '_blank'}
                  rel={detectedEmail ? undefined : 'noopener noreferrer'}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 transition-colors"
                >
                  {detectedEmail ? (
                    <>
                      <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                      Open Mailto
                    </>
                  ) : (
                    <>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      Open Apply Link
                    </>
                  )}
                </a>

                <button
                  type="button"
                  onClick={() => onTogglePitched(lead.id)}
                  className={`ml-auto inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    isPitched
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-zinc-700 bg-[#09090B] text-zinc-300 hover:border-zinc-500'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {isPitched ? 'Marked as Pitched' : 'Mark as Pitched'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
