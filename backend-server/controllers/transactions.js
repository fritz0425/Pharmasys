const { success, error } = require('../utils/response');
const { getClientIp, getUserAgent } = require('../utils/request');
const { logSecurityEvent } = require('../utils/securityLog');
const Transaction = require('../model/transactionModel');
const logger = require('../utils/logger');

const validateTransactionPayload = (payload) => {
    if (!payload.receiptNumber) {
        return 'Receipt number is required';
    }
    if (!payload.customerName) {
        return 'Customer name is required';
    }
    if (Number.isNaN(payload.subtotal) || payload.subtotal < 0) {
        return 'Subtotal must be a valid non-negative number';
    }
    if (Number.isNaN(payload.discountAmount) || payload.discountAmount < 0) {
        return 'Discount amount must be a valid non-negative number';
    }
    if (Number.isNaN(payload.totalAmount) || payload.totalAmount < 0) {
        return 'Total amount must be a valid non-negative number';
    }
    if (Number.isNaN(payload.paymentAmount) || payload.paymentAmount < 0) {
        return 'Payment amount must be a valid non-negative number';
    }
    if (Number.isNaN(payload.changeAmount) || payload.changeAmount < 0) {
        return 'Change amount must be a valid non-negative number';
    }
    if (!payload.items || !Array.isArray(payload.items) || payload.items.length === 0) {
        return 'Transaction items are required';
    }
    for (const item of payload.items) {
        if (!item.productId || (!item.productName && !item.name) || !item.quantity || !item.price) {
            return 'Each transaction item must have productId, productName, quantity, and price';
        }
        if (Number.isNaN(item.quantity) || item.quantity <= 0) {
            return 'Item quantity must be a valid positive number';
        }
        if (Number.isNaN(item.price) || item.price < 0) {
            return 'Item price must be a valid non-negative number';
        }
    }
    return null;
};

exports.createTransaction = async (req, res) => {
    const userId = req.auth.user.id;
    const { receiptNumber, customerName, subtotal, discountAmount, totalAmount, paymentAmount, changeAmount, discountType, notes, items } = req.body;
    const ipAddress = getClientIp(req);
    const userAgent = getUserAgent(req);

    const payload = {
        userId,
        receiptNumber,
        customerName,
        subtotal: Number(subtotal),
        discountAmount: Number(discountAmount),
        totalAmount: Number(totalAmount),
        paymentAmount: Number(paymentAmount),
        changeAmount: Number(changeAmount),
        discountType,
        notes,
        items: items?.map(item => ({
            ...item,
            quantity: Number(item.quantity),
            price: Number(item.price)
        }))
    };

    const validationError = validateTransactionPayload(payload);
    if (validationError) {
        return error(res, validationError, 400);
    }

    try {
        const result = await Transaction.createTransaction(payload);
        logger.info('Transaction created', { userId, transactionId: result.transactionId, totalAmount: payload.totalAmount });

        await logSecurityEvent({
            eventType: 'transaction.create',
            status: 'success',
            message: 'Transaction recorded successfully',
            userId,
            email: req.auth.user.email,
            ipAddress,
            userAgent,
            metadata: { transactionId: result.transactionId, totalAmount: payload.totalAmount }
        });

        return success(res, { transactionId: result.transactionId }, 'Transaction created successfully');
    } catch (err) {
        logger.error('Failed to create transaction', { error: err.message, userId });
        await logSecurityEvent({
            eventType: 'transaction.create',
            status: 'failure',
            message: 'Transaction creation failed',
            userId,
            email: req.auth.user.email,
            ipAddress,
            userAgent,
            metadata: { error: err.message }
        });

        return error(res, err.message, 500);
    }
};

exports.getSalesTrend = async (req, res) => {
    const range = ['daily', 'monthly', 'yearly'].includes(req.query.range)
        ? req.query.range
        : 'daily';

    try {
        const userId = req.auth.user.id;
        const isAdmin = req.auth.user.role === 'admin';
        const trend = await Transaction.getSalesTrend(range, userId, isAdmin);
        logger.info('Sales trend retrieved', { userId, isAdmin, range });
        return success(res, { trend, range }, 'Sales trend retrieved successfully');
    } catch (err) {
        logger.error('Failed to retrieve sales trend', { error: err.message, range });
        await logSecurityEvent({
            eventType: 'analytics.sales',
            status: 'failure',
            message: 'Failed to retrieve sales trend',
            userId: req.auth.user.id,
            email: req.auth.user.email,
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
            metadata: { error: err.message, range }
        });
        return error(res, err.message, 500);
    }
};

exports.listTransactions = async (req, res) => {
    try {
        const userId = req.auth.user.id;
        const isAdmin = req.auth.user.role === 'admin';
        const transactions = await Transaction.getTransactions(userId, isAdmin);
        logger.info('Transactions retrieved', { userId, isAdmin });
        return success(res, { transactions }, 'Transactions retrieved successfully');
    } catch (err) {
        logger.error('Failed to retrieve transactions', { error: err.message });
        await logSecurityEvent({
            eventType: 'transaction.read',
            status: 'failure',
            message: 'Failed to retrieve transaction history',
            userId: req.auth.user.id,
            email: req.auth.user.email,
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
            metadata: { error: err.message }
        });

        return error(res, err.message, 500);
    }
};

exports.getProductSalesHistory = async (req, res) => {
    try {
        const { productId } = req.params;
        const salesHistory = await Transaction.getProductSalesHistory(productId);
        logger.info('Product sales history retrieved', { productId, userId: req.auth?.user?.id });
        return success(res, salesHistory, 'Product sales history retrieved successfully');
    } catch (err) {
        logger.error('Failed to retrieve product sales history', { error: err.message });
        return error(res, err.message, 500);
    }
};
