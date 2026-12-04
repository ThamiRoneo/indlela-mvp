export type OsmElement = {
  type: 'node' | 'way' | 'relation' | string;
  id: number | string;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string>;
};

export type RankRecord = {
  id: string;
  name: string;
  city?: string | null;
  province?: string | null;
};

export type RankCandidate = {
  id: string | null;
  name: string;
  source: 'openstreetmap';
  osm_type: string;
  osm_id: number | string;
  lat: number;
  lon: number;
  distance_m: number;
  matched_tag: string;
  rank_id: string | null;
};

const TAXI_TAGS: Array<[string, string]> = [
  ['amenity', 'taxi'],
  ['highway', 'taxi_stand'],
  ['taxi', 'yes'],
];

export function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function haversineMeters(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const earthRadiusM = 6_371_000;
  const dLat = toRadians(bLat - aLat);
  const dLon = toRadians(bLon - aLon);
  const lat1 = toRadians(aLat);
  const lat2 = toRadians(bLat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * earthRadiusM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function osmCoordinate(el: OsmElement): { lat: number; lon: number } | null {
  const lat = el.lat ?? el.center?.lat;
  const lon = el.lon ?? el.center?.lon;
  if (typeof lat !== 'number' || typeof lon !== 'number') return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { lat, lon };
}

export function matchedTag(tags: Record<string, string> | undefined): string | null {
  if (!tags) return null;
  for (const [key, value] of TAXI_TAGS) {
    if (tags[key]?.toLowerCase() === value) return `${key}=${value}`;
  }
  return null;
}

export function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchRankId(name: string, ranks: RankRecord[]): string | null {
  const target = normalizeName(name);
  if (!target) return null;
  const exact = ranks.find((r) => normalizeName(r.name) === target);
  if (exact) return exact.id;
  const contains = ranks.find((r) => normalizeName(r.name).includes(target) || target.includes(normalizeName(r.name)));
  return contains?.id ?? null;
}

export function elementName(el: OsmElement): string {
  const name = el.tags?.name ?? el.tags?.['name:en'] ?? el.tags?.alt_name ?? el.tags?.brand;
  if (name && name.trim()) return name.trim();
  if (el.tags?.amenity === 'taxi') return 'Taxi stand';
  if (el.tags?.highway === 'taxi_stand') return 'Taxi stand';
  return `OSM ${el.type} ${el.id}`;
}

export function toCandidates(
  elements: OsmElement[],
  originLat: number,
  originLon: number,
  ranks: RankRecord[],
  limit: number,
): RankCandidate[] {
  const seen = new Set<string>();
  const candidates: RankCandidate[] = [];

  for (const el of elements) {
    const tag = matchedTag(el.tags);
    const coord = osmCoordinate(el);
    if (!tag || !coord) continue;

    const key = `${el.type}:${el.id}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const name = elementName(el);
    candidates.push({
      id: `osm:${el.type}:${el.id}`,
      name,
      source: 'openstreetmap',
      osm_type: el.type,
      osm_id: el.id,
      lat: coord.lat,
      lon: coord.lon,
      distance_m: Math.round(haversineMeters(originLat, originLon, coord.lat, coord.lon)),
      matched_tag: tag,
      rank_id: matchRankId(name, ranks),
    });
  }

  candidates.sort((a, b) => a.distance_m - b.distance_m);
  return candidates.slice(0, Math.max(1, limit));
}

export function overpassQuery(lat: number, lon: number, radiusM: number): string {
  return `[out:json][timeout:25];
(
  nwr(around:${radiusM},${lat},${lon})["amenity"="taxi"];
  nwr(around:${radiusM},${lat},${lon})["highway"="taxi_stand"];
  nwr(around:${radiusM},${lat},${lon})["taxi"="yes"];
);
out center;`;
}

export function parseNumber(raw: unknown, fallback: number, min: number, max: number): number {
  const value = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : NaN;
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}
