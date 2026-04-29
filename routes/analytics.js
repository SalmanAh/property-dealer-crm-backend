const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analyticsController');
const { authenticate, adminOnly } = require('../middleware/auth');

router.use(authenticate, adminOnly);

router.get('/overview', analyticsController.getOverview);
router.get('/agents', analyticsController.getAgentPerformance);
router.get('/recent-activity', analyticsController.getRecentActivity);

module.exports = router;
