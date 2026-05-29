const db = require('../config/db');

exports.createSession = async ({ userId, tokenHash, expiresAt, ipAddress, userAgent }) => {
    const [result] = await db.query(
        `INSERT INTO auth_sessions (user_id, token_hash, expires_at, ip_address, user_agent)
         VALUES (?, ?, ?, ?, ?)`,
        [userId, tokenHash, expiresAt, ipAddress || null, userAgent || null]
    );

    return result;
};

exports.findActiveSessionByTokenHash = async (tokenHash) => {
    const [rows] = await db.query(
        `SELECT
            auth_sessions.id AS sessionId,
            auth_sessions.user_id AS userId,
            auth_sessions.expires_at AS expiresAt,
            auth_sessions.ip_address AS ipAddress,
            auth_sessions.user_agent AS userAgent,
            users.id AS id,
            users.full_name AS name,
            users.email,
            users.role,
            users.created_at AS createdAt,
            users.is_active AS isActive
        FROM auth_sessions
        INNER JOIN users ON users.id = auth_sessions.user_id
        WHERE auth_sessions.token_hash = ?
          AND auth_sessions.expires_at > NOW()
          AND auth_sessions.revoked_at IS NULL
          AND users.is_active = 1
        LIMIT 1`,
        [tokenHash]
    );

    return rows[0];
};

exports.findSessions = async ({
    userId,
    email,
    limit = 100,
    offset = 0
}) => {
    const filters = [];
    const values = [];

    if (userId !== undefined) {
        filters.push('auth_sessions.user_id = ?');
        values.push(userId);
    }

    if (email) {
        filters.push('LOWER(users.email) = LOWER(?)');
        values.push(email);
    }

    const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

    const [rows] = await db.query(
        `SELECT
            auth_sessions.id AS id,
            auth_sessions.user_id AS userId,
            auth_sessions.expires_at AS expiresAt,
            auth_sessions.last_used_at AS lastUsedAt,
            auth_sessions.revoked_at AS revokedAt,
            auth_sessions.user_agent AS userAgent,
            auth_sessions.created_at AS createdAt,
            users.full_name AS name,
            users.email,
            users.role
        FROM auth_sessions
        INNER JOIN users ON users.id = auth_sessions.user_id
        ${whereClause}
        ORDER BY auth_sessions.created_at DESC
        LIMIT ?
        OFFSET ?`,
        [...values, Number(limit), Number(offset)]
    );

    return rows;
};

exports.touchSession = async (tokenHash) => {
    await db.query(
        `UPDATE auth_sessions
         SET last_used_at = NOW()
         WHERE token_hash = ?`,
        [tokenHash]
    );
};

exports.deleteSessionByTokenHash = async (tokenHash) => {
    const [result] = await db.query(
        'DELETE FROM auth_sessions WHERE token_hash = ?',
        [tokenHash]
    );

    return result;
};

exports.deleteExpiredSessions = async () => {
    await db.query('DELETE FROM auth_sessions WHERE expires_at <= NOW()');
};

exports.deleteSessionsByUserId = async (userId) => {
    const [result] = await db.query(
        'DELETE FROM auth_sessions WHERE user_id = ?',
        [userId]
    );

    return result;
};
