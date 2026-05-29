const TransactionResetLog = require('../model/transactionResetLogModel');
const { success, error } = require('../utils/response');
const logger = require('../utils/logger');
const { getClientIp, getUserAgent } = require('../utils/request');
const { logSecurityEvent } = require('../utils/securityLog');

exports.getTodaySummary = async (req, res) => {
    try {
        const summary = await TransactionResetLog.getTodayTransactionSummary();
        return success(res, summary);
    } catch (err) {
        logger.error('Failed to get today\'s transaction summary', { error: err.message });
        return error(res, 'Failed to get today\'s transaction summary', 500);
    }
};

exports.getResetLogs = async (req, res) => {
    try {
        const { limit = 50, offset = 0 } = req.query;
        const logs = await TransactionResetLog.getResetLogs({ limit, offset });
        return success(res, logs);
    } catch (err) {
        logger.error('Failed to get reset logs', { error: err.message });
        return error(res, 'Failed to get reset logs', 500);
    }
};

exports.manualReset = async (req, res) => {
    const userId = req.auth?.user?.id;
    const userName = req.auth?.user?.name;
    const ipAddress = getClientIp(req);
    const userAgent = getUserAgent(req);

    try {
        logger.info('Manual transaction reset initiated', { userId, userName, ipAddress });

        const result = await TransactionResetLog.archiveAndResetTransactions();

        await TransactionResetLog.createResetLog({
            resetType: 'manual',
            status: 'success',
            message: `Reset completed by ${userName || 'Unknown user'}`,
            transactionCount: result.transactionCount,
            userId,
            userName
        });

        await logSecurityEvent({
            eventType: 'transaction.reset',
            status: 'success',
            message: `Manual transaction reset completed: ${result.transactionCount} transactions archived`,
            userId,
            email: req.auth?.user?.email,
            ipAddress,
            userAgent,
            metadata: { transactionCount: result.transactionCount }
        });

        logger.info('Manual transaction reset completed', { transactionCount: result.transactionCount });
        return success(res, { transactionCount: result.transactionCount });
    } catch (err) {
        logger.error('Manual transaction reset failed', { error: err.message, stack: err.stack });

        try {
            await TransactionResetLog.createResetLog({
                resetType: 'manual',
                status: 'failure',
                message: err.message,
                transactionCount: 0,
                userId,
                userName
            });
        } catch (logErr) {
            logger.error('Failed to log failed reset', { error: logErr.message });
        }

        await logSecurityEvent({
            eventType: 'transaction.reset',
            status: 'failure',
            message: `Manual transaction reset failed: ${err.message}`,
            userId,
            email: req.auth?.user?.email,
            ipAddress,
            userAgent,
            metadata: { error: err.message }
        });

        return error(res, 'Failed to reset transactions', 500);
    }
};

exports.automaticReset = async () => {
    try {
        logger.info('Automatic daily transaction reset initiated');

        const result = await TransactionResetLog.archiveAndResetTransactions();

        await TransactionResetLog.createResetLog({
            resetType: 'automatic',
            status: 'success',
            message: 'Daily automatic reset completed',
            transactionCount: result.transactionCount,
            userId: null,
            userName: null
        });

        logger.info('Automatic daily transaction reset completed', { transactionCount: result.transactionCount });
        return { success: true, transactionCount: result.transactionCount };
    } catch (err) {
        logger.error('Automatic daily transaction reset failed', { error: err.message, stack: err.stack });

        try {
            await TransactionResetLog.createResetLog({
                resetType: 'automatic',
                status: 'failure',
                message: err.message,
                transactionCount: 0,
                userId: null,
                userName: null
            });
        } catch (logErr) {
            logger.error('Failed to log failed automatic reset', { error: logErr.message });
        }

        return { success: false, error: err.message };
    }
};
