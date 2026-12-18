import type {
  FreelancerProfile,
  GeneratedPitchResult,
  LeadItem,
  PitchTone,
} from '../types/radar';

export function safeExternalUrl(raw: string | null | undefined, fallback = 'https://news.ycombinator.com/'): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (trimmed.startsWith('mailto:')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function formatRelativeTime(createdAtMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - createdAtMs) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export async function generatePitchViaServer(
  lead: LeadItem,
  profile: FreelancerProfile,
  tone: PitchTone
): Promise<GeneratedPitchResult> {
  const res = await fetch('/api/pitch/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lead, profile, tone }),
  });

  const data = (await res.json()) as Partial<GeneratedPitchResult> & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Server error (${res.status})`);
  }

  return {
    contactMethod: data.contactMethod || lead.extractedEmails[0] || lead.sourceUrl,
    contactUrl: safeExternalUrl(data.contactUrl, lead.sourceUrl),
    subjectLine: data.subjectLine || `Re: ${lead.title}`,
    pitch: data.pitch || '',
    hookReason: data.hookReason || 'Tailored directly to the client post.',
    modeUsed: 'server',
  };
}

export async function generatePitchViaByok(
  apiKey: string,
  lead: LeadItem,
  profile: FreelancerProfile,
  tone: PitchTone
): Promise<GeneratedPitchResult> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('Please paste your Gemini API key first to run BYOK pitches.');
  }

  const prompt = `
You are an elite B2B freelance pitch strategist. Draft a hyper-specific, zero-fluff outreach message referencing the exact stack, problem, or bounty in the lead below and tying it to the freelancer's proven result. Never use generic openers like "I hope this finds you well".

LEAD DATA:
- Source: ${lead.source}
- Title: ${lead.title}
- Company/Poster: ${lead.companyOrAuthor}
- Compensation: ${lead.compensationTag || 'Not specified'}
- Extracted Emails: ${lead.extractedEmails.join(', ') || 'None detected'}
- Source URL: ${lead.sourceUrl}
- Raw Post:
${(lead.fullText || lead.summary).slice(0, 1800)}

FREELANCER PROFILE:
- Name: ${profile.name || 'Independent Specialist'}
- Core Skill/Stack: ${profile.coreSkill || 'Full-Stack TypeScript & AI Developer'}
- Portfolio: ${profile.portfolioUrl || 'Available on request'}
- Best Past Result: ${profile.bestResult || 'Delivered production software cutting client latency by 40%.'}

REQUESTED TONE: ${tone}
Return ONLY valid JSON with keys:
"contactMethod", "contactUrl", "subjectLine", "pitch", "hookReason".
`.trim();

  const modelsToTry = ['gemini-2.5-flash', 'gemini-flash-latest'];
  let lastError = 'Failed to reach Gemini API with your BYOK key.';

  for (const model of modelsToTry) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(cleanKey)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
        },
      }),
    });

    if (res.status === 404) {
      lastError = `Model ${model} unavailable for this key.`;
      continue;
    }

    const payload = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      error?: { message?: string };
    };

    if (!res.ok) {
      throw new Error(payload.error?.message || `Gemini API error (${res.status})`);
    }

    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const parsed = JSON.parse(rawText) as Partial<GeneratedPitchResult>;

    const fallbackContactUrl =
      lead.extractedEmails.length > 0
        ? `mailto:${lead.extractedEmails[0]}?subject=${encodeURIComponent(parsed.subjectLine || lead.title)}`
        : lead.sourceUrl;

    return {
      contactMethod: parsed.contactMethod || lead.extractedEmails[0] || lead.sourceUrl,
      contactUrl: safeExternalUrl(parsed.contactUrl, fallbackContactUrl),
      subjectLine: parsed.subjectLine || `Re: ${lead.title}`,
      pitch: parsed.pitch || '',
      hookReason: parsed.hookReason || 'Tailored directly to the lead requirements.',
      modeUsed: 'byok',
    };
  }

  throw new Error(lastError);
}
