const express = require('express');
const { getStatus, signUpload } = require('../controllers/storageController');
const { authenticate, creatorOnly } = require('../middleware/authMiddleware');

const router = express.Router();

// Public: creator UI checks this to decide between object-storage upload
// and the built-in data-URL fallback. No secrets are exposed.
router.get('/status', getStatus);

// Creator only: mint a presigned PUT for a room photo.
router.post('/sign', authenticate, creatorOnly, signUpload);

module.exports = router;
