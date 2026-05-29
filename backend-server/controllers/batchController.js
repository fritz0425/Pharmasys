const { success, error } = require('../utils/response');
const BatchModel = require('../model/batchModel');
const logger = require('../utils/logger');
const ProductModel = require('../model/productModel');

exports.createBatch = async (req, res) => {
    try {
        const data = req.body;
        const product = await ProductModel.getProductById(data.productId);
        if (!product) {
            return error(res, 'Product not found', 404);
        }
        const result = await BatchModel.createBatch(data);
        logger.info('Product batch created', { userId: req.auth.user.id, batchId: result.insertId, productId: data.productId });
        return success(res, { batchId: result.insertId }, 'Batch created successfully');
    } catch (err) {
        logger.error('Failed to create batch', { error: err.message, userId: req.auth.user.id });
        return error(res, err.message, 500);
    }
};

exports.getBatchesByProduct = async (req, res) => {
    try {
        const { productId } = req.params;
        const batches = await BatchModel.getBatchesByProductId(productId);
        logger.info('Product batches retrieved', { userId: req.auth.user.id, productId });
        return success(res, batches, 'Batches retrieved successfully');
    } catch (err) {
        logger.error('Failed to retrieve batches', { error: err.message, userId: req.auth.user.id });
        return error(res, err.message, 500);
    }
};

exports.getAvailableBatchesByProduct = async (req, res) => {
    try {
        const { productId } = req.params;
        const batches = await BatchModel.getAvailableBatchesByProductId(productId);
        logger.info('Available product batches retrieved', { userId: req.auth.user.id, productId });
        return success(res, batches, 'Available batches retrieved successfully');
    } catch (err) {
        logger.error('Failed to retrieve available batches', { error: err.message, userId: req.auth.user.id });
        return error(res, err.message, 500);
    }
};

exports.getExpiringBatches = async (req, res) => {
    try {
        const warningDays = parseInt(req.query.warningDays) || 30;
        const criticalDays = parseInt(req.query.criticalDays) || 7;
        const batches = await BatchModel.getExpiringBatches(warningDays, criticalDays);
        logger.info('Expiring batches retrieved', { userId: req.auth.user.id, warningDays, criticalDays });
        return success(res, batches, 'Expiring batches retrieved successfully');
    } catch (err) {
        logger.error('Failed to retrieve expiring batches', { error: err.message, userId: req.auth.user.id });
        return error(res, err.message, 500);
    }
};

exports.getActiveAlerts = async (req, res) => {
    try {
        const alerts = await BatchModel.getActiveAlerts();
        logger.info('Active expiration alerts retrieved', { userId: req.auth.user.id });
        return success(res, alerts, 'Alerts retrieved successfully');
    } catch (err) {
        logger.error('Failed to retrieve alerts', { error: err.message, userId: req.auth.user.id });
        return error(res, err.message, 500);
    }
};

exports.resolveAlert = async (req, res) => {
    try {
        const { alertId } = req.params;
        const userId = req.auth.user.id;
        const result = await BatchModel.resolveAlert(alertId, userId);
        logger.info('Alert resolved', { userId, alertId });
        return success(res, { result }, 'Alert resolved successfully');
    } catch (err) {
        logger.error('Failed to resolve alert', { error: err.message, userId: req.auth.user.id });
        return error(res, err.message, 500);
    }
};

exports.runExpirationCheck = async (req, res) => {
    try {
        const warningDays = parseInt(req.query.warningDays) || 365; // Increase to a year for testing
        const criticalDays = parseInt(req.query.criticalDays) || 180;
        console.log('=== runExpirationCheck called with warningDays:', warningDays, 'criticalDays:', criticalDays);
        const expiringItems = await BatchModel.getExpiringBatches(warningDays, criticalDays);

        // Create expiration alerts
        for (const item of expiringItems) {
            await BatchModel.createExpirationAlert(
                item.product_id,
                item.type === 'batch' ? item.id : null,
                item.alertType,
                item.daysUntilExpiration
            );
        }

        // Auto-archive expired products
        const archiveResult = await BatchModel.autoArchiveExpiredProducts();

        logger.info('Expiration check completed', {
            alertsCreated: expiringItems.length,
            productsArchived: archiveResult.totalArchived,
            userId: req.auth?.user?.id
        });
        
        if (res) {
            return success(res, {
                alerts: expiringItems,
                archiveResults: archiveResult
            }, 'Expiration check completed');
        }
        
        return expiringItems;
    } catch (err) {
        logger.error('Failed to run expiration check', { error: err.message });
        if (res) {
            return error(res, err.message, 500);
        }
        throw err;
    }
};
