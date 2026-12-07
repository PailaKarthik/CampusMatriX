const express = require('express');
const { getStatus, ask } = require('../controllers/assistantController');

const router = express.Router();

// Public: the viewer checks this to show/hide the Ask button. No secrets leak.
router.get('/status', getStatus);

// Public share-token scoped Q&A (strict rate limit applied in app.js).
router.post('/ask', ask);

module.exports = router;
