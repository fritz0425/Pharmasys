const db = require('../config/db');

exports.createResetLog = async ({
    resetType,
    status,
    message,
    transactionCount,
    userId,
    userName
}) => {
    const [result] = await db.query(
        `INSERT INTO transaction_reset_logs (
            reset_type,
            status,
            message,
            transaction_count,
            user_id,
            user_name
        )
        VALUES (?, ?, ?, ?, ?, ?)`,
        [
            resetType,
            status,
            message || null,
            transactionCount,
            userId || null,
            userName || null
        ]
    );

    return result;
};

exports.getResetLogs = async ({ limit = 50, offset = 0 } = {}) => {
    const [rows] = await db.query(
        `SELECT
            id,
            reset_type AS resetType,
            status,
            message,
            transaction_count AS transactionCount,
            user_id AS userId,
            user_name AS userName,
            created_at AS createdAt
        FROM transaction_reset_logs
        ORDER BY created_at DESC
        LIMIT ?
        OFFSET ?`,
        [Number(limit), Number(offset)]
    );

    return rows;
};

exports.getTodayTransactionSummary = async () => {
    const [rows] = await db.query(
        `SELECT
            COUNT(*) AS transactionCount,
            SUM(total_amount) AS totalAmount,
            SUM(ti.quantity) AS totalItemsSold
        FROM transactions t
        LEFT JOIN transaction_items ti ON ti.transaction_id = t.id
        WHERE DATE(t.created_at) = CURDATE()
          AND t.is_archived = 0`
    );

    return {
        transactionCount: Number(rows[0].transactionCount || 0),
        totalAmount: Number(rows[0].totalAmount || 0),
        totalItemsSold: Number(rows[0].totalItemsSold || 0)
    };
};

exports.archiveAndResetTransactions = async () => {
    await db.query('START TRANSACTION');

    try {
        const [countResult] = await db.query(
            `SELECT COUNT(*) AS count FROM transactions WHERE is_archived = 0`
        );
        const transactionCount = Number(countResult[0].count);

        await db.query(
            `UPDATE transactions
             SET is_archived = 1,
                 archived_at = NOW()
             WHERE is_archived = 0`
        );

        await db.query('COMMIT');

        return { transactionCount };
    } catch (err) {
        await db.query('ROLLBACK');
        throw err;
    }
};
