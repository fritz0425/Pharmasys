const express = require('express');
const router = express.Router();
const sessionLogController = require('../controllers/sessionLogs');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');

router.get('/sessions', requireAuth, requireRole(['admin']), sessionLogController.getSessions);
router.get('/sessions/me', requireAuth, sessionLogController.getMySessions);

module.exports = router;
