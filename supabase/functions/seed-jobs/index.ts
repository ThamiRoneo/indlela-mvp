import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.119.0';
import { mapYubHubJobToJobListing, type JobListingInsert, type YubHubJob } from './mapping.ts';

const JSON_HEADERS = { 'Content-Type': 'application/json' };

type RequestBody = {
  location?: string;
  city?: string;
  country?: string;
  keywords?: string;
  q?: string;
  limit?: number | string;
};

type YubHubSearchResponse = {
  data?: { jobs?: YubHubJob[] };
  jobs?: YubHubJob[];
};

type YubHubJobResponse = {
  data?: YubHubJob;
  job?: YubHubJob;
};

const YUBHUB_SEARCH = 'https://api.yubhub.co/search';
const YUBHUB_JOB = 'https://api.yubhub.co/stats/job';
const DEFAULT_LOCATION = 'Rustenburg';
const DEFAULT_COUNTRY = 'ZA';
const RUSTENBURG_RANK = 'Rustenburg Taxi Rank';
const JOHANNESBURG_RANK = 'Johannesburg Park Station Taxi Rank';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

function cleanString(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return trimmed || fallback;
}

function parseLimit(value: unknown, fallback = 30): number {
  const parsed = Number(value ?? fallback);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(1, Math.min(100, Math.floor(parsed)));
}

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

function searchUrl(params: { q: string; city: string; country: string }): string {
  const url = new URL(YUBHUB_SEARCH);
  url.searchParams.set('q', params.q);
  url.searchParams.set('page', '1');
  if (params.city) url.searchParams.set('city', params.city);
  if (params.country) url.searchParams.set('country', params.country);
  return url.toString();
}

serve(async (req: Request) => {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_SECRET_KEY');
  if (!supabaseUrl || !serviceKey) {
    return jsonResponse({ error: 'Supabase service credentials are not configured' }, 500);
  }

  // This function is not public. Callers must send the secret key server-to-server.
  // The secret key is injected by Supabase into the function's environment.
  // Callers must use the service_role key from the hosted project (supabase status).
  const authHeader = req.headers.get('Authorization') ?? '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice('Bearer '.length).trim() : '';
  const apiKey = req.headers.get('apikey') ?? req.headers.get('x-api-key') ?? '';
  // Accept the service role key from either the Authorization Bearer header or the apikey header.
  const keyOk = bearer === serviceKey || apiKey === serviceKey;
  if (!keyOk) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  try {
    let body: RequestBody = {};
    if (req.method === 'POST') {
      try {
        body = (await req.json()) as RequestBody;
      } catch {
        body = {};
      }
    }

    const url = new URL(req.url);
    const location = cleanString(body.location ?? body.city ?? url.searchParams.get('location') ?? url.searchParams.get('city'), DEFAULT_LOCATION);
    const country = cleanString(body.country ?? url.searchParams.get('country'), DEFAULT_COUNTRY);
    const keywords = cleanString(body.keywords ?? body.q ?? url.searchParams.get('keywords') ?? url.searchParams.get('q'), location);
    const limit = parseLimit(body.limit ?? url.searchParams.get('limit'), 30);

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const [search, ranksResult] = await Promise.all([
      fetchJson<YubHubSearchResponse>(searchUrl({ q: keywords, city: location, country })),
      supabase.from('ranks').select('id, name'),
    ]);

    const baseJobs = (search?.data?.jobs ?? search?.jobs ?? []).slice(0, limit);
    const ranks = ranksResult.data ?? [];
    const rustenburgRankId = ranks.find((r) => r.name?.toLowerCase() === RUSTENBURG_RANK.toLowerCase())?.id ?? null;
    const johannesburgRankId = ranks.find((r) => r.name?.toLowerCase() === JOHANNESBURG_RANK.toLowerCase())?.id ?? null;

    const fullJobs = await Promise.all(
      baseJobs.map(async (job) => {
        if (job.id === null || job.id === undefined || String(job.id).trim() === '') return job;
        const full = await fetchJson<YubHubJobResponse>(`${YUBHUB_JOB}/${encodeURIComponent(String(job.id).trim())}`);
        return { ...job, ...(full?.data ?? full?.job ?? {}) } as YubHubJob;
      }),
    );

    const rows: JobListingInsert[] = [];
    let skipped = 0;

    for (const job of fullJobs) {
      const jobLocation = (job.location ?? job.city_display ?? job.address_locality ?? '').toLowerCase();
      const rankId = jobLocation.includes('johannesburg')
        ? johannesburgRankId
        : jobLocation.includes('rustenburg')
          ? rustenburgRankId
          : null;
      const row = mapYubHubJobToJobListing(job, { rankId });
      if (row) {
        rows.push(row);
      } else {
        skipped += 1;
      }
    }

    if (rows.length > 0) {
      const { error } = await supabase.from('job_listings').upsert(rows, { onConflict: 'external_id' });
      if (error) return jsonResponse({ error: 'Failed to upsert job listings', details: error.message }, 500);
    }

    return jsonResponse({
      ok: true,
      source: 'YubHub',
      attribution: 'Data by YubHub (https://yubhub.co)',
      location,
      country,
      keywords,
      fetched: baseJobs.length,
      seeded: rows.length,
      skipped,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return jsonResponse({ error: 'Something went wrong. Try again.', details: message }, 500);
  }
});
