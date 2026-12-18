import { useCallback, useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { HowItWorksSection } from './components/HowItWorksSection';
import { LeadRadarSection } from './components/LeadRadarSection';
import { Navbar } from './components/Navbar';
import { PitchDrawer } from './components/PitchDrawer';
import { PricingSection } from './components/PricingSection';
import { UnlockModal } from './components/UnlockModal';
import type {
  FreelancerProfile,
  LeadItem,
  LicenseTier,
  RadarFeedResponse,
  SourceStatus,
} from './types/radar';

const STORAGE_KEYS = {
  profile: 'sniperradar_profile_v1',
  licenseTier: 'sniperradar_license_tier_v1',
  demoIncludedKey: 'sniperradar_demo_included_key_v1',
  byokKey: 'sniperradar_byok_gemini_key_v1',
  pitchedIds: 'sniperradar_pitched_ids_v1',
  monthlyPitchCount: 'sniperradar_monthly_pitch_count_v1',
};

const DEFAULT_PROFILE: FreelancerProfile = {
  name: '',
  coreSkill: 'Full-Stack TypeScript, Next.js & AI Integration',
  portfolioUrl: '',
  bestResult: 'Shipped a production SaaS workflow that cut client onboarding time by 40%.',
};

function readStorageJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [sources, setSources] = useState<SourceStatus[]>([]);
  const [fetchedAtMs, setFetchedAtMs] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [licenseTier, setLicenseTier] = useState<LicenseTier>(() =>
    readStorageJson<LicenseTier>(STORAGE_KEYS.licenseTier, 'free')
  );
  const [hasDemoIncludedKey, setHasDemoIncludedKey] = useState<boolean>(() =>
    readStorageJson<boolean>(STORAGE_KEYS.demoIncludedKey, false)
  );
  const [byokApiKey, setByokApiKey] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.byokKey) || '';
    } catch {
      return '';
    }
  });
  const [profile, setProfile] = useState<FreelancerProfile>(() =>
    readStorageJson<FreelancerProfile>(STORAGE_KEYS.profile, DEFAULT_PROFILE)
  );
  const [pitchedIdsArray, setPitchedIdsArray] = useState<string[]>(() =>
    readStorageJson<string[]>(STORAGE_KEYS.pitchedIds, [])
  );
  const [monthlyPitchCount, setMonthlyPitchCount] = useState<number>(() =>
    readStorageJson<number>(STORAGE_KEYS.monthlyPitchCount, 0)
  );

  const [selectedLead, setSelectedLead] = useState<LeadItem | null>(null);
  const [isUnlockOpen, setIsUnlockOpen] = useState(false);

  const fetchRadarLeads = useCallback(async (forceRefresh = false) => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const endpoint = forceRefresh ? '/api/leads?refresh=1' : '/api/leads';
      const res = await fetch(endpoint);
      if (!res.ok) {
        throw new Error(`Feed request failed (${res.status})`);
      }
      const data = (await res.json()) as RadarFeedResponse;
      setLeads(Array.isArray(data.leads) ? data.leads : []);
      setSources(Array.isArray(data.sources) ? data.sources : []);
      setFetchedAtMs(data.fetchedAtMs || Date.now());
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to reach SniperRadar aggregator. Click Refresh Radar to retry.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchRadarLeads(false);
  }, [fetchRadarLeads]);

  function handleUpdateProfile(next: FreelancerProfile) {
    setProfile(next);
    try {
      localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues
    }
  }

  function handleUpdateByokKey(nextKey: string) {
    setByokApiKey(nextKey);
    try {
      localStorage.setItem(STORAGE_KEYS.byokKey, nextKey);
    } catch {
      // Ignore storage quota issues
    }
  }

  function handleUnlockSuccess(tier: LicenseTier, demoIncludedKey: boolean) {
    setLicenseTier(tier);
    setHasDemoIncludedKey(demoIncludedKey);
    try {
      localStorage.setItem(STORAGE_KEYS.licenseTier, JSON.stringify(tier));
      localStorage.setItem(STORAGE_KEYS.demoIncludedKey, JSON.stringify(demoIncludedKey));
    } catch {
      // Ignore
    }
    setIsUnlockOpen(false);
  }

  function handleResetToFree() {
    setLicenseTier('free');
    setHasDemoIncludedKey(false);
    try {
      localStorage.setItem(STORAGE_KEYS.licenseTier, JSON.stringify('free'));
      localStorage.setItem(STORAGE_KEYS.demoIncludedKey, JSON.stringify(false));
    } catch {
      // Ignore
    }
  }

  function handleTogglePitched(leadId: string) {
    setPitchedIdsArray((prev) => {
      const exists = prev.includes(leadId);
      const next = exists ? prev.filter((id) => id !== leadId) : [...prev, leadId];
      try {
        localStorage.setItem(STORAGE_KEYS.pitchedIds, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }

  function handleIncrementMonthlyPitchCount() {
    setMonthlyPitchCount((prev) => {
      const next = prev + 1;
      try {
        localStorage.setItem(STORAGE_KEYS.monthlyPitchCount, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }

  function handleScanScroll() {
    const el = document.getElementById('radar-engine');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }

  const pitchedIds = new Set(pitchedIdsArray);

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100">
      <Navbar
        licenseTier={licenseTier}
        onOpenUnlock={() => setIsUnlockOpen(true)}
      />

      <main>
        <HeroSection
          leads={leads}
          sources={sources}
          isScanning={isLoading}
          onScanClick={handleScanScroll}
          onClaimClick={() => setIsUnlockOpen(true)}
        />

        <HowItWorksSection />

        <LeadRadarSection
          leads={leads}
          sources={sources}
          fetchedAtMs={fetchedAtMs}
          isLoading={isLoading}
          errorMsg={errorMsg}
          licenseTier={licenseTier}
          pitchedIds={pitchedIds}
          onRefresh={() => void fetchRadarLeads(true)}
          onSelectLeadForPitch={(lead) => setSelectedLead(lead)}
          onOpenUnlock={() => setIsUnlockOpen(true)}
        />

        <PricingSection
          licenseTier={licenseTier}
          onSelectLifetime={() => setIsUnlockOpen(true)}
          onSelectPro={() => setIsUnlockOpen(true)}
          onOpenUnlock={() => setIsUnlockOpen(true)}
        />
      </main>

      <Footer onOpenUnlock={() => setIsUnlockOpen(true)} />

      <PitchDrawer
        lead={selectedLead}
        profile={profile}
        onUpdateProfile={handleUpdateProfile}
        licenseTier={licenseTier}
        hasDemoIncludedKey={hasDemoIncludedKey}
        byokApiKey={byokApiKey}
        onUpdateByokApiKey={handleUpdateByokKey}
        monthlyPitchCount={monthlyPitchCount}
        onIncrementMonthlyPitchCount={handleIncrementMonthlyPitchCount}
        isPitched={selectedLead ? pitchedIds.has(selectedLead.id) : false}
        onTogglePitched={handleTogglePitched}
        onClose={() => setSelectedLead(null)}
        onOpenUnlock={() => setIsUnlockOpen(true)}
      />

      <UnlockModal
        isOpen={isUnlockOpen}
        licenseTier={licenseTier}
        onClose={() => setIsUnlockOpen(false)}
        onUnlockSuccess={handleUnlockSuccess}
        onResetToFree={handleResetToFree}
      />
    </div>
  );
}
