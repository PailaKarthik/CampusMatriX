const { formatResponse } = require('../utils/responseFormatter');
const { loadCampus } = require('./publicController');
const { isAssistantEnabled, buildCampusSnapshot, askCampus } = require('../services/aiService');

const MAX_QUESTION = 500;

/** GET /api/assistant/status — public, reveals only whether a key is set. */
async function getStatus(req, res) {
  return res.status(200).json(formatResponse(true, 'Assistant status', { enabled: isAssistantEnabled() }));
}

/**
 * POST /api/assistant/ask — public (share-token scoped, rate-limited).
 * Body: { token, question, day?, time? }
 * Answers from real campus data and resolves a map target when the question
 * names a specific room or building.
 */
async function ask(req, res) {
  try {
    const token = String(req.body?.token || '').trim();
    const question = String(req.body?.question || '').trim();
    const day = String(req.body?.day || '').trim().slice(0, 12);
    const time = String(req.body?.time || '').trim().slice(0, 5);
    if (!token) return res.status(400).json(formatResponse(false, 'Campus token is required'));
    if (question.length < 2) return res.status(400).json(formatResponse(false, 'Ask a slightly longer question'));
    if (question.length > MAX_QUESTION) return res.status(400).json(formatResponse(false, 'Keep the question under 500 characters'));

    const campus = await loadCampus(
      'p.id = (SELECT project_id FROM project_links WHERE LOWER(token) = LOWER($1))', [token]
    );
    if (!campus) return res.status(404).json(formatResponse(false, 'Campus map is unavailable'));

    const snapshot = buildCampusSnapshot(campus, { day, time });
    const result = await askCampus({ snapshot, question });

    // Resolve the model's room/building names to real map ids (never trust ids from the model).
    let target = null;
    const byName = (name, list) => list.find((e) => String(e.name).toLowerCase() === String(name).toLowerCase());
    if (result.room) {
      for (const block of campus.blocks) {
        for (const floor of block.floors) {
          const room = byName(result.room, floor.rooms || []);
          if (room) { target = { blockId: block.id, floorId: floor.id, roomId: room.id, label: room.name }; break; }
        }
        if (target) break;
      }
    }
    if (!target && result.building) {
      const block = byName(result.building, campus.blocks);
      if (block) target = { blockId: block.id, floorId: block.floors?.[0]?.id ?? null, roomId: null, label: block.name };
    }

    return res.status(200).json(formatResponse(true, 'Answer ready', {
      answer: result.answer, target,
    }));
  } catch (error) {
    const status = Number.isInteger(error?.status) ? error.status : 500;
    return res.status(status).json(formatResponse(false, error?.message || 'The assistant is unavailable right now'));
  }
}

module.exports = { getStatus, ask };
