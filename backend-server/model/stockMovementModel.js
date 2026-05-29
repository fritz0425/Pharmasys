const db = require('../config/db');
const BatchModel = require('./batchModel');

const baseSelect = `SELECT
    sm.id,
    sm.product_id AS productId,
    sm.type,
    sm.quantity,
    sm.supplier,
    sm.purpose,
    sm.notes,
    sm.transaction_date AS transactionDate,
    sm.created_by AS createdBy,
    sm.created_at AS createdAt,
    p.barcode,
    p.product AS productName
FROM tbl_stock_movements sm
LEFT JOIN tbl_products p ON sm.product_id = p.id`;

exports.createStockMovement = async (data) => {
    const { productId, type, quantity, supplier, purpose, notes, transactionDate, createdBy } = data;

    const [result] = await db.query(
        `INSERT INTO tbl_stock_movements
            (product_id, type, quantity, supplier, purpose, notes, transaction_date, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [productId, type, quantity, supplier || null, purpose || null, notes || null, transactionDate || new Date(), createdBy]
    );

    if (type === 'inbound') {
        // Get product's expiration date
        const [productRows] = await db.query(
            `SELECT expiration_date FROM tbl_products WHERE id = ?`,
            [productId]
        );
        
        // Create batch for inbound stock
        await BatchModel.createBatch({
            productId,
            batchNumber: 'INB-' + Date.now(),
            receiptDate: transactionDate || new Date(),
            expirationDate: productRows[0]?.expiration_date || '2099-12-31',
            quantityReceived: quantity,
            supplier,
            notes
        });
    } else if (type === 'outbound') {
        await db.query(
            `UPDATE tbl_products
             SET stock_quantity = stock_quantity - ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [quantity, productId]
        );
    }

    return result;
};

exports.getMovementsByProductId = async (productId) => {
    const [rows] = await db.query(
        `${baseSelect}
         WHERE sm.product_id = ?
         ORDER BY sm.created_at DESC, sm.id DESC`,
        [productId]
    );
    return rows;
};

exports.getAllMovements = async () => {
    const [rows] = await db.query(
        `${baseSelect}
         ORDER BY sm.created_at DESC, sm.id DESC`
    );
    return rows;
};
