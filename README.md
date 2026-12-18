# SniperRadar

Real-time global freelance & contract lead radar with direct contact extraction and 1-click AI pitch generation, built for independent developers, designers, and creative freelancers.

## What SniperRadar Does

- **Multi-source live aggregation:** Concurrently scans 4 public startup and bounty feeds, normalizes compensation tags (`$5k` / `$5000` → `$5,000`), removes aggregator spam, strips raw markdown/URLs from summaries, and deduplicates listings by URL, upstream issue ID, and title.
- **Strict signal filtering:** Separates `Engineering`, `Design & UI`, `AI & Automation`, and `Bounties` using word-boundary classification, excludes non-English and non-tech noise, and isolates genuine employer hiring posts.
- **Direct contact extraction:** Parses emails and apply URLs directly from source posts so you can pitch founders without paying 20% marketplace fees.
- **1-Click AI pitch drawer:** Combines the lead post with your locally saved freelancer profile to generate tailored outreach in three tones (`Direct & Punchy`, `Consultative Value-First`, `Quick Question Opener`).
- **Desktop alerts & local tracking:** Includes a browser Notification test button and local pitched-lead tracking via `localStorage`.

## Live Public APIs

| Source | Endpoint | What It Monitors |
| :--- | :--- | :--- |
| **Hacker News** | `https://hn.algolia.com/api/v1/search_by_date` | Recent employer hiring & contract comments |
| **Remotive** | `https://remotive.com/api/remote-jobs` | Remote software, design, and freelance roles |
| **Arbeitnow** | `https://www.arbeitnow.com/api/job-board-api` | English-language remote/EU tech & design postings |
| **GitHub Bounties** | `https://api.github.com/search/issues?q=label:bounty+state:open` | Open paid open-source issues (filtered & deduplicated) |

If any upstream feed is temporarily rate-limited or unreachable, SniperRadar gracefully serves resilient cached/sample leads for that source without breaking the radar.

## Setup Instructions

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Copy environment template (optional):**
   ```bash
   cp .env.example .env
   ```

3. **Run in development (full-stack Express + Vite):**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

4. **Build for production:**
   ```bash
   npm run build
   npm start
   ```

## AI Pitch Modes

### BYOK Gemini Mode (Founding Lifetime)
- Users paste their own Gemini API key inside the **Generate AI Pitch** drawer.
- The key is stored **strictly in the browser's `localStorage`** and sent directly from the client to the Gemini API endpoint.
- No server database or backend `GEMINI_API_KEY` is required for BYOK users.

### Optional Express Backend Mode (Pro Autopilot)
- Add your `GEMINI_API_KEY` to `.env` (or your host's Secrets manager).
- `POST /api/pitch/generate` runs all `@google/genai` calls strictly server-side using `process.env.GEMINI_API_KEY`, keeping the server key out of the browser bundle.
- `GET /api/leads` aggregates, cleans, classifies, deduplicates, and caches (90s TTL) all 4 live feeds.
- `POST /api/license/verify` validates license/demo codes (`FOUNDER2026` / `PRO2026` for preview testing).

## Security Notes

- `.env` and `.env.*` (except `.env.example`) are excluded via `.gitignore`.
- Never commit API keys or secrets; keep `GEMINI_API_KEY` strictly in server-side environment variables.
- All extracted external URLs are validated to allow only `http:`, `https:`, and `mailto:` schemes, and all feed HTML/markdown is stripped to plain text before rendering.

## Roadmap

- **Firecrawl integration:** Expand coverage to non-API niche job boards, agency RFP pages, and startup career sites with structured extraction.
- **Webhook & email digests:** Optional instant keyword alerts via Slack, Discord, or email.
- **Saved filter presets:** Custom saved stacks and rate thresholds across sessions.
