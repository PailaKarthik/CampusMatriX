/** Shared geodesy helpers for the viewer (no dependencies). */

export const toRad = (deg) => (Number(deg) * Math.PI) / 180;
export const toDeg = (rad) => (Number(rad) * 180) / Math.PI;

export function haversineMeters(a, b) {
  if (!a || !b) return null;
  const lat1 = Number(a.latitude ?? a.lat);
  const lon1 = Number(a.longitude ?? a.lng ?? a.lon);
  const lat2 = Number(b.latitude ?? b.lat);
  const lon2 = Number(b.longitude ?? b.lng ?? b.lon);
  if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) return null;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const s = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.min(1, Math.sqrt(Math.max(0, s))));
}

/** Initial bearing from a to b, degrees clockwise from north (0-359). */
export function bearingDeg(a, b) {
  const lat1 = toRad(a.latitude ?? a.lat);
  const lat2 = toRad(b.latitude ?? b.lat);
  const dLon = toRad((b.longitude ?? b.lng) - (a.longitude ?? a.lng));
  if (![lat1, lat2, dLon].every(Number.isFinite)) return null;
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (Math.round(toDeg(Math.atan2(y, x))) + 360) % 360;
}

const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export const cardinalOf = (deg) => {
  if (!Number.isFinite(Number(deg))) return '—';
  return CARDINALS[Math.round((((Number(deg) % 360) + 360) % 360) / 45) % 8];
};

const kmFmt = new Intl.NumberFormat(undefined, { style: 'unit', unit: 'kilometer', maximumFractionDigits: 1 });
const mFmt = new Intl.NumberFormat(undefined, { style: 'unit', unit: 'meter', maximumFractionDigits: 0 });

export function formatDistance(meters) {
  if (meters == null || !Number.isFinite(meters)) return 'Distance unavailable';
  if (meters < 1000) return mFmt.format(Math.max(1, Math.round(meters)));
  return kmFmt.format(meters / 1000);
}

/** Walking ETA at ~4.8 km/h. */
export function formatEta(meters) {
  if (meters == null || !Number.isFinite(meters)) return '';
  if (meters < 25) return 'You’re here';
  const mins = meters / 80;
  if (mins < 1) return 'Less than a minute away';
  if (mins < 60) return `About ${Math.max(1, Math.round(mins))} min walk`;
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  return `About ${h} h${m ? ` ${m} min` : ''} walk`;
}

/** Turn hint comparing where the user faces vs where the target is. */
export function turnHint(heading, bearing) {
  if (!Number.isFinite(heading) || !Number.isFinite(bearing)) return '';
  const diff = ((bearing - heading + 540) % 360) - 180;
  const abs = Math.abs(diff);
  if (abs <= 20) return 'Head straight on';
  if (abs >= 150) return 'Turn around';
  return diff > 0 ? 'Turn right' : 'Turn left';
}

/** Exponential smoothing weighted by GPS accuracy (lower = trust new fix more). */
export function smoothPosition(prev, next) {
  if (!prev) return next;
  const accuracy = Number(next.accuracy);
  const trust = Number.isFinite(accuracy)
    ? Math.min(0.85, Math.max(0.25, 1 - accuracy / 120))
    : 0.5;
  return {
    ...next,
    latitude: prev.latitude + (next.latitude - prev.latitude) * trust,
    longitude: prev.longitude + (next.longitude - prev.longitude) * trust,
  };
}

/** Circular smoothing for 0-359 headings so 359° → 1° doesn't swing backwards. */
export function smoothHeading(prev, next, factor = 0.35) {
  if (!Number.isFinite(next)) return prev ?? null;
  if (!Number.isFinite(prev)) return Math.round(next);
  const diff = ((next - prev + 540) % 360) - 180;
  return (Math.round(prev + diff * factor) + 360) % 360;
}

/** Meters covered by one canvas pixel on the east-west axis. */
export function metersPerPixel(bounds, canvasWidth) {
  const west = Number(bounds?.min_lng ?? bounds?.top_left?.lng);
  const east = Number(bounds?.max_lng ?? bounds?.bottom_right?.lng);
  const midLat = ((Number(bounds?.max_lat) + Number(bounds?.min_lat)) / 2) || 0;
  if (![west, east].every(Number.isFinite) || !Number.isFinite(canvasWidth) || canvasWidth <= 0) return null;
  const metersWide = Math.abs(east - west) * 111320 * Math.cos(toRad(midLat));
  if (!(metersWide > 0)) return null;
  return metersWide / canvasWidth;
}
