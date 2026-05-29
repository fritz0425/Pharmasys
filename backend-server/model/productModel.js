const db = require('../config/db');
const BatchModel = require('./batchModel');

const baseSelect = `SELECT
    id,
    barcode,
    product AS name,
    category,
    price,
    stock_quantity AS stock,
    expiration_date AS expirationDate,
    is_archived AS isArchived,
    archived_at AS archivedAt,
    archived_by AS archivedBy
FROM tbl_products`;

exports.getAllProducts = async ({ status = 'active' } = {}) => {
    const whereClause =
        status === 'archived'
            ? 'WHERE is_archived = 1'
            : status === 'all'
              ? ''
              : 'WHERE is_archived = 0';

    const [rows] = await db.query(
        `${baseSelect}
         ${whereClause}
         ORDER BY updated_at DESC, id DESC`
    );
    return rows;
};

exports.getProductById = async (id) => {
    const [rows] = await db.query(
        `${baseSelect}
        WHERE id = ?`,
        [id]
    );
    return rows[0];
};

exports.createProduct = async (data) => {
    const {
        barcode,
        product,
        category,
        price,
        stockQuantity,
        expirationDate
    } = data;

    const [result] = await db.query (
        `INSERT INTO tbl_products
            (barcode, product, category, price, stock_quantity, expiration_date)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [barcode, product, category, price, stockQuantity, expirationDate]
    );

    // Create initial batch if stock is greater than 0
    if (stockQuantity > 0) {
        await BatchModel.createBatch({
            productId: result.insertId,
            batchNumber: 'INIT-' + Date.now(),
            receiptDate: new Date(),
            expirationDate: expirationDate || '2099-12-31',
            quantityReceived: stockQuantity,
            supplier: 'Initial Stock',
            notes: 'Initial batch created on product creation'
        });
    }

    return result;
};

exports.updateProduct = async (id, data, keepStock = false) => {
    const {
        barcode,
        product,
        category,
        price,
        expirationDate
    } = data;

    let query, params;
    if (keepStock) {
        query = `UPDATE tbl_products
                 SET barcode = ?, product = ?, category = ?, price = ?, expiration_date = ?
                 WHERE id = ?`;
        params = [barcode, product, category, price, expirationDate, id];
    } else {
        const stockQuantity = Number(data.stockQuantity ?? data.stock ?? 0);
        query = `UPDATE tbl_products
                 SET barcode = ?, product = ?, category = ?, price = ?, stock_quantity = ?, expiration_date = ?
                 WHERE id = ?`;
        params = [barcode, product, category, price, stockQuantity, expirationDate, id];
    }

    const [result] = await db.query(query, params);
    return result;
};

exports.deleteProduct = async (id, archivedBy) => {
    const [result] = await db.query(
        `UPDATE tbl_products
         SET is_archived = 1,
             archived_at = NOW(),
             archived_by = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?
           AND is_archived = 0`,
        [archivedBy, id]
    );
    return result;
};

exports.archiveProduct = async (id, archivedBy) => {
    const [result] = await db.query(
        `UPDATE tbl_products
         SET is_archived = 1,
             archived_at = NOW(),
             archived_by = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?
           AND is_archived = 0`,
        [archivedBy, id]
    );
    return result;
};

exports.restoreProduct = async (id) => {
    const [result] = await db.query(
        `UPDATE tbl_products
         SET is_archived = 0,
             archived_at = NULL,
             archived_by = NULL,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?
           AND is_archived = 1`,
        [id]
    );
    return result;
};
