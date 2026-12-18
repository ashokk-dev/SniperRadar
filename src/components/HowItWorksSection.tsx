export function HowItWorksSection() {
  const steps = [
    {
      num: '01.',
      title: 'Live 4-Feed Aggregation',
      detail:
        'Queries Hacker News Hiring comments, GitHub open bounties, Remotive, and Arbeitnow concurrently—catching founders before jobs reach crowded aggregators.',
      outcome: 'First-mover inbox advantage',
    },
    {
      num: '02.',
      title: 'Contract Signal & Contact Extraction',
      detail:
        'Strips full-time recruiter noise, detects hourly/fixed compensation tags, and parses direct founder emails and issue threads automatically.',
      outcome: 'Zero 20% marketplace fees',
    },
    {
      num: '03.',
      title: 'One-Click Tailored Pitching',
      detail:
        'Pairs the client post with your saved stack and best past outcome to draft a concise, non-generic pitch—ready to copy or mailto in seconds.',
      outcome: 'Higher reply rate in <30 seconds',
    },
  ];

  return (
    <section
      id="how-it-works"
      className="border-b border-zinc-800/80 bg-[#09090B] py-12 sm:py-14"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-50">
              Built for Speed Over Volume
            </h2>
            <p className="mt-1.5 text-sm text-zinc-400">
              Every extra hour a hiring thread stays live adds dozens of generic applications.
            </p>
          </div>
          <span className="text-xs font-mono text-zinc-500 tabular-nums">
            3-Step Pipeline · Direct Outreach
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {steps.map((step) => (
            <div
              key={step.num}
              className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-[#111114] p-6"
            >
              <div>
                <div className="font-mono text-xs font-semibold text-emerald-400 tabular-nums">
                  {step.num}
                </div>
                <h3 className="mt-2 font-display text-lg font-semibold text-zinc-100">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{step.detail}</p>
              </div>
              <div className="mt-5 border-t border-zinc-800/80 pt-3 text-xs font-mono text-zinc-300">
                Outcome: {step.outcome}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
