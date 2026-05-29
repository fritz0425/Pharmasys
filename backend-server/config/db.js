const fs = require("fs");
const path = require("path");
const mysql = require("mysql2");

const toBoolean = (value, defaultValue = false) => {
    if (value === undefined || value === null || value === "") {
        return defaultValue;
    }

    return ["1", "true", "yes", "on"].includes(String(value).trim().toLowerCase());
};

const readTlsFile = (filePath) => {
    if (!filePath) {
        return undefined;
    }

    return fs.readFileSync(path.resolve(filePath));
};

const buildSslConfig = () => {
    if (!toBoolean(process.env.DB_SSL, false)) {
        return undefined;
    }

    return {
        ca: readTlsFile(process.env.DB_SSL_CA_PATH),
        cert: readTlsFile(process.env.DB_SSL_CERT_PATH),
        key: readTlsFile(process.env.DB_SSL_KEY_PATH),
        passphrase: process.env.DB_SSL_PASSPHRASE || undefined,
        minVersion: process.env.DB_SSL_MIN_VERSION || "TLSv1.2",
        rejectUnauthorized: toBoolean(process.env.DB_SSL_REJECT_UNAUTHORIZED, true)
    };
};

const db = mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    ssl: buildSslConfig()
});

const bootstrapStatements = [
    `CREATE TABLE IF NOT EXISTS auth_sessions (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        token_hash CHAR(64) NOT NULL UNIQUE,
        expires_at DATETIME NOT NULL,
        last_used_at TIMESTAMP NULL DEFAULT NULL,
        ip_address VARCHAR(45) NULL,
        user_agent VARCHAR(255) NULL,
        revoked_at DATETIME NULL DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`,
    `ALTER TABLE users
     ADD COLUMN IF NOT EXISTS failed_login_attempts INT NOT NULL DEFAULT 0`,
    `ALTER TABLE users
     ADD COLUMN IF NOT EXISTS locked_until DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE users
     ADD COLUMN IF NOT EXISTS last_login_at DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE users
     ADD COLUMN IF NOT EXISTS is_active TINYINT(1) NOT NULL DEFAULT 1`,
    `ALTER TABLE auth_sessions
     ADD COLUMN IF NOT EXISTS ip_address VARCHAR(45) NULL`,
    `ALTER TABLE auth_sessions
     ADD COLUMN IF NOT EXISTS user_agent VARCHAR(255) NULL`,
    `ALTER TABLE auth_sessions
     ADD COLUMN IF NOT EXISTS revoked_at DATETIME NULL DEFAULT NULL`,
    `CREATE TABLE IF NOT EXISTS security_logs (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        event_type VARCHAR(80) NOT NULL,
        status ENUM('success', 'failure', 'warning', 'info') NOT NULL,
        message VARCHAR(255) NOT NULL,
        user_id INT NULL,
        email VARCHAR(120) NULL,
        ip_address VARCHAR(45) NULL,
        user_agent VARCHAR(255) NULL,
        metadata JSON NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_security_logs_created_at (created_at),
        INDEX idx_security_logs_event_type (event_type),
        INDEX idx_security_logs_user_id (user_id)
    )`,
    `CREATE TABLE IF NOT EXISTS transactions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        receipt_number VARCHAR(40) NOT NULL UNIQUE,
        user_id INT NOT NULL,
        customer_name VARCHAR(120) NOT NULL,
        subtotal DECIMAL(10,2) NOT NULL,
        discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        total_amount DECIMAL(10,2) NOT NULL,
        payment_amount DECIMAL(10,2) NOT NULL,
        change_amount DECIMAL(10,2) NOT NULL,
        discount_type VARCHAR(50) DEFAULT 'none',
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS transaction_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        transaction_id INT NOT NULL,
        product_id INT NOT NULL,
        batch_id INT NULL,
        barcode VARCHAR(50) NOT NULL,
        product_name VARCHAR(150) NOT NULL,
        quantity INT NOT NULL,
        price DECIMAL(10,2) NOT NULL,
        subtotal DECIMAL(10,2) NOT NULL
    )`,
    `ALTER TABLE transaction_items
     ADD COLUMN IF NOT EXISTS batch_id INT NULL`,
    `ALTER TABLE tbl_products
     ADD COLUMN IF NOT EXISTS is_archived TINYINT(1) NOT NULL DEFAULT 0`,
    `ALTER TABLE tbl_products
     ADD COLUMN IF NOT EXISTS archived_at DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE tbl_products
     ADD COLUMN IF NOT EXISTS archived_by INT NULL DEFAULT NULL`,
    `CREATE INDEX IF NOT EXISTS idx_tbl_products_archived
     ON tbl_products (is_archived, updated_at)`,
    `ALTER TABLE transactions
     ADD COLUMN IF NOT EXISTS is_archived TINYINT(1) NOT NULL DEFAULT 0`,
    `ALTER TABLE transactions
     ADD COLUMN IF NOT EXISTS archived_at DATETIME NULL DEFAULT NULL`,
    `CREATE TABLE IF NOT EXISTS transaction_reset_logs (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        reset_type ENUM('automatic', 'manual') NOT NULL,
        status ENUM('success', 'failure') NOT NULL,
        message TEXT NULL,
        transaction_count INT NOT NULL DEFAULT 0,
        user_id INT NULL,
        user_name VARCHAR(120) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_transaction_reset_logs_created_at (created_at)
    )`,
    `CREATE TABLE IF NOT EXISTS product_batches (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        product_id INT NOT NULL,
        batch_number VARCHAR(100) NULL,
        receipt_date DATE NOT NULL,
        expiration_date DATE NOT NULL,
        quantity_received INT NOT NULL DEFAULT 0,
        quantity_remaining INT NOT NULL DEFAULT 0,
        supplier VARCHAR(255) NULL,
        notes TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_product_batches_product_id (product_id),
        INDEX idx_product_batches_expiration_date (expiration_date),
        INDEX idx_product_batches_receipt_date (receipt_date)
    )`,
    `CREATE TABLE IF NOT EXISTS expiration_alerts (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        product_id INT NOT NULL,
        batch_id INT NOT NULL,
        alert_type ENUM('warning', 'critical') NOT NULL,
        days_until_expiration INT NOT NULL,
        is_resolved TINYINT(1) NOT NULL DEFAULT 0,
        resolved_at DATETIME NULL DEFAULT NULL,
        resolved_by INT NULL DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_expiration_alerts_product_id (product_id),
        INDEX idx_expiration_alerts_is_resolved (is_resolved),
        INDEX idx_expiration_alerts_created_at (created_at)
    )`,
    `CREATE TABLE IF NOT EXISTS tbl_stock_movements (
        id INT AUTO_INCREMENT PRIMARY KEY,
        product_id INT NOT NULL,
        type ENUM('inbound', 'outbound') NOT NULL,
        quantity INT NOT NULL,
        supplier VARCHAR(255) NULL,
        purpose VARCHAR(255) NULL,
        notes TEXT NULL,
        transaction_date DATETIME NULL,
        created_by INT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        batch_id INT NULL,
        INDEX idx_product_id (product_id)
    )`,
    `ALTER TABLE tbl_stock_movements
     ADD COLUMN IF NOT EXISTS batch_id INT NULL`
];

const bootstrapDatabase = async () => {
    try {
        for (const statement of bootstrapStatements) {
            await db.promise().query(statement);
        }

        console.log("Auth security bootstrap completed.");
    } catch (bootstrapError) {
        console.error("Auth Security Bootstrap Error:", bootstrapError.message);
    }
};

db.connect(err => {
    if (err) {
        console.error("DB Error: ", err.message);
    } else {
        console.log("connected to MySQL...");
        bootstrapDatabase();
    }
});

module.exports = db.promise();
