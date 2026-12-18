export function Footer({ onOpenUnlock }: { onOpenUnlock: () => void }) {
  return (
    <footer className="bg-[#09090B] py-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <div className="font-display text-base font-bold text-zinc-100">
            SniperRadar
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            Direct freelance &amp; startup contract discovery across Hacker News, GitHub,
            Remotive, and Arbeitnow.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs text-zinc-400">
          <a href="#radar-engine" className="hover:text-zinc-100 transition-colors">
            Live Radar
          </a>
          <a href="#how-it-works" className="hover:text-zinc-100 transition-colors">
            How It Works
          </a>
          <a href="#pricing" className="hover:text-zinc-100 transition-colors">
            Founding Deal
          </a>
          <button
            type="button"
            onClick={onOpenUnlock}
            className="hover:text-zinc-100 transition-colors cursor-pointer"
          >
            Verify License
          </button>
          <span className="text-zinc-600">© {new Date().getFullYear()} SniperRadar</span>
        </div>
      </div>
    </footer>
  );
}
