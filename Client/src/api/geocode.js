/**
 * Free external place search (OpenStreetMap Nominatim, no API key).
 * Used by the viewer so typing any real-world location offers it as a target.
 * Results are ranked with in-campus matches first by the caller.
 */

export async function searchExternalPlaces(query, bounds, { limit = 6, signal } = {}) {
  const text = String(query || '').trim();
  if (text.length < 3) return [];
  const params = new URLSearchParams({
    format: 'jsonv2',
    limit: String(limit),
    addressdetails: '1',
    extratags: '1',
    namedetails: '1',
    'accept-language': 'en',
    q: text,
  });
  const west = Number(bounds?.min_lng ?? bounds?.top_left?.lng);
  const south = Number(bounds?.min_lat ?? bounds?.bottom_right?.lat);
  const east = Number(bounds?.max_lng ?? bounds?.bottom_right?.lng);
  const north = Number(bounds?.max_lat ?? bounds?.top_left?.lat);
  if ([west, south, east, north].every(Number.isFinite)) {
    // Bias (not hard-restrict) so "Library" near campus ranks first but
    // distant cities are still findable.
    params.set('viewbox', `${west},${north},${east},${south}`);
    params.set('bounded', '0');
  }
  const response = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
    signal,
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`Search failed (${response.status})`);
  const rows = await response.json();
  if (!Array.isArray(rows)) return [];
  return rows
    .map((row) => ({
      id: `ext:${row.place_id ?? row.osm_id ?? row.lat}:${row.lon ?? row.lng}`,
      name: String(row.namedetails?.name || row.name || row.display_name?.split(',')[0] || 'Pinned place').slice(0, 120),
      subtitle: String(row.display_name || '').slice(0, 180),
      latitude: Number(row.lat),
      longitude: Number(row.lon ?? row.lng),
      category: row.category || row.type || 'place',
    }))
    .filter((row) => Number.isFinite(row.latitude) && Number.isFinite(row.longitude));
}
