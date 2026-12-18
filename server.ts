import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import type {
  LeadItem,
  LeadSource,
  RadarFeedResponse,
  SourceStatus,
} from './src/types/radar.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const ALLOWED_TONES = new Set([
  'Direct & Punchy (<100 words)',
  'Consultative Value-First',
  'Quick Question Opener',
]);

const DEMO_CODES = new Set(['FOUNDER2026', 'PRO2026']);

// ---------------------------------------------------------------------------
// Text, HTML & Contact Extraction Helpers
// ---------------------------------------------------------------------------

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&#x2F;/gi, '/')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    });
}

function stripHtml(raw: string | null | undefined): string {
  if (!raw) return '';
  const withNewlines = raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ');
  const stripped = withNewlines.replace(/<[^>]+>/g, ' ');
  return decodeHtmlEntities(stripped)
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function stripMarkdown(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    // Remove fenced code blocks completely if they contain noisy dumps/logs
    .replace(/```[\s\S]*?```/g, ' ')
    // Remove markdown images ![alt](url)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    // Convert markdown links [label](url) to just label
    .replace(/\[([^\]]+)\]\((?:https?:\/\/|mailto:)[^)]*\)/gi, '$1')
    // Remove heading markers (#, ##, ###)
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\s+#{2,6}\s+/g, ' ')
    // Remove bold/italic/strikethrough/inline-code markers
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,;:!?]|$)/g, '$1$2')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    // Remove stray markdown symbols & rules
    .replace(/^>\s*/gm, '')
    .replace(/^[-*_]{3,}\s*$/gm, ' ')
    .replace(/\s*---+\s*/g, ' ')
    .replace(/[#*_`]{2,}/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function stripUrlsForSummary(text: string): string {
  return text
    .replace(/https?:\/\/[^\s<>"')\]]+/gi, '')
    .replace(/\(\s*\)/g, '')
    .replace(/\s*:\s*\./g, '.')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function cleanBountyBoilerplate(text: string): string {
  return text
    .replace(/comment\s+\/?claim\b[^.\n]*/gi, '')
    .replace(/by accepting this bounty[^.\n]*\.?/gi, '')
    .replace(/\bscore:\s*\d+(?:\.\d+)?/gi, '')
    .replace(/\blanguage:\s*[a-zA-Z0-9+#._-]+/gi, '')
    .replace(/\bterms\b\s*/gi, '')
    .replace(/\blink:\s*\.?/gi, '')
    .replace(/\bupstream issue\s*\([^)]*\)/gi, '')
    .replace(/\bmaintainer confirmation\s*(?:no response)?/gi, '')
    .replace(/\bbroker fee:\s*\d+%?\.?/gi, '')
    .replace(/\s*💎\s*/g, ' ')
    .replace(/^\s*\[bounty\]\s*/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function cleanLeadTitle(rawTitle: string): string {
  let title = stripMarkdown(rawTitle)
    .replace(/^(?:\[bounty\]\s*)+/i, '')
    .replace(/^\[bounty\s+[$€£]?[\d,.]+k?\]\s*/i, '')
    // Strip duplicated mirror prefix like "owner/repo#1234 — "
    .replace(/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+#\d+\s*[—–-]\s*/, '')
    .replace(/^(?:\[bounty(?:\s+[$€£]?[\d,.]+k?)?\]\s*)+/i, '')
    .replace(/💎/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!title) {
    title = stripMarkdown(rawTitle).trim();
  }
  return title.slice(0, 120);
}

function normalizeUrlForDedup(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    u.hash = '';
    const dropParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'ref'];
    for (const p of dropParams) u.searchParams.delete(p);
    return `${u.origin}${u.pathname.replace(/\/+$/, '')}${u.search}`.toLowerCase();
  } catch {
    return rawUrl.trim().toLowerCase().replace(/\/+$/, '');
  }
}

function normalizeTitleForDedup(title: string): string {
  return title
    .toLowerCase()
    .replace(/\[bounty[^\]]*\]/gi, '')
    .replace(/[a-z0-9_.-]+\/[a-z0-9_.-]+#\d+/gi, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .slice(0, 80);
}

function extractUpstreamIssueKey(title: string, rawBody: string): string | null {
  const titleMatch = title.match(/([a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+#\d+)/);
  if (titleMatch) return titleMatch[1].toLowerCase();
  const bodyMatch = rawBody.match(/github\.com\/([a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+)\/issues\/(\d+)/i);
  if (bodyMatch) return `${bodyMatch[1]}#${bodyMatch[2]}`.toLowerCase();
  return null;
}

function safeHttpUrl(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim().replace(/[),.;]+$/, '');
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function extractEmails(text: string): string[] {
  const matches = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  const filtered = matches
    .map((e) => e.toLowerCase())
    .filter((e) => !e.endsWith('.png') && !e.endsWith('.jpg') && !e.includes('example.com'));
  return Array.from(new Set(filtered)).slice(0, 4);
}

function extractUrls(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s<>"')\]]+/gi) || [];
  const valid: string[] = [];
  for (const m of matches) {
    const safe = safeHttpUrl(m);
    if (safe) valid.push(safe);
  }
  return Array.from(new Set(valid)).slice(0, 5);
}

function parseNumericAmount(numStr: string, hasK: boolean): number {
  const cleaned = numStr.replace(/,/g, '');
  const base = Number.parseFloat(cleaned);
  if (!Number.isFinite(base) || base <= 0) return 0;
  return hasK ? base * 1000 : base;
}

function formatAmount(symbol: string, value: number, postfix = ''): string {
  const rounded = Number.isInteger(value) ? value : Number(value.toFixed(2));
  const formatted = rounded.toLocaleString('en-US', {
    maximumFractionDigits: Number.isInteger(rounded) ? 0 : 2,
  });
  return `${symbol}${formatted}${postfix}`;
}

function normalizeUnitSuffix(rawUnit: string | undefined): string {
  if (!rawUnit) return '';
  const u = rawUnit.trim().toLowerCase();
  if (u === '/hr' || u === '/hour' || u === 'hr' || u === 'hour' || u === 'per hour') return '/hr';
  if (u === '/mo' || u === '/month' || u === 'mo' || u === 'month' || u === 'per month') return '/mo';
  if (u === 'usdc') return ' USDC';
  if (u === 'usd') return ' USD';
  if (u === 'eur') return ' EUR';
  if (u === 'gbp') return ' GBP';
  return '';
}

function extractCompensation(text: string): string | null {
  if (!text) return null;

  interface Candidate {
    value: number;
    label: string;
    isRange: boolean;
  }

  const candidates: Candidate[] = [];

  // 1. Prefix currency symbol with optional range: $5000, $5k, $2,000, $110-$140/hr, $3.5k–$5k/month, €45,000–€60,000
  const prefixRegex =
    /([$€£])\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?\s?(k|K|m|M|b|B)?(?:\s?(?:[-–—]|to)\s?[$€£]?\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?\s?(k|K|m|M|b|B)?)?(?:\s?(\/hr|\/hour|\/mo|\/month|per hour|per month|hr|hour|month|USDC|USD|EUR|GBP)\b)?/gi;

  let match: RegExpExecArray | null;
  while ((match = prefixRegex.exec(text)) !== null) {
    const [raw, symbol, n1Int, n1Dec, n1Scale, n2Int, n2Dec, n2Scale, unitRaw] = match;
    const scale1 = (n1Scale || '').toLowerCase();
    const scale2 = (n2Scale || '').toLowerCase();

    // Ignore startup funding amounts ($5M, $2B, etc.)
    if (scale1 === 'm' || scale1 === 'b' || scale2 === 'm' || scale2 === 'b') continue;

    // Inspect surrounding context to ignore funding/revenue figures
    const startIdx = Math.max(0, match.index - 22);
    const endIdx = Math.min(text.length, match.index + raw.length + 18);
    const beforeCtx = text.slice(startIdx, match.index).toLowerCase();
    const afterCtx = text.slice(match.index + raw.length, endIdx).toLowerCase();
    if (/\b(raised|funding|seed|series\s+[a-e]|valuation|revenue|arr|mrr|tvl|volume|worth|bonus of)\s*$/.test(beforeCtx)) {
      continue;
    }
    if (/^\s*(million|billion|raised|funding|valuation|arr|mrr|revenue)\b/.test(afterCtx)) {
      continue;
    }

    const num1Str = n1Dec ? `${n1Int}.${n1Dec}` : n1Int;
    const val1 = parseNumericAmount(num1Str, scale1 === 'k');
    const unit = normalizeUnitSuffix(unitRaw);

    if (n2Int) {
      const num2Str = n2Dec ? `${n2Int}.${n2Dec}` : n2Int;
      const val2 = parseNumericAmount(num2Str, scale2 === 'k');
      // If someone writes "$75 - $95k", propagate k scale only when sensible
      const effectiveVal1 = !scale1 && scale2 === 'k' && val1 < 1000 ? val1 * 1000 : val1;
      const maxVal = Math.max(effectiveVal1, val2);
      if (maxVal < 15 || maxVal > 1_000_000) continue;

      const label = `${formatAmount(symbol, Math.min(effectiveVal1, val2))}–${formatAmount(symbol, maxVal, unit)}`;
      candidates.push({ value: maxVal, label, isRange: true });
    } else {
      if (val1 < 15 || val1 > 1_000_000) continue;
      // Ignore standalone "$20" or similar unless hourly/bounty/context looks like pay
      if (val1 < 50 && !unit && !/\b(bounty|pay|rate|budget|fixed|reward|fee)\b/i.test(beforeCtx + afterCtx)) {
        continue;
      }
      const label = formatAmount(symbol, val1, unit);
      candidates.push({ value: val1, label, isRange: false });
    }
  }

  // 2. Postfix currency codes: 5000 USDC, 2,000 USD, 90k EUR, 105k €
  const postfixRegex =
    /\b(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?\s?(k|K)?\s?(USDC|USD|EUR|GBP|€|\$)\b/gi;
  while ((match = postfixRegex.exec(text)) !== null) {
    const [, nInt, nDec, scale, curRaw] = match;
    const numStr = nDec ? `${nInt}.${nDec}` : nInt;
    const val = parseNumericAmount(numStr, (scale || '').toLowerCase() === 'k');
    if (val < 20 || val > 1_000_000) continue;

    const curUpper = curRaw.toUpperCase();
    const label =
      curRaw === '$'
        ? formatAmount('$', val)
        : curRaw === '€'
          ? formatAmount('€', val)
          : formatAmount('', val, ` ${curUpper}`);
    candidates.push({ value: val, label, isRange: false });
  }

  if (candidates.length === 0) return null;

  // Return the highest valid matched amount cleanly
  candidates.sort((a, b) => b.value - a.value);
  return candidates[0].label;
}

function isLikelyNonEnglish(text: string): boolean {
  if (!text) return false;
  // High CJK or Cyrillic script presence
  const cjkMatches = text.match(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g);
  if (cjkMatches && cjkMatches.length >= 6) return true;
  const cyrillicMatches = text.match(/[\u0400-\u04ff]/g);
  if (cyrillicMatches && cyrillicMatches.length >= 10) return true;

  const lower = text.toLowerCase();
  // Explicit German / non-English job-board markers
  if (
    /\(\s*(?:m\/w\/d|w\/m\/d|d\/m\/w|m\/d\/w|m\/w\/x|w\/m\/x|m\/w\/\*|gn\*?|mensch|all\s+genders\s*\(m\/w\/d\))\s*\)/i.test(
      lower
    )
  ) {
    return true;
  }
  const nonEnglishTerms = [
    /\b(für|vollzeit|teilzeit|werkstudent|werkstudentin|minijob|minijobber|ausbildung|praktikum|praktikant|konstrukteur|sachbearbeiter|entwickler|softwareentwicklung|wirtschaftsinformatiker|informationssicherheit|finanzbuchhaltung|buchhaltung|personalwesen|vertrieb|kaufmännisch|technischer\s+planer|projektleiter|kundenservice|mitarbeiter|mitarbeiterin|geschäftsführer|über\s+uns|deine\s+aufgaben|was\s+du\s+mitbringst|wir\s+suchen|unser\s+team|bewerbung|arbeitsort|gehalt|homeoffice|unbefristet|german-speaking|deutschkenntnisse|deutsch\s+und\s+englisch)\b/i,
    /\b(nous\s+recherchons|télétravail|poste\s+basé|vos\s+missions|profil\s+recherché|rémunération|cdi|cdd)\b/i,
    /\b(buscamos|requisitos|experiencia\s+en|remoto\s+españa|contrato\s+indefinido)\b/i,
  ];
  return nonEnglishTerms.some((rx) => rx.test(lower));
}

function isNonTechNoiseRole(title: string): boolean {
  return /\b(office\s+assistant|customer\s+service|patient\s+care|call\s+center|receptionist|warehouse|delivery\s+driver|inside\s+sales|cold\s+call|account\s+executive|business\s+development|bookkeeper|accountant|cpa|lawyer|attorney|paralegal|nurse|therapist|teacher|tutor|chef|barista|mechanic|electrician|plumber|civil\s+engineer|mechanical\s+engineer|flight\s+control|aerospace|photovoltaik|agrar|recruiter|hr\s+manager|human\s+resources|payroll|billing\s+specialist|payments\s+operations|content\s+reviewer|data\s+entry|copywriter)\b/i.test(
    title
  );
}

function classifyCategory(
  title: string,
  body: string,
  source: LeadSource,
  extraTags: string[] = []
): 'Engineering' | 'Design & UI' | 'AI & Automation' | 'Bounties' {
  if (source === 'GitHub Bounty') return 'Bounties';

  const titleLower = title.toLowerCase();
  const nonAiTags = extraTags.filter((t) => t !== 'AI / LLM').join(' ').toLowerCase();
  const titleAndTags = `${titleLower} ${nonAiTags}`;
  const bodySnippet = body.slice(0, 450).toLowerCase();

  // 1. Explicit Bounty signal (only strict bounty language, never "reward")
  if (/\b(bug\s+bounty|bounty\s+program|paid\s+issue|usdc\s+bounty|gitcoin|bounty:|\bbounty\b)\b/.test(titleAndTags)) {
    return 'Bounties';
  }

  // 2. Design & UI (strict word-boundary UI/UX/digital design terms; exclude mechanical/industrial/CAD)
  const isMechanicalOrNonUiDesign =
    /\b(konstrukteur|mechanical|cad|solidworks|autocad|pcb|asic|chip|circuit|hardware\s+design|interior\s+design|fashion|industrial\s+design|instructional\s+design|structural|civil|hvac|piping|electrical\s+design)\b/.test(
      titleAndTags
    );

  const designTitleRegex =
    /\b(ui\/ux|ux\/ui|ui\s+designer|ux\s+designer|product\s+designer|visual\s+designer|brand\s+designer|graphic\s+designer|web\s+designer|interaction\s+designer|motion\s+designer|design\s+engineer|design\s+system|design\s+systems|art\s+director|creative\s+director|figma|webflow|framer|ui\s+design|ux\s+design|css|interface\s+design|frontend\s+designer)\b/;

  if (!isMechanicalOrNonUiDesign && designTitleRegex.test(titleAndTags)) {
    return 'Design & UI';
  }

  // 3. AI & Automation (strictly match title & explicit automation role tags — never company boilerplate)
  const aiTitleRegex =
    /\b(ai|ai\/ml|llm|llms|openai|gemini|anthropic|claude|langchain|langgraph|llamaindex|rag|ai\s+agent|agentic|automation\s+engineer|marketing\s+automation|workflow\s+automation|machine\s+learning|ml\s+engineer|nlp|computer\s+vision|n8n|zapier|prompt\s+engineer|voice\s+ai|voiceai|deep\s+learning|pytorch|tensorflow|genai|generative\s+ai|data\s+scientist|data\s+labeling)\b/;

  if (aiTitleRegex.test(titleLower)) {
    return 'AI & Automation';
  }

  // Secondary check on body only when title is generic ("Freelancer", "Contractor", etc.)
  const isGenericTitle =
    !/\b(frontend|backend|fullstack|full-stack|embedded|network|infrastructure|devops|sre|mobile|ios|android|security|fraud|mdm|rails|wordpress)\b/.test(
      titleLower
    );

  if (
    isGenericTitle &&
    !isMechanicalOrNonUiDesign &&
    /\b(figma|webflow|framer|ui\/ux|product\s+designer|design\s+system)\b/.test(bodySnippet)
  ) {
    return 'Design & UI';
  }

  if (
    isGenericTitle &&
    /\b(rag\s+pipeline|langchain|openai\s+api|anthropic\s+api|llm\s+agents?|workflow\s+automation|n8n|zapier)\b/.test(
      bodySnippet
    )
  ) {
    return 'AI & Automation';
  }

  return 'Engineering';
}

function detectContractSignal(text: string, jobTypeHint = ''): boolean {
  const combined = `${jobTypeHint} ${text}`.toLowerCase();
  return /\b(contract|freelance|contractor|consultant|consulting|part-time|part time|fractional|hourly|per hour|bounty|project-based|retainer|1099|c2c)\b/.test(
    combined
  );
}

function extractTags(text: string): string[] {
  const keywords = [
    'TypeScript',
    'React',
    'Next.js',
    'Python',
    'Node.js',
    'Rust',
    'Go',
    'AI / LLM',
    'Figma',
    'Webflow',
    'PostgreSQL',
    'Tailwind',
    'Web3',
    'FastAPI',
    'GraphQL',
  ];
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (const kw of keywords) {
    const check = kw === 'AI / LLM' ? /\b(ai|llm|openai|gemini|anthropic)\b/ : new RegExp(`\\b${kw.replace('.', '\\.')}\\b`, 'i');
    if (check.test(lower)) {
      found.push(kw);
    }
    if (found.length >= 4) break;
  }
  return found;
}

function truncateSummary(text: string, maxLen = 210): string {
  const singleLine = text.replace(/\s+/g, ' ').trim();
  if (singleLine.length <= maxLen) return singleLine;
  const sliced = singleLine.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > maxLen * 0.65 ? sliced.slice(0, lastSpace) : sliced).trimEnd()}…`;
}

function isSpamGitHubBounty(repoName: string, title: string, body: string): boolean {
  const repoLower = repoName.toLowerCase();
  const titleLower = title.toLowerCase();
  const bodyLower = body.toLowerCase();

  const spamRepoPatterns = [
    'bounty-plaza',
    'bounty-board',
    'floky-board',
    'bounty-pipeline',
    'e2e-verify',
    'sn-monetization-runtime',
    'bounty-mirror',
    'bounty-aggregator',
    'bounty-scraper',
    'bounty-bot',
    'bounty-feed',
  ];
  if (spamRepoPatterns.some((pat) => repoLower.includes(pat))) return true;

  if (
    titleLower.includes('[radar] sn open bounty') ||
    titleLower.includes('[bounty claim]') ||
    titleLower.includes('bounty-pipeline-e2e-verify') ||
    titleLower.includes('bounty-plaza') ||
    bodyLower.includes('broker fee:') ||
    bodyLower.includes('赏金平台') ||
    bodyLower.includes('原始链接') ||
    bodyLower.includes('漏洞描述') ||
    bodyLower.includes('new sn open_bounty detected')
  ) {
    return true;
  }

  return isLikelyNonEnglish(`${title} ${body}`);
}

// ---------------------------------------------------------------------------
// Resilient Fallback Leads (used only when an external API fails/rate-limits)
// ---------------------------------------------------------------------------

function getFallbackLeadsForSource(source: LeadSource): LeadItem[] {
  const now = Date.now();
  const catalog: Record<LeadSource, LeadItem[]> = {
    'Hacker News': [
      {
        id: 'fb-hn-1',
        source: 'Hacker News',
        title: 'Founding Full-Stack Contract Engineer (Next.js + Postgres)',
        companyOrAuthor: 'Vektor Labs (YC W24)',
        summary:
          'Looking for a senior contract TypeScript / Next.js developer for a 3-month sprint building our customer analytics portal. Remote worldwide, $110-$140/hr. Email founders directly with GitHub.',
        fullText:
          'Vektor Labs (YC W24) | Remote | Contract ($110-$140/hr)\nLooking for a senior contract TypeScript / Next.js / Postgres developer for a 3-month sprint building our customer analytics portal and Stripe billing flows. Reach out directly at hiring@vektorlabs.io with 2 shipped links.',
        category: 'Engineering',
        isContractOrBounty: true,
        compensationTag: '$110-$140/hr',
        location: 'Remote (Global)',
        extractedEmails: ['hiring@vektorlabs.io'],
        extractedUrls: ['https://news.ycombinator.com/'],
        sourceUrl: 'https://news.ycombinator.com/jobs',
        createdAtMs: now - 14 * 60 * 1000,
        tags: ['TypeScript', 'Next.js', 'PostgreSQL'],
        isFallback: true,
      },
      {
        id: 'fb-hn-2',
        source: 'Hacker News',
        title: 'Freelance Product Designer (Design System + Dashboard UX)',
        companyOrAuthor: 'Kestrel FinOps',
        summary:
          'Seed-stage cloud cost startup seeking a freelance product designer in Figma to overhaul our multi-tenant dashboard and onboarding flow. 6-week contract, $6,500 fixed or hourly.',
        fullText:
          'Kestrel FinOps | Remote US/EU | Freelance Contract ($6,500)\nSeed-stage cloud cost startup seeking a freelance product designer (Figma + Tailwind familiarity) to overhaul our multi-tenant dashboard and onboarding flow. Send portfolio to design@kestrelfinops.com.',
        category: 'Design & UI',
        isContractOrBounty: true,
        compensationTag: '$6,500',
        location: 'Remote (US/EU)',
        extractedEmails: ['design@kestrelfinops.com'],
        extractedUrls: ['https://news.ycombinator.com/'],
        sourceUrl: 'https://news.ycombinator.com/jobs',
        createdAtMs: now - 42 * 60 * 1000,
        tags: ['Figma', 'Tailwind'],
        isFallback: true,
      },
    ],
    'GitHub Bounty': [
      {
        id: 'fb-gh-1',
        source: 'GitHub Bounty',
        title: 'Implement streaming SSE tool-call parser for TypeScript SDK',
        companyOrAuthor: 'open-agent-kit/sdk',
        summary:
          'Open $1,200 USDC bounty for adding resilient Server-Sent Events streaming support and unit tests to our open-source agent runtime. PRs reviewed within 24h.',
        fullText:
          'Bounty: $1,200 USDC\nWe need a clean, zero-dependency SSE parser for tool-calling chunks in our TypeScript SDK along with Vitest coverage. Comment on the issue to claim and link prior TypeScript streaming work.',
        category: 'Bounties',
        isContractOrBounty: true,
        compensationTag: '$1,200 USDC',
        location: 'Remote (Open Source)',
        extractedEmails: [],
        extractedUrls: ['https://github.com/search?q=label%3Abounty+state%3Aopen'],
        sourceUrl: 'https://github.com/search?q=label%3Abounty+state%3Aopen',
        createdAtMs: now - 27 * 60 * 1000,
        tags: ['TypeScript', 'AI / LLM'],
        isFallback: true,
      },
      {
        id: 'fb-gh-2',
        source: 'GitHub Bounty',
        title: 'Fix WebGL canvas memory leak on rapid route transitions',
        companyOrAuthor: 'canvasflow/core',
        summary:
          'Paid issue ($750 USD) to diagnose and patch texture disposal leaks in React 19 strict mode. Maintainer pays via GitHub Sponsors or invoice.',
        fullText:
          'Paid issue: $750 USD\nDiagnose and patch WebGL texture disposal leaks during rapid React 19 route transitions. Must include reproducible benchmark before/after.',
        category: 'Bounties',
        isContractOrBounty: true,
        compensationTag: '$750 USD',
        location: 'Remote (Open Source)',
        extractedEmails: [],
        extractedUrls: ['https://github.com/search?q=label%3Abounty+state%3Aopen'],
        sourceUrl: 'https://github.com/search?q=label%3Abounty+state%3Aopen',
        createdAtMs: now - 78 * 60 * 1000,
        tags: ['React', 'TypeScript'],
        isFallback: true,
      },
    ],
    Remotive: [
      {
        id: 'fb-rem-1',
        source: 'Remotive',
        title: 'Contract AI Automation Engineer (Python / RAG Pipelines)',
        companyOrAuthor: 'Northstar Ops',
        summary:
          'Building internal document extraction & CRM enrichment workflows using FastAPI and LLM structured outputs. Contract-to-retainer, $95/hr remote.',
        fullText:
          'Northstar Ops is hiring a Contract AI Automation Engineer ($95/hr, remote) to build document extraction and CRM enrichment pipelines using Python, FastAPI, and structured LLM outputs.',
        category: 'AI & Automation',
        isContractOrBounty: true,
        compensationTag: '$95/hr',
        location: 'Worldwide',
        extractedEmails: [],
        extractedUrls: ['https://remotive.com/remote-jobs/software-dev'],
        sourceUrl: 'https://remotive.com/remote-jobs/software-dev',
        createdAtMs: now - 55 * 60 * 1000,
        tags: ['Python', 'FastAPI', 'AI / LLM'],
        isFallback: true,
      },
    ],
    Arbeitnow: [
      {
        id: 'fb-arb-1',
        source: 'Arbeitnow',
        title: 'Senior Frontend Contractor (React / Design Systems)',
        companyOrAuthor: 'Helios Cloud GmbH',
        summary:
          'Remote EU-friendly freelance contract (€85/hr) helping our core product team ship an accessible telemetry table and filter builder.',
        fullText:
          'Helios Cloud GmbH is looking for a Senior Frontend Contractor (€85/hr, Remote EU) to build a high-density telemetry data grid and filter builder in React and TypeScript.',
        category: 'Engineering',
        isContractOrBounty: true,
        compensationTag: '€85/hr',
        location: 'Remote (Europe)',
        extractedEmails: [],
        extractedUrls: ['https://www.arbeitnow.com/'],
        sourceUrl: 'https://www.arbeitnow.com/',
        createdAtMs: now - 95 * 60 * 1000,
        tags: ['React', 'TypeScript', 'Tailwind'],
        isFallback: true,
      },
    ],
  };
  return catalog[source];
}

// ---------------------------------------------------------------------------
// Live Upstream Feed Fetchers
// ---------------------------------------------------------------------------

interface HNHit {
  objectID: string;
  author?: string;
  comment_text?: string;
  story_title?: string;
  story_id?: number;
  created_at_i?: number;
}

async function fetchHackerNewsLeads(): Promise<{ leads: LeadItem[]; live: boolean }> {
  try {
    // Query Algolia directly for official "Who is hiring" & freelance hiring comments
    const [hiringRes, freelanceRes] = await Promise.all([
      fetch(
        'https://hn.algolia.com/api/v1/search_by_date?tags=comment&query=%22we%20are%20hiring%22%20OR%20%22we%27re%20hiring%22%20remote&hitsPerPage=35',
        { signal: AbortSignal.timeout(7000) }
      ),
      fetch(
        'https://hn.algolia.com/api/v1/search_by_date?tags=comment&query=%22hiring%22%20%22contract%22%20remote&hitsPerPage=30',
        { signal: AbortSignal.timeout(7000) }
      ),
    ]);

    if (!hiringRes.ok && !freelanceRes.ok) {
      throw new Error(`HN HTTP ${hiringRes.status}`);
    }

    const hits: HNHit[] = [];
    if (hiringRes.ok) {
      const data = (await hiringRes.json()) as { hits?: HNHit[] };
      if (Array.isArray(data.hits)) hits.push(...data.hits);
    }
    if (freelanceRes.ok) {
      const data = (await freelanceRes.json()) as { hits?: HNHit[] };
      if (Array.isArray(data.hits)) hits.push(...data.hits);
    }

    const seen = new Set<string>();
    const leads: LeadItem[] = [];

    for (const hit of hits) {
      if (!hit.objectID || seen.has(hit.objectID)) continue;
      seen.add(hit.objectID);

      const plain = stripMarkdown(stripHtml(hit.comment_text));
      if (plain.length < 100) continue;
      if (isLikelyNonEnglish(plain)) continue;

      const lower = plain.toLowerCase();
      const storyLower = (hit.story_title || '').toLowerCase();
      const isWhoIsHiringThread =
        storyLower.includes('who is hiring') ||
        storyLower.includes('seeking freelancer');

      // Strictly exclude candidate "who wants to be hired" self-posts
      const startsWithCandidateHeader = /^(?:location|city|country|remote|timezone|relocate|stack|technologies|résumé|resume)\s*:/i.test(
        plain.trim()
      );
      const isCandidatePost =
        startsWithCandidateHeader ||
        (/\b(location:\s*[^\n]+remote:\s*(?:yes|no)|willing to relocate:|résumé\/cv:|resume\/cv:|seeking work|available for hire|looking for my next role|open to work|years of experience.*looking for)\b/.test(
          lower
        ) &&
          !/\b(we are hiring|we're hiring|is hiring|hiring a)\b/.test(lower));
      if (isCandidatePost) continue;

      // Exclude casual discussion/personal-project chatter without explicit hiring intent
      const hasPipeJobHeader =
        plain.split('\n')[0].includes('|') &&
        /\b(remote|full[- ]?time|part[- ]?time|contract|freelance|onsite|hybrid|\$|€)\b/i.test(
          plain.split('\n')[0]
        );
      const hasExplicitEmployerIntent =
        /\b(we're hiring|we are hiring|is hiring|hiring a|hiring an|hiring for|looking for a (?:senior |founding |freelance |contract |part-time )?(?:engineer|developer|designer|contractor|freelancer|architect)|seeking a (?:freelancer|contractor|designer|developer|engineer)|join our team|open roles?|send (?:your )?(?:resume|cv|portfolio|github)|email us|apply at|apply here)\b/.test(
          lower
        );

      if (!hasExplicitEmployerIntent && !(isWhoIsHiringThread && hasPipeJobHeader)) {
        continue;
      }

      // Skip personal story/anecdote comments even if they mention "apply" or "hiring"
      if (
        /^(back in \d{4}|i was invited to apply|i'm a lawyer|it's not just|i wrote a|when i applied|years ago)/i.test(
          plain.trim()
        )
      ) {
        continue;
      }

      const emails = extractEmails(plain);
      const urls = extractUrls(plain);
      const compensationTag = extractCompensation(plain);
      const isContract = detectContractSignal(plain);
      const lines = plain
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const firstLine = lines[0] || hit.story_title || 'Startup Contract Role';
      const titleParts = firstLine.split('|').map((s) => s.trim()).filter(Boolean);
      const companyOrAuthor =
        titleParts.length > 1 && titleParts[0].length <= 45 && !/^https?:/i.test(titleParts[0])
          ? titleParts[0]
          : hit.author || 'HN Poster';
      const rawTitle =
        titleParts.length > 1
          ? titleParts
              .slice(1)
              .filter((part) => !/^https?:/i.test(part))
              .slice(0, 2)
              .join(' — ')
              .slice(0, 100)
          : firstLine.slice(0, 100);
      const cleanedTitle = cleanLeadTitle(rawTitle);

      if (!cleanedTitle || isNonTechNoiseRole(cleanedTitle)) continue;

      const locationMatch = plain.match(
        /\b(remote\s*\([^)]{2,24}\)|remote|worldwide|us\/eu|nyc|san francisco|london|berlin)\b/i
      );
      const tags = extractTags(plain);
      const summaryText = stripUrlsForSummary(plain);

      leads.push({
        id: `hn-${hit.objectID}`,
        source: 'Hacker News',
        title: cleanedTitle,
        companyOrAuthor: companyOrAuthor.slice(0, 60),
        summary: truncateSummary(summaryText, 210),
        fullText: plain.slice(0, 1800),
        category: classifyCategory(cleanedTitle, plain, 'Hacker News', tags),
        isContractOrBounty: isContract,
        compensationTag,
        location: locationMatch ? locationMatch[0] : 'Remote / Startup',
        extractedEmails: emails,
        extractedUrls: urls,
        sourceUrl: `https://news.ycombinator.com/item?id=${hit.objectID}`,
        createdAtMs: hit.created_at_i ? hit.created_at_i * 1000 : Date.now(),
        tags,
      });
    }

    if (leads.length === 0) {
      return { leads: getFallbackLeadsForSource('Hacker News'), live: false };
    }
    return { leads: leads.slice(0, 14), live: true };
  } catch {
    return { leads: getFallbackLeadsForSource('Hacker News'), live: false };
  }
}

interface RemotiveJob {
  id: number;
  url: string;
  title: string;
  company_name: string;
  category?: string;
  job_type?: string;
  publication_date?: string;
  candidate_required_location?: string;
  salary?: string;
  description?: string;
}

async function fetchRemotiveLeads(): Promise<{ leads: LeadItem[]; live: boolean }> {
  try {
    const res = await fetch('https://remotive.com/api/remote-jobs?limit=35', {
      signal: AbortSignal.timeout(7000),
      headers: { Accept: 'application/json', 'User-Agent': 'SniperRadar-Aggregator/1.0' },
    });
    if (!res.ok) throw new Error(`Remotive HTTP ${res.status}`);
    const data = (await res.json()) as { jobs?: RemotiveJob[] };
    const jobs = Array.isArray(data.jobs) ? data.jobs : [];

    const leads: LeadItem[] = [];
    for (const job of jobs) {
      const rawTitle = (job.title || '').trim();
      if (!rawTitle) continue;
      if (isNonTechNoiseRole(rawTitle)) continue;

      const plain = stripMarkdown(stripHtml(job.description));
      if (isLikelyNonEnglish(`${rawTitle} ${plain.slice(0, 400)}`)) continue;

      const combined = `${rawTitle} ${job.category || ''} ${job.job_type || ''} ${plain}`;
      const emails = extractEmails(plain);
      const urls = extractUrls(plain);
      const safeUrl = safeHttpUrl(job.url) || 'https://remotive.com/';
      const rawSalary = job.salary?.trim() || '';
      const normalizedSalary = rawSalary ? extractCompensation(rawSalary) || rawSalary : null;
      const compensationTag = normalizedSalary || extractCompensation(combined);
      const isContract = detectContractSignal(combined, job.job_type || '');
      const tags = extractTags(combined);
      const summaryText = stripUrlsForSummary(plain || `${rawTitle} at ${job.company_name}`);

      leads.push({
        id: `rem-${job.id}`,
        source: 'Remotive',
        title: cleanLeadTitle(rawTitle),
        companyOrAuthor: job.company_name || 'Remote Startup',
        summary: truncateSummary(summaryText, 210),
        fullText: plain.slice(0, 1800),
        category: classifyCategory(rawTitle, plain, 'Remotive', [...tags, job.category || '']),
        isContractOrBounty: isContract,
        compensationTag: compensationTag || null,
        location: job.candidate_required_location || 'Remote',
        extractedEmails: emails,
        extractedUrls: urls.length > 0 ? urls : [safeUrl],
        sourceUrl: safeUrl,
        createdAtMs: job.publication_date ? Date.parse(job.publication_date) || Date.now() : Date.now(),
        tags,
      });
    }

    if (leads.length === 0) {
      return { leads: getFallbackLeadsForSource('Remotive'), live: false };
    }
    return { leads: leads.slice(0, 14), live: true };
  } catch {
    return { leads: getFallbackLeadsForSource('Remotive'), live: false };
  }
}

interface ArbeitnowJob {
  slug: string;
  company_name: string;
  title: string;
  description: string;
  remote: boolean;
  url: string;
  tags?: string[];
  job_types?: string[];
  location?: string;
  created_at?: number;
}

async function fetchArbeitnowLeads(): Promise<{ leads: LeadItem[]; live: boolean }> {
  try {
    const res = await fetch('https://www.arbeitnow.com/api/job-board-api', {
      signal: AbortSignal.timeout(7000),
      headers: { Accept: 'application/json', 'User-Agent': 'SniperRadar-Aggregator/1.0' },
    });
    if (!res.ok) throw new Error(`Arbeitnow HTTP ${res.status}`);
    const data = (await res.json()) as { data?: ArbeitnowJob[] };
    const items = Array.isArray(data.data) ? data.data : [];

    const leads: LeadItem[] = [];
    for (const item of items) {
      const rawTitle = (item.title || '').trim();
      if (!rawTitle) continue;
      if (isNonTechNoiseRole(rawTitle)) continue;

      const plain = stripMarkdown(stripHtml(item.description));
      // Filter out German and non-English listings cleanly
      if (isLikelyNonEnglish(`${rawTitle} ${plain.slice(0, 500)}`)) continue;

      const jobTypeHint = (item.job_types || []).join(' ');
      const itemTags = Array.isArray(item.tags) ? item.tags : [];
      const combined = `${rawTitle} ${jobTypeHint} ${itemTags.join(' ')} ${plain}`;

      // Keep listings relevant to tech, software, product, design, or AI
      const isTechOrDesign =
        /\b(engineer|developer|designer|ui|ux|figma|webflow|framer|frontend|backend|fullstack|full-stack|devops|cloud|data|software|product|ai|ml|automation|qa|security|mobile|ios|android|web|react|typescript|python|golang|rust|node)\b/i.test(
          `${rawTitle} ${itemTags.join(' ')}`
        );
      if (!isTechOrDesign) continue;

      const emails = extractEmails(plain);
      const urls = extractUrls(plain);
      const safeUrl = safeHttpUrl(item.url) || 'https://www.arbeitnow.com/';
      const isContract = detectContractSignal(combined, jobTypeHint);
      const compensationTag = extractCompensation(`${rawTitle} ${plain}`);
      const tags = extractTags(combined);
      const summaryText = stripUrlsForSummary(plain || rawTitle);

      leads.push({
        id: `arb-${item.slug}`,
        source: 'Arbeitnow',
        title: cleanLeadTitle(rawTitle),
        companyOrAuthor: item.company_name || 'Hiring Company',
        summary: truncateSummary(summaryText, 210),
        fullText: plain.slice(0, 1800),
        category: classifyCategory(rawTitle, plain, 'Arbeitnow', [...tags, ...itemTags]),
        isContractOrBounty: isContract,
        compensationTag,
        location: item.remote ? `Remote · ${item.location || 'EU/Global'}` : item.location || 'Europe',
        extractedEmails: emails,
        extractedUrls: urls.length > 0 ? urls : [safeUrl],
        sourceUrl: safeUrl,
        createdAtMs: item.created_at ? item.created_at * 1000 : Date.now(),
        tags,
      });

      if (leads.length >= 12) break;
    }

    if (leads.length === 0) {
      return { leads: getFallbackLeadsForSource('Arbeitnow'), live: false };
    }
    return { leads, live: true };
  } catch {
    return { leads: getFallbackLeadsForSource('Arbeitnow'), live: false };
  }
}

interface GitHubIssue {
  id: number;
  html_url: string;
  title: string;
  body?: string | null;
  created_at?: string;
  repository_url?: string;
  user?: { login?: string };
  labels?: Array<{ name?: string }>;
}

async function fetchGitHubBountyLeads(): Promise<{ leads: LeadItem[]; live: boolean }> {
  try {
    const res = await fetch(
      'https://api.github.com/search/issues?q=label:bounty+state:open&sort=created&order=desc&per_page=40',
      {
        signal: AbortSignal.timeout(7000),
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'SniperRadar-Aggregator/1.0',
        },
      }
    );
    if (!res.ok) throw new Error(`GitHub HTTP ${res.status}`);
    const data = (await res.json()) as { items?: GitHubIssue[] };
    const items = Array.isArray(data.items) ? data.items : [];

    const seenUpstreamIssues = new Set<string>();
    const leads: LeadItem[] = [];

    for (const issue of items) {
      const rawBody = issue.body || '';
      const rawTitle = issue.title || '';
      const repoName = issue.repository_url
        ? issue.repository_url.replace('https://api.github.com/repos/', '')
        : issue.user?.login || 'Open Source Repo';

      // Filter out low-quality mirror/aggregator spam repos & non-English templates
      if (isSpamGitHubBounty(repoName, rawTitle, rawBody)) continue;

      const upstreamKey = extractUpstreamIssueKey(rawTitle, rawBody);
      if (upstreamKey) {
        if (seenUpstreamIssues.has(upstreamKey)) continue;
        seenUpstreamIssues.add(upstreamKey);
      }

      const plainRaw = stripHtml(rawBody);
      const emails = extractEmails(plainRaw);
      const urls = extractUrls(plainRaw);
      const safeUrl = safeHttpUrl(issue.html_url) || 'https://github.com/';

      // Extract compensation from raw title + raw body BEFORE stripping markdown/URLs
      const compensationTag =
        extractCompensation(`${rawTitle} ${plainRaw}`) || 'Open Bounty';

      // Clean title and summary for readable plain-English display
      const cleanedTitle = cleanLeadTitle(rawTitle) || 'Open Paid GitHub Issue';
      const cleanedBody = cleanBountyBoilerplate(
        stripUrlsForSummary(stripMarkdown(plainRaw))
      );
      const summary = truncateSummary(
        cleanedBody || `Open bounty issue on ${repoName}.`,
        210
      );

      const tags = extractTags(`${rawTitle} ${plainRaw}`);

      leads.push({
        id: `gh-${issue.id}`,
        source: 'GitHub Bounty',
        title: cleanedTitle,
        companyOrAuthor: repoName,
        summary,
        fullText: stripMarkdown(plainRaw).slice(0, 1800) || cleanedTitle,
        category: 'Bounties',
        isContractOrBounty: true,
        compensationTag,
        location: 'Remote (Open Source)',
        extractedEmails: emails,
        extractedUrls: urls.length > 0 ? urls : [safeUrl],
        sourceUrl: safeUrl,
        createdAtMs: issue.created_at ? Date.parse(issue.created_at) || Date.now() : Date.now(),
        tags,
      });

      if (leads.length >= 12) break;
    }

    if (leads.length === 0) {
      return { leads: getFallbackLeadsForSource('GitHub Bounty'), live: false };
    }
    return { leads, live: true };
  } catch {
    return { leads: getFallbackLeadsForSource('GitHub Bounty'), live: false };
  }
}

// ---------------------------------------------------------------------------
// In-Memory Feed Cache (90s TTL) & Global Deduplication
// ---------------------------------------------------------------------------

let cachedFeed: RadarFeedResponse | null = null;
const CACHE_TTL_MS = 90_000;

function deduplicateLeads(leads: LeadItem[]): LeadItem[] {
  const seenUrls = new Set<string>();
  const seenTitles = new Set<string>();
  const unique: LeadItem[] = [];

  for (const lead of leads) {
    const normUrl = normalizeUrlForDedup(lead.sourceUrl);
    const normTitle = normalizeTitleForDedup(lead.title);

    if (normUrl && seenUrls.has(normUrl)) continue;
    if (normTitle.length >= 12 && seenTitles.has(normTitle)) continue;

    if (normUrl) seenUrls.add(normUrl);
    if (normTitle.length >= 12) seenTitles.add(normTitle);
    unique.push(lead);
  }
  return unique;
}

async function aggregateAllFeeds(forceRefresh: boolean): Promise<RadarFeedResponse> {
  if (!forceRefresh && cachedFeed && Date.now() - cachedFeed.fetchedAtMs < CACHE_TTL_MS) {
    return { ...cachedFeed, cached: true };
  }

  const [hn, gh, rem, arb] = await Promise.all([
    fetchHackerNewsLeads(),
    fetchGitHubBountyLeads(),
    fetchRemotiveLeads(),
    fetchArbeitnowLeads(),
  ]);

  const combined = [...hn.leads, ...gh.leads, ...rem.leads, ...arb.leads];

  // Prioritize actionable contract/bounty & direct-contact signals while sorting newest first
  combined.sort((a, b) => {
    const scoreA =
      (a.isContractOrBounty ? 2 : 0) +
      (a.extractedEmails.length > 0 ? 2 : 0) +
      (a.compensationTag && a.compensationTag !== 'Open Bounty' ? 1 : 0);
    const scoreB =
      (b.isContractOrBounty ? 2 : 0) +
      (b.extractedEmails.length > 0 ? 2 : 0) +
      (b.compensationTag && b.compensationTag !== 'Open Bounty' ? 1 : 0);
    if (scoreB !== scoreA) return scoreB - scoreA;
    return b.createdAtMs - a.createdAtMs;
  });

  const deduped = deduplicateLeads(combined);

  const countFor = (source: LeadSource) => deduped.filter((l) => l.source === source).length;

  const sources: SourceStatus[] = [
    { source: 'Hacker News', status: hn.live ? 'live' : 'fallback', count: countFor('Hacker News') },
    { source: 'GitHub Bounty', status: gh.live ? 'live' : 'fallback', count: countFor('GitHub Bounty') },
    { source: 'Remotive', status: rem.live ? 'live' : 'fallback', count: countFor('Remotive') },
    { source: 'Arbeitnow', status: arb.live ? 'live' : 'fallback', count: countFor('Arbeitnow') },
  ];

  const result: RadarFeedResponse = {
    leads: deduped,
    sources,
    fetchedAtMs: Date.now(),
    cached: false,
  };

  cachedFeed = result;
  return result;
}

// ---------------------------------------------------------------------------
// Express App & API Routes
// ---------------------------------------------------------------------------

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/favicon.ico', (_req: Request, res: Response) => {
    res.status(204).end();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, timestamp: Date.now() });
  });

  app.get('/api/leads', async (req: Request, res: Response) => {
    try {
      const forceRefresh = req.query.refresh === '1';
      const feed = await aggregateAllFeeds(forceRefresh);
      res.json(feed);
    } catch (err) {
      console.error('Lead aggregation error:', err);
      res.status(500).json({ error: 'Failed to aggregate live leads.' });
    }
  });

  app.post('/api/license/verify', (req: Request, res: Response) => {
    const rawCode = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    if (!rawCode) {
      res.status(400).json({ valid: false, error: 'Please enter a license or demo code.' });
      return;
    }
    if (DEMO_CODES.has(rawCode)) {
      const tier = rawCode === 'PRO2026' ? 'pro_autopilot' : 'lifetime_byok';
      res.json({
        valid: true,
        tier,
        demoIncludedKey: true,
        message:
          tier === 'pro_autopilot'
            ? 'Pro Autopilot unlocked with 300 monthly server-side AI pitches.'
            : 'Founding Lifetime unlocked (including built-in demo AI access or BYOK mode).',
      });
      return;
    }
    res.status(400).json({
      valid: false,
      error: 'Invalid license code. Use demo code FOUNDER2026 or PRO2026 to test.',
    });
  });

  app.post('/api/pitch/generate', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        lead?: {
          title?: string;
          companyOrAuthor?: string;
          source?: string;
          summary?: string;
          fullText?: string;
          extractedEmails?: string[];
          extractedUrls?: string[];
          sourceUrl?: string;
          compensationTag?: string | null;
        };
        profile?: {
          name?: string;
          coreSkill?: string;
          portfolioUrl?: string;
          bestResult?: string;
        };
        tone?: string;
      };

      if (!body?.lead || typeof body.lead.title !== 'string') {
        res.status(400).json({ error: 'Valid lead payload is required.' });
        return;
      }

      const tone =
        typeof body.tone === 'string' && ALLOWED_TONES.has(body.tone)
          ? body.tone
          : 'Direct & Punchy (<100 words)';

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(503).json({
          error:
            'Server Gemini API key is not configured. Switch to Lifetime BYOK mode to paste your own Gemini key, or configure GEMINI_API_KEY in Secrets.',
        });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const leadTitle = body.lead.title.slice(0, 200);
      const company = (body.lead.companyOrAuthor || 'Hiring Team').slice(0, 120);
      const source = (body.lead.source || 'Lead Feed').slice(0, 60);
      const leadBody = (body.lead.fullText || body.lead.summary || '').slice(0, 1800);
      const emails = Array.isArray(body.lead.extractedEmails)
        ? body.lead.extractedEmails.slice(0, 3).join(', ')
        : '';
      const urls = Array.isArray(body.lead.extractedUrls)
        ? body.lead.extractedUrls.slice(0, 3).join(', ')
        : '';
      const sourceUrl = safeHttpUrl(body.lead.sourceUrl) || '';

      const freelancerName = (body.profile?.name || 'Independent Specialist').slice(0, 80);
      const coreSkill = (
        body.profile?.coreSkill || 'Full-Stack TypeScript, React & AI Integration'
      ).slice(0, 160);
      const portfolioUrl = (body.profile?.portfolioUrl || '').slice(0, 200);
      const bestResult = (
        body.profile?.bestResult ||
        'Shipped production SaaS features that cut onboarding time by 40%.'
      ).slice(0, 300);

      const systemInstruction =
        'You are an elite B2B freelance pitch strategist. Draft hyper-specific, zero-fluff outreach emails/DMs that reference the exact technical stack, product problem, or bounty details from the lead post and tie them directly to the freelancer’s proven result. Never use generic phrases like "I hope this email finds you well" or "I am excited to apply".';

      const prompt = `
Analyze this live lead and draft a tailored outreach pitch.

LEAD DATA:
- Source: ${source}
- Title: ${leadTitle}
- Company/Poster: ${company}
- Compensation/Budget: ${body.lead.compensationTag || 'Not specified'}
- Extracted Emails: ${emails || 'None detected'}
- Extracted URLs: ${urls || 'None detected'}
- Direct Source URL: ${sourceUrl}
- Raw Post Content:
${leadBody}

FREELANCER PROFILE:
- Name: ${freelancerName}
- Core Skill/Stack: ${coreSkill}
- Portfolio/GitHub: ${portfolioUrl || 'Available on request'}
- Best Past Result: ${bestResult}

REQUESTED TONE: ${tone}
- If "Direct & Punchy (<100 words)": Keep the pitch strictly under 95 words, lead with proof, end with a 1-line CTA.
- If "Consultative Value-First": Open with a sharp architectural/UX observation specific to their post, cite the freelancer's proof, propose a 15-min scoping call.
- If "Quick Question Opener": 2-3 sentences max starting with a smart technical/scoping question that invites an immediate reply.

Return structured JSON with:
1. contactMethod: The single best contact path (e.g., exact email address if found, GitHub issue comment, or direct apply link).
2. contactUrl: A valid mailto: link (if email found) or https:// URL to apply.
3. subjectLine: A crisp, non-spammy subject line (5-9 words).
4. pitch: The complete ready-to-send pitch message signed with the freelancer's name.
5. hookReason: One short sentence explaining the specific angle chosen from the lead.
`.trim();

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              contactMethod: { type: Type.STRING },
              contactUrl: { type: Type.STRING },
              subjectLine: { type: Type.STRING },
              pitch: { type: Type.STRING },
              hookReason: { type: Type.STRING },
            },
            required: ['contactMethod', 'contactUrl', 'subjectLine', 'pitch', 'hookReason'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        contactMethod?: string;
        contactUrl?: string;
        subjectLine?: string;
        pitch?: string;
        hookReason?: string;
      };

      const safeContactUrl =
        parsed.contactUrl?.startsWith('mailto:')
          ? parsed.contactUrl
          : safeHttpUrl(parsed.contactUrl) || sourceUrl;

      res.json({
        contactMethod: parsed.contactMethod || emails || sourceUrl,
        contactUrl: safeContactUrl,
        subjectLine: parsed.subjectLine || `Re: ${leadTitle}`,
        pitch: parsed.pitch || '',
        hookReason: parsed.hookReason || 'Tailored directly to post requirements.',
        modeUsed: 'server',
      });
    } catch (err) {
      console.error('Server pitch generation error:', err);
      const message =
        err instanceof Error ? err.message : 'Failed to generate AI pitch on server.';
      res.status(500).json({ error: message });
    }
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SniperRadar server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SniperRadar server:', err);
  process.exit(1);
});
