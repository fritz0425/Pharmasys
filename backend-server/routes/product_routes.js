const express = require("express");
const router = express.Router();
const productController = require("../controllers/products");
const stockMovementController = require("../controllers/stockMovements");
const { requireAuth, requireRole } = require('../middleware/authMiddleware');

router.get("/products", requireAuth, productController.index);
router.get("/products/:id", requireAuth, productController.show);
router.post("/products", requireAuth, requireRole(['admin']), productController.create);
router.put("/products/:id", requireAuth, requireRole(['admin']), productController.update);
router.delete("/products/:id", requireAuth, requireRole(['admin']), productController.destroy);
router.post("/products/:id/restore", requireAuth, requireRole(['admin']), productController.restore);

router.post("/stock-movements", requireAuth, requireRole(['admin']), stockMovementController.create);
router.get("/stock-movements", requireAuth, stockMovementController.listAll);
router.get("/stock-movements/product/:productId", requireAuth, stockMovementController.listByProduct);

module.exports = router;
