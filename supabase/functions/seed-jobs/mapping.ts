export type YubHubJob = {
  id?: string | number | null;
  title?: string | null;
  company?: string | null;
  location?: string | null;
  description?: string | null;
  salary_min?: number | null;
  salary_max?: number | null;
  salary_currency?: string | null;
  salary_period?: string | null;
  source_url?: string | null;
  apply_url?: string | null;
  url?: string | null;
  expired_at?: number | string | null;
  city_display?: string | null;
  address_locality?: string | null;
};

export type JobListingInsert = {
  title: string;
  company: string | null;
  wage_zar: number | null;
  location: string | null;
  description: string | null;
  source_url: string | null;
  rank_id: string | null;
  route_id: string | null;
  expires_at: string | null;
  external_id: string;
};

export const YUBHUB_ATTRIBUTION = 'Data by YubHub (https://yubhub.co)';

export function truncate(value: string, maxLength: number): string {
  if (maxLength <= 0) return '';
  return value.length <= maxLength ? value : value.slice(0, maxLength).trimEnd();
}

export function stripHtml(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export function safeUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.toString();
  } catch {
    return null;
  }
}

function toNullableTrimmed(value: string | null | undefined, maxLength: number): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return truncate(trimmed, maxLength);
}

function parseZarDaily(job: YubHubJob): number | null {
  if ((job.salary_currency ?? '').toUpperCase() !== 'ZAR') return null;
  if (job.salary_period && job.salary_period.toLowerCase() !== 'day') return null;
  const raw = job.salary_min ?? job.salary_max;
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) return null;
  return Math.round(raw);
}

function epochToIso(raw: number | string | null | undefined): string | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const ms = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(ms)) return null;
  const date = new Date(ms);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function mapYubHubJobToJobListing(
  job: YubHubJob,
  options: { rankId?: string | null; attribution?: string } = {},
): JobListingInsert | null {
  const id = job.id === null || job.id === undefined ? '' : String(job.id).trim();
  const title = toNullableTrimmed(job.title, 200);
  if (!id || !title) return null;

  const attribution = options.attribution ?? YUBHUB_ATTRIBUTION;
  const cleanDescription = stripHtml(job.description ?? '');
  const descriptionBody = truncate(cleanDescription, Math.max(0, 2000 - attribution.length - 2));
  const description = descriptionBody
    ? `${descriptionBody}\n\n${attribution}`
    : truncate(attribution, 2000);

  return {
    title,
    company: toNullableTrimmed(job.company, 100),
    wage_zar: parseZarDaily(job),
    location: toNullableTrimmed(job.location ?? job.city_display ?? job.address_locality, 200),
    description,
    source_url: safeUrl(job.source_url ?? job.apply_url ?? job.url),
    rank_id: options.rankId ?? null,
    route_id: null,
    expires_at: epochToIso(job.expired_at),
    external_id: `yubhub:${id}`,
  };
}
