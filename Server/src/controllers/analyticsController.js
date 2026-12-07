const analytics = require('../models/analyticsModel');
const { formatResponse } = require('../utils/responseFormatter');

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const isUuid = (value) => typeof value === 'string' && uuid.test(value);
const isId = (value) => Number.isInteger(value) && value > 0 && value <= 2147483647;

async function recordView(req, res) {
  const { eventId, visitorId, roomId = null } = req.body || {};
  if (!isUuid(eventId) || !isUuid(visitorId) || (roomId !== null && !isId(roomId))) {
    return res.status(400).json(formatResponse(false, 'Invalid view event'));
  }
  const found = await analytics.recordView(req.params.token, eventId, visitorId, roomId);
  if (!found) return res.status(404).json(formatResponse(false, 'Campus or room is unavailable'));
  return res.status(204).end();
}

async function report(req, res) {
  const days = Number(req.query.days ?? 30);
  const campusId = req.query.campusId == null ? null : Number(req.query.campusId);
  if (![7, 30, 90].includes(days) || (campusId !== null && !isId(campusId))) {
    return res.status(400).json(formatResponse(false, 'Invalid analytics range or campus'));
  }
  res.set('Cache-Control', 'private, no-store');
  const summary = await analytics.report(days, campusId);
  if (campusId !== null && !summary.campus_count) return res.status(404).json(formatResponse(false, 'This campus has no published map'));
  return res.json(formatResponse(true, 'Campus analytics', summary));
}

module.exports = { recordView, report };
