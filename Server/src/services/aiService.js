/**
 * Ask-campus assistant brain (Google Gemini).
 * Server-side only — the API key never reaches the browser. The model only
 * ever sees the campus snapshot we hand it, so it can't invent rooms.
 */
const axios = require('axios');

const GEMINI_MODEL = (process.env.GEMINI_MODEL || 'gemini-3.8-flash').trim();
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const CONTEXT_MAX_CHARS = Number(process.env.AI_CONTEXT_MAX_CHARS) > 0
  ? Number(process.env.AI_CONTEXT_MAX_CHARS)
  : 20000;

function isAssistantEnabled() {
  return GEMINI_API_KEY.length > 0;
}

/**
 * Optional egress proxy for the Gemini call only (nothing else is routed).
 * Google sometimes rejects a cloud server's own egress IP with 400
 * "User location is not supported for the API use." — even in supported
 * countries (bad geo-IP mapping of that IP range). Routing just this call
 * through a proxy in a clean region is the escape hatch that needs no
 * server move: set AI_PROXY_URL=https://user:pass@host:port
 */
function geminiProxy() {
  const raw = (process.env.AI_PROXY_URL || '').trim();
  if (!raw) return undefined;
  try {
    const parsed = new URL(raw);
    const proxy = { protocol: parsed.protocol.replace(/:$/, '') || 'http', host: parsed.hostname };
    if (parsed.port) proxy.port = Number(parsed.port);
    if (parsed.username || parsed.password) {
      proxy.auth = {
        username: decodeURIComponent(parsed.username),
        password: decodeURIComponent(parsed.password),
      };
    }
    return proxy;
  } catch {
    console.error('[assistant] Ignoring invalid AI_PROXY_URL');
    return undefined;
  }
}

/** Compact grounded snapshot: rooms + faculty + full weekly timetables. */
function buildCampusSnapshot(campus, { day, time } = {}) {
  const lines = [];
  lines.push(`Campus: ${campus.title}${campus.university && campus.university !== campus.title ? ` (${campus.university})` : ''}`);
  if (day) lines.push(`Student's local time: ${day}${time ? ` ${time}` : ''}`);
  for (const block of campus.blocks || []) {
    const floorNames = (block.floors || []).map((f) => f.name || `Floor ${f.floor_number}`);
    lines.push(`\nBuilding: ${block.name}${block.type ? ` (${block.type})` : ''}${floorNames.length ? ` | Floors: ${floorNames.join(', ')}` : ''}`);
    for (const floor of block.floors || []) {
      for (const room of floor.rooms || []) {
        const head = `- ${room.name} | ${room.room_type || 'Room'}${room.branch ? ` | ${room.branch}` : ''}${room.capacity != null ? ` | capacity ${room.capacity}` : ''} | ${block.name}, ${floor.name || `Floor ${floor.floor_number}`}`;
        lines.push(head);
        const faculty = (room.faculty || []).map((m) => m.name).filter(Boolean);
        if (faculty.length) lines.push(`  Staff: ${faculty.join(', ')}`);
        const slots = room.timetable || [];
        if (slots.length) {
          const byDay = new Map();
          for (const s of slots) {
            const label = `${String(s.start_time).slice(0, 5)}-${String(s.end_time).slice(0, 5)} ${s.subject || ''}${s.lecturer ? ` (${s.lecturer})` : ''}${s.batch ? ` [${s.batch}]` : ''}`;
            if (!byDay.has(s.day)) byDay.set(s.day, []);
            byDay.get(s.day).push(label);
          }
          for (const [d, items] of byDay) lines.push(`  ${d}: ${items.join('; ')}`);
        }
      }
    }
  }
  let text = lines.join('\n');
  if (text.length > CONTEXT_MAX_CHARS) {
    text = text.slice(0, CONTEXT_MAX_CHARS) + '\n[truncated: more rooms exist but are omitted]';
  }
  return text;
}

const SYSTEM_PROMPT = `You are a helpful campus guide inside a campus-map app. Answer ONLY from the campus data below — never invent buildings, rooms, people, or class times. If the answer isn't in the data, say so plainly.
Reply in the student's language (same language as their question). Keep answers short: 1-4 sentences, no fluff.
When the student asks where something is / how to reach a room or building, name it clearly.

Respond with JSON only, exactly this shape:
{"answer": "<your short answer>", "room": "<exact room name from the data, or null>", "building": "<exact building name from the data, or null>"}
Set "room" when the question is about one specific room (e.g. directions, its timetable, its staff). Set "building" when it's about a whole building. Otherwise both null.`;

/** Ask Gemini about a campus. Resolves to { answer, room, building }. */
async function askCampus({ snapshot, question }) {
  if (!isAssistantEnabled()) {
    const error = new Error('The campus assistant is not set up yet (missing GEMINI_API_KEY)');
    error.status = 503;
    throw error;
  }
  // Google retires model names regularly (2.0-flash, 2.5-flash, …) — walk a
  // candidate list so one retired name never kills the assistant. A 404 for
  // a model means "try the next name"; anything else is a real failure.
  const candidates = [];
  for (const name of [GEMINI_MODEL, 'gemini-3.8-flash', 'gemini-2.5-flash', 'gemini-2.0-flash']) {
    const trimmed = String(name || '').trim();
    if (trimmed && !candidates.includes(trimmed)) candidates.push(trimmed);
  }
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const proxy = geminiProxy();
  let raw = '';
  let lastError = null;
  for (const model of candidates) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const body = {
      system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ parts: [{ text: `CAMPUS DATA:\n${snapshot}\n\nSTUDENT QUESTION: ${question}` }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 400, responseMimeType: 'application/json' },
    };
    // Free tier occasionally answers 503/429 under load — one quick retry per model.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const { data } = await axios.post(url, body, {
          params: { key: GEMINI_API_KEY },
          timeout: 25000,
          headers: { 'Content-Type': 'application/json' },
          ...(proxy ? { proxy } : {}),
        });
        raw = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
        lastError = null;
        break;
      } catch (error) {
        lastError = error;
        const status = error.response?.status;
        if (status === 404) break; // retired/unknown model name → next candidate
        const retryable = status === 503 || status === 429 || error.code === 'ECONNABORTED';
        if (!retryable || attempt === 1) break;
        await sleep(1500);
      }
    }
    if (!lastError) break; // answered — stop walking the list
    if (lastError.response?.status !== 404) break; // real failure, not a model name
  }
  if (lastError) {
    const apiMessage = lastError.response?.data?.error?.message || '';
    const status = lastError.response?.status;
    // Owner-visible diagnostics (Render logs): model + Google status + raw
    // wording. No question/snapshot content is logged here.
    console.error('[assistant] Gemini call failed', { status, apiMessage: apiMessage.slice(0, 200), viaProxy: Boolean(proxy) });
    // Google checks the SERVER's egress IP, not the student. A 400
    // "User location is not supported" means Google rejects this server
    // region's IP range (known flaky geo-IP, even in supported countries) —
    // retrying the same call can never succeed. Fix = new API region or proxy.
    if (/location is not supported/i.test(apiMessage)) {
      const err = new Error('The AI service is blocked from this server region — the campus team needs to move the API region or set AI_PROXY_URL (details in server logs)');
      err.status = 503;
      throw err;
    }
    if (/no longer available|was not found|could not be found|not supported/i.test(apiMessage)) {
      const err = new Error('The assistant needs a quick model update — please tell the campus team');
      err.status = 503;
      throw err;
    }
    const err = new Error(apiMessage || 'The assistant took too long — try a shorter question');
    err.status = lastError.response?.status === 400 ? 502 : 503;
    throw err;
  }
  try {
    const cleaned = raw.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    const parsed = JSON.parse(cleaned);
    return {
      answer: String(parsed.answer || '').slice(0, 1200) || 'I could not find that in the campus data.',
      room: parsed.room || null,
      building: parsed.building || null,
    };
  } catch {
    return { answer: raw.slice(0, 1200) || 'I could not find that in the campus data.', room: null, building: null };
  }
}

module.exports = { isAssistantEnabled, buildCampusSnapshot, askCampus, GEMINI_MODEL };
