const express = require('express');
const router = express.Router();
const securityLogController = require('../controllers/securityLog');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');

router.get('/auth/logs', requireAuth, requireRole(['admin']), securityLogController.getLogs);
router.get('/auth/logs/me', requireAuth, securityLogController.getMyLogs);

module.exports = router;
