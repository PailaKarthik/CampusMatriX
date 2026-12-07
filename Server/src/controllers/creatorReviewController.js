const UserModel = require('../models/userModel');
const { formatResponse } = require('../utils/responseFormatter');

const isId = (id) => Number.isInteger(id) && id > 0 && id <= 2147483647;

async function list(req, res) {
  const status = req.query.status ?? 'pending';
  if (!['pending', 'approved', 'declined'].includes(status)) return res.status(400).json(formatResponse(false, 'Invalid creator status'));
  return res.json(formatResponse(true, 'Creator requests', await UserModel.listCreatorReviews(status)));
}

async function detail(req, res) {
  const id = Number(req.params.id);
  if (!isId(id)) return res.status(400).json(formatResponse(false, 'Invalid creator ID'));
  const review = await UserModel.getCreatorReview(id);
  if (!review) return res.status(404).json(formatResponse(false, 'Creator request not found'));
  return res.json(formatResponse(true, 'Creator request', review));
}

async function decide(req, res) {
  const id = Number(req.params.id);
  const { action, expectedEventId } = req.body || {};
  const validVersion = expectedEventId === null || (typeof expectedEventId === 'string' && /^\d{1,19}$/.test(expectedEventId));
  if (!isId(id) || !['approve', 'decline', 'reopen'].includes(action) || !validVersion) {
    return res.status(400).json(formatResponse(false, 'Invalid review decision'));
  }
  if (!await UserModel.changeCreatorReview(id, action, req.account.id, expectedEventId)) {
    return res.status(409).json(formatResponse(false, 'This request changed. Reload the history before reviewing it again.'));
  }
  return detail(req, res);
}

module.exports = { list, detail, decide };
