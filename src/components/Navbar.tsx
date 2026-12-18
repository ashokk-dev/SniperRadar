import type { LicenseTier } from '../types/radar';

interface NavbarProps {
  licenseTier: LicenseTier;
  onOpenUnlock: () => void;
}

export function Navbar({ licenseTier, onOpenUnlock }: NavbarProps) {
  const ctaLabel =
    licenseTier === 'pro_autopilot'
      ? 'Pro Autopilot Active'
      : licenseTier === 'lifetime_byok'
        ? 'Lifetime Unlocked'
        : 'Claim $19 Access';

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#09090B]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
        <a
          href="#top"
          className="font-display text-lg font-bold tracking-tight text-zinc-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-sm"
        >
          SniperRadar
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-400"
        >
          <a
            href="#radar-engine"
            className="hover:text-zinc-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Live Radar
          </a>
          <a
            href="#how-it-works"
            className="hover:text-zinc-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            How It Works
          </a>
          <a
            href="#pricing"
            className="hover:text-zinc-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Founding Deal
          </a>
          <button
            type="button"
            onClick={onOpenUnlock}
            className="hover:text-zinc-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Verify License
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenUnlock}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
              licenseTier === 'free'
                ? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
                : 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
            }`}
          >
            {ctaLabel}
          </button>
        </div>
      </div>
    </header>
  );
}
