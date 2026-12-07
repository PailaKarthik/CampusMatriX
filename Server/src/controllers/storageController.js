const { formatResponse } = require('../utils/responseFormatter');
const { isStorageEnabled, createPhotoUpload } = require('../config/storage');

/**
 * GET /api/storage/status — public. Tells the creator UI whether direct
 * object-storage uploads are available (no secrets leaked).
 */
async function getStatus(req, res) {
  return res.status(200).json(formatResponse(true, 'Storage status', { enabled: isStorageEnabled() }));
}

/**
 * POST /api/storage/sign — creator only. Mint a presigned PUT for a room
 * photo; the browser uploads bytes straight to storage, then saves the
 * returned fileUrl as the room's photo_url.
 * @body { filename?, contentType, size? }
 */
async function signUpload(req, res) {
  try {
    const signed = await createPhotoUpload({
      filename: req.body?.filename,
      contentType: req.body?.contentType,
      size: req.body?.size,
    });
    return res.status(200).json(formatResponse(true, 'Upload URL ready', signed));
  } catch (error) {
    const status = Number.isInteger(error?.status) ? error.status : 500;
    return res.status(status).json(formatResponse(false, error?.message || 'Could not prepare the photo upload'));
  }
}

module.exports = { getStatus, signUpload };
