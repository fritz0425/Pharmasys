const db = require('../config/db');
const BatchModel = require('./batchModel');

exports.createTransaction = async ({
    userId,
    receiptNumber,
    customerName,
    subtotal,
    discountAmount,
    totalAmount,
    paymentAmount,
    changeAmount,
    discountType,
    notes,
    items
}) => {
    await db.query('START TRANSACTION');

    try {
        const [transactionResult] = await db.query(
            `INSERT INTO transactions (
                receipt_number,
                user_id,
                customer_name,
                subtotal,
                discount_amount,
                total_amount,
                payment_amount,
                change_amount,
                discount_type,
                notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                receiptNumber,
                userId,
                customerName,
                subtotal,
                discountAmount,
                totalAmount,
                paymentAmount,
                changeAmount,
                discountType,
                notes || null
            ]
        );

        const transactionId = transactionResult.insertId;

        for (const item of items) {
            const itemSubtotal = Number(item.price) * Number(item.quantity);
            const productName = item.productName || item.name;
            const barcode = item.barcode || '';
            
            // Use FIFO to pick batches
            const pickedBatches = await BatchModel.fifoPick(item.productId, Number(item.quantity));

            for (const picked of pickedBatches) {
                await db.query(
                    `INSERT INTO transaction_items (
                        transaction_id,
                        product_id,
                        batch_id,
                        barcode,
                        product_name,
                        quantity,
                        price,
                        subtotal
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        transactionId,
                        item.productId,
                        picked.batchId,
                        barcode,
                        productName,
                        Number(picked.quantity),
                        Number(item.price),
                        Number(Number(item.price) * picked.quantity)
                    ]
                );
            }
        }

        await db.query('COMMIT');
        return { transactionId };
    } catch (err) {
        await db.query('ROLLBACK');
        throw err;
    }
};

exports.getSalesTrend = async (range = 'daily', userId = null, isAdmin = false) => {
    let query;
    const values = [];

    switch (range) {
        case 'monthly':
            query = `
                SELECT
                    DATE_FORMAT(created_at, '%Y-%m') AS period,
                    COUNT(*) AS transactionCount,
                    SUM(total_amount) AS totalAmount
                FROM transactions
                WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH)
                  AND is_archived = 0`;
            break;
        case 'yearly':
            query = `
                SELECT
                    YEAR(created_at) AS period,
                    COUNT(*) AS transactionCount,
                    SUM(total_amount) AS totalAmount
                FROM transactions
                WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 5 YEAR)
                  AND is_archived = 0`;
            break;
        case 'daily':
        default:
            query = `
                SELECT
                    DATE(created_at) AS period,
                    COUNT(*) AS transactionCount,
                    SUM(total_amount) AS totalAmount
                FROM transactions
                WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
                  AND is_archived = 0`;
            break;
    }
    
    if (!isAdmin && userId) {
        query += ` AND user_id = ?`;
        values.push(userId);
    }
    
    query += `
        GROUP BY period
        ORDER BY period ASC`;

    const [rows] = await db.query(query, values);
    return rows.map((row) => ({
        period: String(row.period),
        transactionCount: Number(row.transactionCount),
        totalAmount: Number(row.totalAmount || 0)
    }));
};

exports.getTransactions = async (userId = null, isAdmin = false) => {
    let query = `
        SELECT
            t.id,
            t.receipt_number AS receiptNumber,
            t.customer_name AS customerName,
            t.subtotal,
            t.discount_amount AS discountAmount,
            t.total_amount AS totalAmount,
            t.payment_amount AS paymentAmount,
            t.change_amount AS changeAmount,
            t.discount_type AS discountType,
            t.notes,
            t.created_at AS createdAt,
            u.full_name AS cashierName,
            COUNT(ti.id) AS itemCount
        FROM transactions t
        LEFT JOIN users u
            ON u.id = t.user_id
        LEFT JOIN transaction_items ti
            ON ti.transaction_id = t.id
        WHERE t.is_archived = 0`;
    
    const values = [];
    
    if (!isAdmin && userId) {
        query += ` AND t.user_id = ?`;
        values.push(userId);
    }
    
    query += `
        GROUP BY
            t.id,
            t.receipt_number,
            t.customer_name,
            t.subtotal,
            t.discount_amount,
            t.total_amount,
            t.payment_amount,
            t.change_amount,
            t.discount_type,
            t.notes,
            t.created_at,
            u.full_name
        ORDER BY t.created_at DESC, t.id DESC`;
    
    const [rows] = await db.query(query, values);

    return rows.map((row) => ({
        ...row,
        subtotal: Number(row.subtotal || 0),
        discountAmount: Number(row.discountAmount || 0),
        totalAmount: Number(row.totalAmount || 0),
        paymentAmount: Number(row.paymentAmount || 0),
        changeAmount: Number(row.changeAmount || 0),
        itemCount: Number(row.itemCount || 0)
    }));
};

exports.getProductSalesHistory = async (productId) => {
    const [rows] = await db.query(
        `SELECT
            t.id AS transactionId,
            t.receipt_number AS receiptNumber,
            t.customer_name AS customerName,
            t.created_at AS transactionDate,
            ti.quantity AS quantitySold,
            ti.price AS priceAtSale,
            ti.subtotal AS lineTotal
        FROM transaction_items ti
        INNER JOIN transactions t ON t.id = ti.transaction_id
        WHERE ti.product_id = ?
          AND t.is_archived = 0
        ORDER BY t.created_at DESC
        LIMIT 50`,
        [productId]
    );
    
    return rows.map((row) => ({
        ...row,
        quantitySold: Number(row.quantitySold || 0),
        priceAtSale: Number(row.priceAtSale || 0),
        lineTotal: Number(row.lineTotal || 0)
    }));
};
