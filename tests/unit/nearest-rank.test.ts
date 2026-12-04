import {
  haversineMeters,
  matchRankId,
  matchedTag,
  osmCoordinate,
  overpassQuery,
  parseNumber,
  toCandidates,
  type OsmElement,
} from '../../supabase/functions/nearest-rank/nearest';

const ranks = [{ id: 'rustenburg', name: 'Rustenburg Taxi Rank', city: 'Rustenburg', province: 'North West' }];

describe('nearest-rank helpers', () => {
  it('computes haversine distance in meters', () => {
    const d = haversineMeters(-25.65, 27.24, -25.651, 27.241);
    expect(d).toBeGreaterThan(100);
    expect(d).toBeLessThan(200);
  });

  it('reads node and way/center coordinates', () => {
    expect(osmCoordinate({ type: 'node', id: 1, lat: -25.65, lon: 27.24 })).toEqual({ lat: -25.65, lon: 27.24 });
    expect(osmCoordinate({ type: 'way', id: 2, center: { lat: -25.66, lon: 27.25 } })).toEqual({ lat: -25.66, lon: 27.25 });
    expect(osmCoordinate({ type: 'node', id: 3, lat: NaN, lon: 27.24 })).toBeNull();
  });

  it('matches taxi tags', () => {
    expect(matchedTag({ amenity: 'taxi' })).toBe('amenity=taxi');
    expect(matchedTag({ highway: 'taxi_stand' })).toBe('highway=taxi_stand');
    expect(matchedTag({ taxi: 'yes' })).toBe('taxi=yes');
    expect(matchedTag({ amenity: 'cafe' })).toBeNull();
  });

  it('matches app rank records by normalized name', () => {
    expect(matchRankId('Rustenburg Taxi Rank', ranks)).toBe('rustenburg');
    expect(matchRankId('rustenburg-taxi-rank', ranks)).toBe('rustenburg');
    expect(matchRankId('Unknown', ranks)).toBeNull();
  });

  it('builds Overpass query with combined taxi filters', () => {
    const q = overpassQuery(-25.65, 27.24, 5000);
    expect(q).toContain('around:5000,-25.65,27.24');
    expect(q).toContain('"amenity"="taxi"');
    expect(q).toContain('"highway"="taxi_stand"');
    expect(q).toContain('"taxi"="yes"');
  });

  it('sorts candidates by distance and attaches rank_id', () => {
    const elements: OsmElement[] = [
      { type: 'node', id: 1, lat: -25.66, lon: 27.24, tags: { amenity: 'taxi', name: 'Far' } },
      { type: 'node', id: 2, lat: -25.6501, lon: 27.2401, tags: { amenity: 'taxi', name: 'Rustenburg Taxi Rank' } },
      { type: 'node', id: 3, lat: -25.65, lon: 27.24, tags: { amenity: 'cafe' } },
    ];
    const result = toCandidates(elements, -25.65, 27.24, ranks, 5);
    expect(result).toHaveLength(2);
    expect(result[0].name).toBe('Rustenburg Taxi Rank');
    expect(result[0].rank_id).toBe('rustenburg');
    expect(result[0].distance_m).toBeLessThan(result[1].distance_m);
  });

  it('clamps numeric params', () => {
    expect(parseNumber('99999', 5000, 100, 20000)).toBe(20000);
    expect(parseNumber('x', 5000, 100, 20000)).toBe(5000);
    expect(parseNumber('1', 5, 1, 20)).toBe(1);
  });
});
