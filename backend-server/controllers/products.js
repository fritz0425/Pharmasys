const { success, error } = require('../utils/response');
const Product = require('../model/productModel');
const logger = require('../utils/logger');
const { logSecurityEvent } = require('../utils/securityLog');
const { getClientIp, getUserAgent } = require('../utils/request');

const normalizeProductPayload = (body = {}) => {
    const product = body.product || body.name;
    const category = body.category;
    const barcode = body.barcode || '';
    const price = Number(body.price ?? 0);
    const stockQuantity = Number(body.stockQuantity ?? body.stock ?? 0);
    const expirationDate = body.expirationDate || null;

    return {
        barcode,
        product,
        category,
        price,
        stockQuantity,
        expirationDate
    };
};

const validateProductPayload = (payload, isUpdate = false) => {
    if (!payload.product || !payload.category) {
        return 'Product and category are required';
    }

    if (!payload.barcode) {
        return 'Barcode is required';
    }

    if (!payload.expirationDate) {
        return 'Expiration date is required';
    }

    if (Number.isNaN(payload.price) || payload.price < 0) {
        return 'Price must be a valid non-negative number';
    }

    if (!isUpdate) {
        if (Number.isNaN(payload.stockQuantity) || payload.stockQuantity < 0) {
            return 'Initial stock quantity must be a valid non-negative number';
        }
    }

    return null;
};


const index = async (req, res) => {
    const status = ['active', 'archived', 'all'].includes(req.query.status)
        ? req.query.status
        : 'active';

    try {
        const results = await Product.getAllProducts({ status });
        logger.info('Products retrieved', { userId: req.auth?.user?.id, status });
        return success(res, results, "Products retrieved successfully");
    } catch (err) {
        logger.error('Failed to retrieve products', { error: err.message });
        await logSecurityEvent({
            eventType: 'product.read',
            status: 'failure',
            message: 'Failed to retrieve products',
            userId: req.auth?.user?.id,
            email: req.auth?.user?.email,
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
            metadata: { error: err.message }
        });
        return error(res, err.message, 500);
    }
};

const show = async (req, res) => {
    const { id } = req.params;
    try {
        const product = await Product.getProductById(id);
        if (!product) {
            return error(res, "Product not found", 404);
        }
        logger.info('Product retrieved', { userId: req.auth?.user?.id, productId: id });
        return success(res, product, "Product retrieved successfully");
    } catch (err) {
        logger.error('Failed to retrieve product', { error: err.message, productId: id });
        await logSecurityEvent({
            eventType: 'product.read',
            status: 'failure',
            message: 'Failed to retrieve product',
            userId: req.auth?.user?.id,
            email: req.auth?.user?.email,
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
            metadata: { error: err.message, productId: id }
        });
        return error(res, err.message, 500);
    }
};

const create = async (req, res) => {
    const payload = normalizeProductPayload(req.body);
    const validationError = validateProductPayload(payload);

    if (validationError) {
        return error(res, validationError, 400);
    }

    try {
        const allProducts = await Product.getAllProducts({ status: 'all' });
        const normalizedProductName = payload.product.trim().toLowerCase();
        const duplicateExists = allProducts.some(p => 
            (p.name || p.product || '').trim().toLowerCase() === normalizedProductName
        );

        if (duplicateExists) {
            return error(res, "Product name already exists in inventory", 400);
        }

        const result = await Product.createProduct(payload);
        logger.info('Product created', { userId: req.auth.user.id, productId: result.insertId });
        await logSecurityEvent({
            eventType: 'product.create',
            status: 'success',
            message: 'Product created successfully',
            userId: req.auth.user.id,
            email: req.auth.user.email,
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
            metadata: { productId: result.insertId, payload }
        });
        return success(res, { id: result.insertId }, "Product created successfully");
    } catch (err) {
        logger.error('Failed to create product', { error: err.message });
        await logSecurityEvent({
            eventType: 'product.create',
            status: 'failure',
            message: 'Failed to create product',
            userId: req.auth.user.id,
            email: req.auth.user.email,
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
            metadata: { error: err.message, payload }
        });
        return error(res, err.message, 500);
    }
};

const update = async (req, res) => {
    const { id } = req.params;
    const payload = normalizeProductPayload(req.body);
    const validationError = validateProductPayload(payload, true);

    if (validationError) {
        return error(res, validationError, 400);
    }

    try {
        const result = await Product.updateProduct(id, payload, true);
        if (result.affectedRows === 0) {
            return error(res, "Product not found", 404);
        }
        logger.info('Product updated', { userId: req.auth.user.id, productId: id });
        await logSecurityEvent({
            eventType: 'product.update',
            status: 'success',
            message: 'Product updated successfully',
            userId: req.auth.user.id,
            email: req.auth.user.email,
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
            metadata: { productId: id, payload }
        });
        return success(res, null, "Product updated successfully");
    } catch (err) {
        logger.error('Failed to update product', { error: err.message, productId: id });
        await logSecurityEvent({
            eventType: 'product.update',
            status: 'failure',
            message: 'Failed to update product',
            userId: req.auth.user.id,
            email: req.auth.user.email,
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
            metadata: { error: err.message, productId: id, payload }
        });
        return error(res, err.message, 500);
    }
};

const destroy = async (req, res) => {
    const { id } = req.params;
    try {
        const result = await Product.archiveProduct(id, req.auth.user.id);
        if (result.affectedRows === 0) {
            return error(res, "Product not found or already archived", 404);
        }
        logger.info('Product archived', { userId: req.auth.user.id, productId: id });
        await logSecurityEvent({
            eventType: 'product.archive',
            status: 'success',
            message: 'Product archived successfully',
            userId: req.auth.user.id,
            email: req.auth.user.email,
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
            metadata: { productId: id }
        });
        return success(res, null, "Product archived successfully");
    } catch (err) {
        logger.error('Failed to archive product', { error: err.message, productId: id });
        await logSecurityEvent({
            eventType: 'product.archive',
            status: 'failure',
            message: 'Failed to archive product',
            userId: req.auth.user.id,
            email: req.auth.user.email,
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
            metadata: { error: err.message, productId: id }
        });
        return error(res, err.message, 500);
    }
};

const restore = async (req, res) => {
    const { id } = req.params;
    try {
        const result = await Product.restoreProduct(id);
        if (result.affectedRows === 0) {
            return error(res, "Archived product not found", 404);
        }
        logger.info('Product restored', { userId: req.auth.user.id, productId: id });
        await logSecurityEvent({
            eventType: 'product.restore',
            status: 'success',
            message: 'Product restored successfully',
            userId: req.auth.user.id,
            email: req.auth.user.email,
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
            metadata: { productId: id }
        });
        return success(res, null, "Product restored successfully");
    } catch (err) {
        logger.error('Failed to restore product', { error: err.message, productId: id });
        await logSecurityEvent({
            eventType: 'product.restore',
            status: 'failure',
            message: 'Failed to restore product',
            userId: req.auth.user.id,
            email: req.auth.user.email,
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
            metadata: { error: err.message, productId: id }
        });
        return error(res, err.message, 500);
    }
};

module.exports = {
    index,
    show,
    create,
    update,
    destroy,
    restore
};
