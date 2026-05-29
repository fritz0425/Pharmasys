const db = require('../config/db');

exports.findByEmail = async (email) => {
    const [rows] = await db.query(
        `SELECT
            id,
            full_name AS name,
            email,
            password_hash AS passwordHash,
            role,
            created_at AS createdAt,
            failed_login_attempts AS failedLoginAttempts,
            locked_until AS lockedUntil,
            last_login_at AS lastLoginAt,
            is_active AS isActive
        FROM users
        WHERE LOWER(email) = LOWER(?)
        LIMIT 1`,
        [email]
    );

    return rows[0];
};

exports.findById = async (id) => {
    const [rows] = await db.query(
        `SELECT
            id,
            full_name AS name,
            email,
            role,
            created_at AS createdAt,
            last_login_at AS lastLoginAt,
            is_active AS isActive
        FROM users
        WHERE id = ?
        LIMIT 1`,
        [id]
    );

    return rows[0];
};

exports.createUser = async ({ name, email, passwordHash, role }) => {
    const [result] = await db.query(
        `INSERT INTO users (full_name, email, password_hash, role)
         VALUES (?, ?, ?, ?)`,
        [name, String(email).toLowerCase(), passwordHash, role]
    );

    return result;
};

exports.recordFailedLoginAttempt = async ({ userId, maxAttempts, lockMinutes }) => {
    const [result] = await db.query(
        `UPDATE users
         SET failed_login_attempts = failed_login_attempts + 1,
             locked_until = CASE
                 WHEN failed_login_attempts + 1 >= ? THEN DATE_ADD(NOW(), INTERVAL ? MINUTE)
                 ELSE locked_until
             END
         WHERE id = ?`,
        [maxAttempts, lockMinutes, userId]
    );

    return result;
};

exports.resetLoginSecurityState = async (userId) => {
    const [result] = await db.query(
        `UPDATE users
         SET failed_login_attempts = 0,
             locked_until = NULL,
             last_login_at = NOW()
         WHERE id = ?`,
        [userId]
    );

    return result;
};

exports.deactivateUser = async (userId) => {
    const [result] = await db.query(
        `UPDATE users
         SET is_active = 0
         WHERE id = ?`,
        [userId]
    );

    return result;
};

exports.activateUser = async (userId) => {
    const [result] = await db.query(
        `UPDATE users
         SET is_active = 1
         WHERE id = ?`,
        [userId]
    );

    return result;
};

exports.updateUserRole = async (userId, role) => {
    const [result] = await db.query(
        `UPDATE users
         SET role = ?
         WHERE id = ?`,
        [role, userId]
    );

    return result;
};

exports.fetchAllUsers = async () => {
    const [rows] = await db.query(
        `SELECT
            id,
            full_name AS name,
            email,
            role,
            created_at AS createdAt,
            last_login_at AS lastLoginAt,
            is_active AS isActive
        FROM users
        ORDER BY created_at DESC`
    );

    return rows;
};
