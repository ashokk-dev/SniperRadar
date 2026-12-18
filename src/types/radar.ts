export type LeadSource = 'Hacker News' | 'GitHub Bounty' | 'Remotive' | 'Arbeitnow';

export type LeadCategory =
  | 'All'
  | 'Engineering'
  | 'Design & UI'
  | 'AI & Automation'
  | 'Bounties';

export type LicenseTier = 'free' | 'lifetime_byok' | 'pro_autopilot';

export type PitchTone =
  | 'Direct & Punchy (<100 words)'
  | 'Consultative Value-First'
  | 'Quick Question Opener';

export interface LeadItem {
  id: string;
  source: LeadSource;
  title: string;
  companyOrAuthor: string;
  summary: string;
  fullText: string;
  category: Exclude<LeadCategory, 'All'>;
  isContractOrBounty: boolean;
  compensationTag: string | null;
  location: string;
  extractedEmails: string[];
  extractedUrls: string[];
  sourceUrl: string;
  createdAtMs: number;
  tags: string[];
  isFallback?: boolean;
}

export interface SourceStatus {
  source: LeadSource;
  status: 'live' | 'fallback';
  count: number;
}

export interface RadarFeedResponse {
  leads: LeadItem[];
  sources: SourceStatus[];
  fetchedAtMs: number;
  cached: boolean;
}

export interface FreelancerProfile {
  name: string;
  coreSkill: string;
  portfolioUrl: string;
  bestResult: string;
}

export interface GeneratedPitchResult {
  contactMethod: string;
  contactUrl: string;
  subjectLine: string;
  pitch: string;
  hookReason: string;
  modeUsed: 'server' | 'byok';
}
