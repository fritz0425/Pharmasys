const pharmaSysMySql = `
CREATE DATABASE IF NOT EXISTS pharmasys_db;
USE pharmasys_db;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'staff') NOT NULL DEFAULT 'staff',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  failed_login_attempts INT NOT NULL DEFAULT 0,
  locked_until DATETIME DEFAULT NULL,
  last_login_at DATETIME DEFAULT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME NOT NULL,
  last_used_at TIMESTAMP NULL DEFAULT NULL,
  ip_address VARCHAR(45) DEFAULT NULL,
  user_agent VARCHAR(255) DEFAULT NULL,
  revoked_at DATETIME DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_auth_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS security_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  event_type VARCHAR(80) NOT NULL,
  status ENUM('success', 'failure', 'warning', 'info') NOT NULL,
  message VARCHAR(255) NOT NULL,
  user_id INT DEFAULT NULL,
  email VARCHAR(120) DEFAULT NULL,
  ip_address VARCHAR(45) DEFAULT NULL,
  user_agent VARCHAR(255) DEFAULT NULL,
  metadata JSON DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_security_logs_created_at (created_at),
  INDEX idx_security_logs_event_type (event_type),
  INDEX idx_security_logs_user_id (user_id),
  CONSTRAINT fk_security_logs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS tbl_products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  barcode VARCHAR(50) NOT NULL UNIQUE,
  product VARCHAR(150) NOT NULL,
  category VARCHAR(100) NOT NULL,
  price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  stock_quantity INT NOT NULL DEFAULT 0,
  expiration_date DATE NOT NULL,
  is_archived TINYINT(1) NOT NULL DEFAULT 0,
  archived_at DATETIME DEFAULT NULL,
  archived_by INT DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS transactions (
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
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_transactions_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS transaction_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  transaction_id INT NOT NULL,
  product_id INT NOT NULL,
  barcode VARCHAR(50) NOT NULL,
  product_name VARCHAR(150) NOT NULL,
  quantity INT NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  subtotal DECIMAL(10,2) NOT NULL,
  CONSTRAINT fk_transaction_items_transaction FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE,
  CONSTRAINT fk_transaction_items_product FOREIGN KEY (product_id) REFERENCES tbl_products(id)
);

INSERT INTO users (full_name, email, password_hash, role)
VALUES
  ('Dr. Amelia Cruz', 'admin@pharmasys.com', 'scrypt$b0b97fd8584b2ec88f1221ef14614e6d$8b83336e9db9629b63fd79bcf998a9fe56a8ad2096d33ca92f7967e0c980a5c294bed7e0ddeb2bec021c4d9a56050a01b92be858e6be1d6a85c7d75ab19b5d69', 'admin'),
  ('Marco Reyes', 'staff@pharmasys.com', 'scrypt$b2279c7459efa6094886f03e0094c583$78417a8af52b059f0ceafa74240c74846f0044be1d77c57b3e3099ef1833d8fcf0159188c8941c1c079659e4aa587acd97ca66ec5d5614a6860c0e8830fafc9d', 'staff')
ON DUPLICATE KEY UPDATE
  full_name = VALUES(full_name),
  password_hash = VALUES(password_hash),
  role = VALUES(role),
  failed_login_attempts = 0,
  locked_until = NULL,
  is_active = 1;

INSERT INTO tbl_products (barcode, product, category, price, stock_quantity, expiration_date)
VALUES
  ('4800012345001', 'Paracetamol 500mg', 'Analgesic', 8.50, 120, '2027-01-18'),
  ('4800012345002', 'Amoxicillin 500mg', 'Antibiotic', 24.00, 42, '2026-11-04'),
  ('4800012345003', 'Cetirizine 10mg', 'Antihistamine', 13.75, 67, '2027-03-12'),
  ('4800012345004', 'Vitamin C 500mg', 'Supplement', 6.25, 14, '2026-09-25'),
  ('4800012345005', 'Losartan 50mg', 'Maintenance', 18.50, 8, '2027-05-20'),
  ('4800012345006', 'Omeprazole 20mg', 'Gastro', 21.25, 35, '2026-12-10')
ON DUPLICATE KEY UPDATE
  product = VALUES(product),
  category = VALUES(category),
  price = VALUES(price),
  stock_quantity = VALUES(stock_quantity),
  expiration_date = VALUES(expiration_date);
`;

module.exports = pharmaSysMySql;
