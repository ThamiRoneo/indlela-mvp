import '@supabase/functions-js/edge-runtime.d.ts';
import { withSupabase } from '@supabase/server';
import { overpassQuery, parseNumber, toCandidates, type OsmElement, type RankRecord } from './nearest.ts';

const JSON_HEADERS = { 'Content-Type': 'application/json' };
const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
const FALLBACK_RANK_NAME = 'Rustenburg Taxi Rank';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

async function readBody(req: Request): Promise<Record<string, unknown>> {
  if (req.method !== 'POST' && req.method !== 'PUT') return {};
  try {
    return (await req.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'GET' && req.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed' }, 405);
    }

    const url = new URL(req.url);
    const body = await readBody(req);

    const latRaw = body.lat ?? body.latitude ?? url.searchParams.get('lat') ?? url.searchParams.get('latitude');
    const lonRaw = body.lon ?? body.lng ?? body.longitude ?? url.searchParams.get('lon') ?? url.searchParams.get('lng') ?? url.searchParams.get('longitude');

    const lat = Number(latRaw);
    const lon = Number(lonRaw);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      return jsonResponse({ error: 'Valid lat/lon are required. lat must be [-90,90], lon must be [-180,180].' }, 400);
    }

    const radiusM = parseNumber(body.radius_m ?? body.radius ?? url.searchParams.get('radius_m') ?? url.searchParams.get('radius'), 5000, 100, 20000);
    const limit = parseNumber(body.limit ?? url.searchParams.get('limit'), 5, 1, 20);

    const { data: ranksData, error: ranksError } = await ctx.supabaseAdmin
      .from('ranks')
      .select('id, name, city, province');
    if (ranksError) {
      return jsonResponse({ error: 'Failed to read ranks', details: ranksError.message }, 500);
    }
    const ranks = (ranksData ?? []) as RankRecord[];

    let osmElements: OsmElement[] = [];
    let overpassError: string | null = null;
    try {
      const response = await fetch(OVERPASS_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
          'User-Agent': 'Indlela/1.0 (+https://indlela.example)',
        },
        body: `data=${encodeURIComponent(overpassQuery(lat, lon, radiusM))}`,
        signal: AbortSignal.timeout(15000),
      });

      if (response.ok) {
        const json = (await response.json()) as { elements?: OsmElement[] };
        osmElements = json.elements ?? [];
      } else {
        overpassError = `Overpass returned HTTP ${response.status}`;
      }
    } catch (err) {
      overpassError = err instanceof Error ? err.message : 'Overpass request failed';
    }

    const candidates = toCandidates(osmElements, lat, lon, ranks, limit);

    const fallbackRank = ranks.find((r) => r.name.toLowerCase() === FALLBACK_RANK_NAME.toLowerCase()) ?? ranks[0] ?? null;
    const fallback = fallbackRank
      ? {
          id: fallbackRank.id,
          name: fallbackRank.name,
          city: fallbackRank.city ?? null,
          province: fallbackRank.province ?? null,
          source: 'database' as const,
          rank_id: fallbackRank.id,
          distance_m: null,
        }
      : null;

    const nearest = candidates[0] ?? fallback;
    const nearestRankId = candidates[0]?.rank_id ?? fallback?.rank_id ?? null;

    return jsonResponse({
      ok: true,
      source: candidates.length > 0 ? 'openstreetmap' : 'database-fallback',
      query: { lat, lon, radius_m: radiusM, limit },
      nearest_rank: nearest,
      nearest_rank_id: nearestRankId,
      candidates,
      fallback_rank: fallback,
      overpass_error: overpassError,
      attribution: 'Contains information from OpenStreetMap contributors, ODbL.',
    });
  }),
};
