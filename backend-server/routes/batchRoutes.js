const express = require('express');
const router = express.Router();
const batchController = require('../controllers/batchController');
const { requireAuth } = require('../middleware/authMiddleware');

router.post('/batches', requireAuth, batchController.createBatch);
router.get('/products/:productId/batches', requireAuth, batchController.getBatchesByProduct);
router.get('/products/:productId/batches/available', requireAuth, batchController.getAvailableBatchesByProduct);
router.get('/batches/expiring', requireAuth, batchController.getExpiringBatches);
router.get('/alerts/expiration', requireAuth, batchController.getActiveAlerts);
router.patch('/alerts/expiration/:alertId/resolve', requireAuth, batchController.resolveAlert);
router.post('/expiration-check', requireAuth, batchController.runExpirationCheck);

module.exports = router;
