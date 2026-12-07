// Timetable building blocks shared by the creator grid editor and the viewer.
// Days are fixed Mon–Sat (Sunday kept for legacy data, never offered for new grids).

export const WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const ALL_DAYS = [...WEEK_DAYS, 'Sunday'];

export const DAY_SHORT = { Monday: 'Mon', Tuesday: 'Tue', Wednesday: 'Wed', Thursday: 'Thu', Friday: 'Fri', Saturday: 'Sat', Sunday: 'Sun' };

export const PERIOD_COLORS = [
  '#3b82f6', '#10b981', '#8b5cf6', '#f59e0b', '#14b8d4',
  '#ef4444', '#ec4899', '#22c55e', '#6366f1', '#f97316',
];

export const TIMETABLE_TEMPLATES = [
  { id: 'six', name: '6 periods', periods: 6, start: '09:00', duration: 60, breaks: [{ after: 2, minutes: 15 }, { after: 4, minutes: 60 }] },
  { id: 'seven', name: '7 periods', periods: 7, start: '09:00', duration: 55, breaks: [{ after: 2, minutes: 15 }, { after: 4, minutes: 45 }] },
  { id: 'eight', name: '8 periods', periods: 8, start: '09:00', duration: 50, breaks: [{ after: 4, minutes: 60 }] },
  { id: 'custom', name: 'Custom', periods: 6, start: '09:00', duration: 60, breaks: [] },
];

export const BATCH_SUGGESTIONS = ['E1', 'E2', 'E3', 'E4', '1st year', '2nd year', '3rd year', '4th year',
  '3rd', '3', 'E3', '3rd year CSE', 'CSE 3rd year', '3rd CSE', 'CSE-A', 'CSE-B'];

function pad2(value) { return String(value).padStart(2, '0'); }

export function toMinutes(time) {
  if (!time || typeof time !== 'string') return null;
  const match = time.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function fromMinutes(total) {
  if (!Number.isFinite(total)) return '';
  const clamped = ((Math.round(total) % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(clamped / 60))}:${pad2(clamped % 60)}`;
}

export function shortTime(time) {
  if (!time) return '';
  return String(time).slice(0, 5);
}

/** Build period start/end pairs from a template + overrides. */
export function buildPeriodTimes({ periods = 6, start = '09:00', duration = 60, breaks = [] } = {}) {
  const count = Math.min(Math.max(Number(periods) || 1, 1), 12);
  const cursor = toMinutes(start) ?? 9 * 60;
  const length = Math.min(Math.max(Number(duration) || 60, 15), 240);
  const pauses = new Map((breaks || []).map((b) => [Number(b.after), Number(b.minutes) || 0]));
  const out = [];
  let at = cursor;
  for (let i = 1; i <= count; i += 1) {
    const end = at + length;
    out.push({ start: fromMinutes(at), end: fromMinutes(end) });
    at = end + (pauses.get(i) || 0);
  }
  return out;
}

export function colorForSubject(subject, index = 0) {
  if (!subject) return PERIOD_COLORS[index % PERIOD_COLORS.length];
  let hash = 0;
  for (let i = 0; i < subject.length; i += 1) hash = (hash * 31 + subject.charCodeAt(i)) >>> 0;
  return PERIOD_COLORS[hash % PERIOD_COLORS.length];
}

/* ---------- Batch / search normalization ----------
 * Users type "3rd year cse", "3 E3", "third year" etc. Normalize every
 * variant of a year token to its digit so room batch "E3" still matches
 * a query for "3rd year", and vice versa. */
const YEAR_WORDS = { first: '1', second: '2', third: '3', fourth: '4', one: '1', two: '2', three: '3', four: '4' };

export function normalizeToken(token) {
  let word = String(token || '').toLowerCase().trim();
  if (!word) return '';
  if (YEAR_WORDS[word]) return YEAR_WORDS[word];
  let match = word.match(/^e([1-4])$/);
  if (match) return match[1];
  match = word.match(/^([1-4])(?:st|nd|rd|th)$/);
  if (match) return match[1];
  if (/^[1-4]$/.test(word)) return word;
  if (word === 'cse' || word === 'computer' || word === 'computerscience') return 'cse';
  return word;
}

export function normalizeSearchText(text) {
  return String(text || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map(normalizeToken).filter(Boolean);
}

/** True when every query word (normalized) is found in the haystack (normalized). */
export function smartMatches(query, ...values) {
  const words = normalizeSearchText(query);
  if (!words.length) return true;
  const hay = new Set(normalizeSearchText(values.filter(Boolean).join(' ')));
  const hayList = [...hay].join(' ');
  return words.every((word) => hay.has(word) || hayList.includes(word));
}

/** Extra searchable strings for a room: batch aliases + faculty + timetable. */
export function roomSearchHaystack(room) {
  const slots = Array.isArray(room?.timetable) ? room.timetable : [];
  const faculty = Array.isArray(room?.faculty) ? room.faculty : [];
  return [
    room?.name, room?.room_type, room?.branch, room?.time_table,
    ...slots.flatMap((slot) => [slot.subject, slot.lecturer, slot.batch, slot.notes]),
    ...faculty.flatMap((member) => [member?.name, member?.title, member?.department]),
  ].filter(Boolean);
}
