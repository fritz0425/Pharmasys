const express = require('express');
const router = express.Router();
const transactionController = require('../controllers/transactions');
const { requireAuth } = require('../middleware/authMiddleware');

router.post('/transactions', requireAuth, transactionController.createTransaction);
router.get('/transactions', requireAuth, transactionController.listTransactions);
router.get('/analytics/sales', requireAuth, transactionController.getSalesTrend);
router.get('/products/:productId/sales-history', requireAuth, transactionController.getProductSalesHistory);

module.exports = router;
