const express = require('express');
const analytics = require('../controllers/analyticsController');
const projects = require('../controllers/adminProjectController');
const creators = require('../controllers/creatorReviewController');
const { authenticate, adminOnly } = require('../middleware/authMiddleware');
const { asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();
router.use(authenticate, adminOnly, (_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});
router.get('/analytics', asyncHandler(analytics.report));
router.get('/projects', asyncHandler(projects.list));
router.get('/projects/:id/layout', asyncHandler(projects.layout));
router.get('/creator-requests', asyncHandler(creators.list));
router.get('/creator-requests/:id', asyncHandler(creators.detail));
router.patch('/creator-requests/:id', asyncHandler(creators.decide));

module.exports = router;
