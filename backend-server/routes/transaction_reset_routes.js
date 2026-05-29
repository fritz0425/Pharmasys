const express = require('express');
const router = express.Router();
const transactionResetController = require('../controllers/transactionReset');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');

router.get('/transaction-reset/summary', requireAuth, requireRole(['admin']), transactionResetController.getTodaySummary);
router.get('/transaction-reset/logs', requireAuth, requireRole(['admin']), transactionResetController.getResetLogs);
router.post('/transaction-reset/manual', requireAuth, requireRole(['admin']), transactionResetController.manualReset);

module.exports = router;
