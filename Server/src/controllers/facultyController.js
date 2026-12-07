const FacultyModel = require('../models/facultyModel');
const RoomModel = require('../models/roomModel');
const { formatResponse } = require('../utils/responseFormatter');
const { NotFoundError } = require('../middleware/errorHandler');

const toInteger = (value) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
};

async function requireOwnedRoom(roomId, user) {
  const id = toInteger(roomId);
  if (!id) throw new NotFoundError('Room not found');
  const scope = await RoomModel.getScope(id);
  if (!scope) throw new NotFoundError('Room not found');
  if (scope.owner_id !== user.userId) {
    const error = new Error('Unauthorized to modify this room');
    error.status = 403;
    throw error;
  }
  return scope;
}

const listFaculty = async (req, res) => {
  const roomId = toInteger(req.params.roomId ?? req.query.roomId);
  if (!roomId) return res.status(400).json(formatResponse(false, 'Valid roomId is required'));
  try {
    const scope = await RoomModel.getScope(roomId);
    if (!scope) return res.status(404).json(formatResponse(false, 'Room not found'));
    const rows = await FacultyModel.listByRoom(roomId);
    return res.json(formatResponse(true, 'Faculty retrieved', rows));
  } catch (error) {
    const status = Number.isInteger(error?.status) ? error.status : 500;
    return res.status(status).json(formatResponse(false, error?.message || 'Failed to retrieve faculty'));
  }
};

const replaceFaculty = async (req, res) => {
  const roomId = toInteger(req.params.roomId ?? req.body.roomId ?? req.body.room_id);
  const members = req.body.members ?? req.body.faculty;
  if (!roomId) return res.status(400).json(formatResponse(false, 'Valid roomId is required'));
  if (!Array.isArray(members)) return res.status(400).json(formatResponse(false, 'members must be an array'));
  if (members.length > 50) return res.status(400).json(formatResponse(false, 'Too many faculty members (max 50)'));
  try {
    await requireOwnedRoom(roomId, req.user);
    for (let i = 0; i < members.length; i += 1) {
      const name = String(members[i]?.name || '').trim();
      if (!name) return res.status(400).json(formatResponse(false, `Row ${i + 1}: faculty name is required`));
      if (name.length > 255) return res.status(400).json(formatResponse(false, `Row ${i + 1}: name is too long`));
      for (const key of ['title', 'department']) {
        if (members[i]?.[key] != null && String(members[i][key]).length > 255) {
          return res.status(400).json(formatResponse(false, `Row ${i + 1}: ${key} is too long`));
        }
      }
    }
    const saved = await FacultyModel.replaceForRoom(roomId, members);
    return res.json(formatResponse(true, 'Faculty saved', saved));
  } catch (error) {
    const status = Number.isInteger(error?.status) ? error.status : 500;
    return res.status(status).json(formatResponse(false, error?.message || 'Failed to save faculty'));
  }
};

module.exports = { listFaculty, replaceFaculty };
