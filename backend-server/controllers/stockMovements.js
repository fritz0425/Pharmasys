const { success, error } = require('../utils/response');
const StockMovement = require('../model/stockMovementModel');
const Product = require('../model/productModel');
const logger = require('../utils/logger');
const { logSecurityEvent } = require('../utils/securityLog');
const { getClientIp, getUserAgent } = require('../utils/request');

const validateMovementPayload = (payload) => {
    if (!payload.productId) {
        return 'Product is required';
    }
    if (!['inbound', 'outbound'].includes(payload.type)) {
        return 'Type must be either inbound or outbound';
    }
    if (!payload.quantity || Number(payload.quantity) <= 0) {
        return 'Quantity must be a positive number';
    }
    if (payload.type === 'outbound') {
        if (!payload.purpose) {
            return 'Purpose is required for outbound transactions';
        }
    }
    if (payload.type === 'inbound' && !payload.supplier) {
        return 'Supplier is required for inbound transactions';
    }
    return null;
};

const create = async (req, res) => {
    const payload = {
        productId: req.body.productId,
        type: req.body.type,
        quantity: Number(req.body.quantity),
        supplier: req.body.supplier,
        purpose: req.body.purpose,
        notes: req.body.notes,
        transactionDate: req.body.transactionDate || new Date(),
        createdBy: req.auth?.user?.id
    };

    const validationError = validateMovementPayload(payload);
    if (validationError) {
        return error(res, validationError, 400);
    }

    try {
        const product = await Product.getProductById(payload.productId);
        if (!product) {
            return error(res, "Product not found", 404);
        }
        if (product.isArchived) {
            return error(res, "Cannot modify archived product", 400);
        }

        if (payload.type === 'outbound') {
            if (Number(product.stock) < payload.quantity) {
                return error(res, "Insufficient stock for outbound transaction", 400);
            }
        }

        const result = await StockMovement.createStockMovement(payload);
        logger.info('Stock movement created', { userId: req.auth?.user?.id, movementId: result.insertId });
        await logSecurityEvent({
            eventType: 'stock_movement.create',
            status: 'success',
            message: 'Stock movement created successfully',
            userId: req.auth?.user?.id,
            email: req.auth?.user?.email,
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
            metadata: { movementId: result.insertId, payload }
        });
        return success(res, { id: result.insertId }, "Stock movement recorded successfully");
    } catch (err) {
        logger.error('Failed to create stock movement', { error: err.message });
        await logSecurityEvent({
            eventType: 'stock_movement.create',
            status: 'failure',
            message: 'Failed to create stock movement',
            userId: req.auth?.user?.id,
            email: req.auth?.user?.email,
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
            metadata: { error: err.message, payload }
        });
        return error(res, err.message, 500);
    }
};

const listByProduct = async (req, res) => {
    const { productId } = req.params;
    try {
        const movements = await StockMovement.getMovementsByProductId(productId);
        logger.info('Stock movements retrieved', { userId: req.auth?.user?.id, productId });
        return success(res, movements, "Stock movements retrieved successfully");
    } catch (err) {
        logger.error('Failed to retrieve stock movements', { error: err.message });
        return error(res, err.message, 500);
    }
};

const listAll = async (req, res) => {
    try {
        const movements = await StockMovement.getAllMovements();
        logger.info('All stock movements retrieved', { userId: req.auth?.user?.id });
        return success(res, movements, "Stock movements retrieved successfully");
    } catch (err) {
        logger.error('Failed to retrieve stock movements', { error: err.message });
        return error(res, err.message, 500);
    }
};

module.exports = {
    create,
    listByProduct,
    listAll
};
