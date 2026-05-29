const db = require('../config/db');

exports.createBatch = async (data) => {
    const { productId, batchNumber, receiptDate, expirationDate, quantityReceived, supplier, notes } = data;
    const [result] = await db.query(
        `INSERT INTO product_batches
            (product_id, batch_number, receipt_date, expiration_date, quantity_received, quantity_remaining, supplier, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [productId, batchNumber, receiptDate, expirationDate, quantityReceived, quantityReceived, supplier, notes]
    );

    // Update product total stock
    await db.query(
        `UPDATE tbl_products
         SET stock_quantity = (SELECT COALESCE(SUM(quantity_remaining), 0) FROM product_batches WHERE product_id = ?)
         WHERE id = ?`,
        [productId, productId]
    );

    return result;
};

exports.getBatchesByProductId = async (productId) => {
    const [rows] = await db.query(
        `SELECT * FROM product_batches
         WHERE product_id = ?
         ORDER BY receipt_date ASC, expiration_date ASC, id ASC`,
        [productId]
    );
    return rows;
};

exports.getAvailableBatchesByProductId = async (productId) => {
    const [rows] = await db.query(
        `SELECT * FROM product_batches
         WHERE product_id = ?
           AND quantity_remaining > 0
           AND expiration_date >= CURDATE()
         ORDER BY receipt_date ASC, expiration_date ASC, id ASC`,
        [productId]
    );
    return rows;
};

exports.getBatchById = async (batchId) => {
    const [rows] = await db.query(
        `SELECT * FROM product_batches WHERE id = ?`,
        [batchId]
    );
    return rows[0];
};

exports.updateBatchQuantity = async (batchId, newQuantity) => {
    const [result] = await db.query(
        `UPDATE product_batches SET quantity_remaining = ? WHERE id = ?`,
        [newQuantity, batchId]
    );
    const batch = await exports.getBatchById(batchId);
    if (batch) {
        await db.query(
            `UPDATE tbl_products
             SET stock_quantity = (SELECT COALESCE(SUM(quantity_remaining), 0) FROM product_batches WHERE product_id = ?)
             WHERE id = ?`,
            [batch.product_id, batch.product_id]
        );
    }
    return result;
};

exports.fifoPick = async (productId, quantity) => {
    let batches = await exports.getAvailableBatchesByProductId(productId);
    
    // If no batches, try to create a batch from the product's current stock
    if (batches.length === 0) {
        const [productRows] = await db.query(
            `SELECT stock_quantity, expiration_date FROM tbl_products WHERE id = ?`,
            [productId]
        );
        if (productRows.length > 0 && productRows[0].stock_quantity > 0) {
            const product = productRows[0];
            // Create a default batch
            await exports.createBatch({
                productId,
                batchNumber: 'DEFAULT-' + Date.now(),
                receiptDate: new Date(),
                expirationDate: product.expiration_date || '2099-12-31',
                quantityReceived: product.stock_quantity,
                supplier: 'Existing Stock',
                notes: 'Auto-created from existing product stock'
            });
            batches = await exports.getAvailableBatchesByProductId(productId);
        }
    }

    const pickedBatches = [];
    let remainingToPick = quantity;

    for (const batch of batches) {
        if (remainingToPick <= 0) break;

        const available = batch.quantity_remaining;
        const take = Math.min(available, remainingToPick);
        const newQuantity = available - take;

        await exports.updateBatchQuantity(batch.id, newQuantity);

        pickedBatches.push({
            batchId: batch.id,
            batchNumber: batch.batch_number,
            quantity: take,
            expirationDate: batch.expiration_date
        });

        remainingToPick -= take;
    }

    if (remainingToPick > 0) {
        // Fallback to old stock decrement if FIFO fails
        const [updateResult] = await db.query(
            `UPDATE tbl_products
             SET stock_quantity = stock_quantity - ?
             WHERE id = ? AND stock_quantity >= ?`,
            [quantity, productId, quantity]
        );
        if (updateResult.affectedRows === 0) {
            throw new Error(`Not enough stock. Need ${quantity}, only ${quantity - remainingToPick} available.`);
        }
        return [{ batchId: null, quantity }];
    }

    return pickedBatches;
};

exports.getExpiringBatches = async (warningDays = 30, criticalDays = 7) => {
    console.log('=== getExpiringBatches called with warningDays:', warningDays, 'criticalDays:', criticalDays);
    console.log('=== CURDATE() is:', new Date().toISOString().split('T')[0]);

    // First get expiring batches
    const [batchRows] = await db.query(
        `SELECT pb.*, tp.product AS product_name, tp.barcode
         FROM product_batches pb
         JOIN tbl_products tp ON tp.id = pb.product_id
         WHERE pb.quantity_remaining > 0
           AND pb.expiration_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL ? DAY)
         ORDER BY pb.expiration_date ASC, pb.receipt_date ASC`,
        [warningDays]
    );
    console.log('=== Batch rows found:', batchRows.length);
    const batches = batchRows.map(batch => {
        const daysUntil = Math.ceil((new Date(batch.expiration_date) - new Date()) / (1000 * 60 * 60 * 24));
        return {
            ...batch,
            type: 'batch',
            daysUntilExpiration: daysUntil,
            alertType: daysUntil <= criticalDays ? 'critical' : 'warning'
        };
    });
    
    // Then get expiring products that don't have any batches yet
    const [productRows] = await db.query(
        `SELECT tp.*, tp.id AS product_id, tp.product AS product_name
         FROM tbl_products tp
         WHERE tp.stock_quantity > 0
           AND tp.is_archived = 0
           AND tp.expiration_date IS NOT NULL
           AND tp.expiration_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL ? DAY)
           AND NOT EXISTS (SELECT 1 FROM product_batches pb WHERE pb.product_id = tp.id)
         ORDER BY tp.expiration_date ASC`,
        [warningDays]
    );
    console.log('=== Product rows (no batches) found:', productRows.length);
    productRows.forEach(row => {
        console.log('  Product:', row.product, 'exp:', row.expiration_date, 'stock:', row.stock_quantity);
    });
    const products = productRows.map(product => {
        const daysUntil = Math.ceil((new Date(product.expiration_date) - new Date()) / (1000 * 60 * 60 * 24));
        console.log('  Product', product.product_name, 'days until:', daysUntil);
        return {
            id: product.id, // just for unique id in list
            product_id: product.id,
            product_name: product.product_name,
            barcode: product.barcode,
            batch_number: 'No batch',
            quantity_remaining: product.stock_quantity,
            expiration_date: product.expiration_date,
            type: 'product',
            daysUntilExpiration: daysUntil,
            alertType: daysUntil <= criticalDays ? 'critical' : 'warning'
        };
    });
    
    const all = [...batches, ...products].sort((a, b) => a.daysUntilExpiration - b.daysUntilExpiration);
    console.log('=== Total expiring items:', all.length);
    return all;
};

exports.createExpirationAlert = async (productId, batchId, alertType, daysUntilExpiration) => {
    let query, params;
    if (batchId) {
        [query, params] = [
            `SELECT * FROM expiration_alerts
             WHERE product_id = ?
               AND batch_id = ?
               AND is_resolved = 0
               AND alert_type = ?`,
            [productId, batchId, alertType]
        ];
    } else {
        [query, params] = [
            `SELECT * FROM expiration_alerts
             WHERE product_id = ?
               AND batch_id IS NULL
               AND is_resolved = 0
               AND alert_type = ?`,
            [productId, alertType]
        ];
    }
    const [existing] = await db.query(query, params);
    if (existing.length > 0) {
        return existing[0];
    }

    const [result] = await db.query(
        `INSERT INTO expiration_alerts (product_id, batch_id, alert_type, days_until_expiration) VALUES (?, ?, ?, ?)`,
        [productId, batchId || null, alertType, daysUntilExpiration]
    );
    return result;
};

exports.getActiveAlerts = async () => {
    const [rows] = await db.query(
        `SELECT 
            ea.*, 
            pb.batch_number, 
            CASE WHEN pb.expiration_date IS NOT NULL THEN pb.expiration_date ELSE tp.expiration_date END AS expiration_date, 
            CASE WHEN pb.quantity_remaining IS NOT NULL THEN pb.quantity_remaining ELSE tp.stock_quantity END AS quantity_remaining, 
            tp.product AS product_name, 
            tp.barcode
         FROM expiration_alerts ea
         JOIN tbl_products tp ON tp.id = ea.product_id
         LEFT JOIN product_batches pb ON pb.id = ea.batch_id
         WHERE ea.is_resolved = 0
         ORDER BY ea.alert_type DESC, ea.days_until_expiration ASC, ea.created_at DESC`
    );
    return rows.map(row => ({
        ...row,
        batch_number: row.batch_number || 'No batch'
    }));
};

exports.resolveAlert = async (alertId, userId) => {
    const [result] = await db.query(
        `UPDATE expiration_alerts
         SET is_resolved = 1, resolved_at = NOW(), resolved_by = ?
         WHERE id = ?`,
        [userId, alertId]
    );
    return result;
};

exports.autoArchiveExpiredProducts = async () => {
    console.log('=== autoArchiveExpiredProducts running');
    
    // First, auto-archive products without batches that are expired
    const [productResults] = await db.query(
        `UPDATE tbl_products
         SET is_archived = 1,
             archived_at = NOW(),
             archived_by = NULL,
             updated_at = CURRENT_TIMESTAMP
         WHERE is_archived = 0
           AND expiration_date IS NOT NULL
           AND expiration_date < CURDATE()
           AND NOT EXISTS (SELECT 1 FROM product_batches pb WHERE pb.product_id = tbl_products.id)`
    );
    console.log('  Auto-archived products (no batches):', productResults.affectedRows);

    // Next, auto-archive products that have all batches expired (and remaining qty 0)
    const [productBatchesResults] = await db.query(
        `UPDATE tbl_products
         SET is_archived = 1,
             archived_at = NOW(),
             archived_by = NULL,
             updated_at = CURRENT_TIMESTAMP
         WHERE is_archived = 0
           AND NOT EXISTS (
             SELECT 1
             FROM product_batches pb
             WHERE pb.product_id = tbl_products.id
               AND pb.quantity_remaining > 0
               AND pb.expiration_date >= CURDATE()
           )
           AND EXISTS (
             SELECT 1
             FROM product_batches pb
             WHERE pb.product_id = tbl_products.id
           )`
    );
    console.log('  Auto-archived products (with all batches expired):', productBatchesResults.affectedRows);

    return {
        productsWithoutBatchesArchived: productResults.affectedRows,
        productsWithAllBatchesExpiredArchived: productBatchesResults.affectedRows,
        totalArchived: productResults.affectedRows + productBatchesResults.affectedRows
    };
};
