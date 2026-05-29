const db = require('../config/db');

exports.createLog = async ({
    eventType,
    status,
    message,
    userId,
    email,
    ipAddress,
    userAgent,
    metadata
}) => {
    const [result] = await db.query(
        `INSERT INTO security_logs (
            event_type,
            status,
            message,
            user_id,
            email,
            ip_address,
            user_agent,
            metadata
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            eventType,
            status,
            message,
            userId || null,
            email || null,
            ipAddress || null,
            userAgent || null,
            metadata ? JSON.stringify(metadata) : null
        ]
    );

    return result;
};

exports.findLogs = async ({
    userId,
    email,
    eventType,
    excludeEventTypes,
    status,
    since,
    until,
    limit = 100,
    offset = 0
}) => {
    const filters = [];
    const values = [];

    if (userId !== undefined) {
        filters.push('user_id = ?');
        values.push(userId);
    }

    if (email) {
        filters.push('LOWER(email) = LOWER(?)');
        values.push(email);
    }

    if (eventType) {
        filters.push('event_type = ?');
        values.push(eventType);
    }

    if (Array.isArray(excludeEventTypes) && excludeEventTypes.length > 0) {
        filters.push(`event_type NOT IN (${excludeEventTypes.map(() => '?').join(', ')})`);
        values.push(...excludeEventTypes);
    }

    if (status) {
        filters.push('status = ?');
        values.push(status);
    }

    if (since) {
        filters.push('created_at >= ?');
        values.push(since);
    }

    if (until) {
        filters.push('created_at <= ?');
        values.push(until);
    }

    const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

    const [rows] = await db.query(
        `SELECT
            id,
            event_type AS eventType,
            status,
            message,
            user_id AS userId,
            email,
            ip_address AS ipAddress,
            user_agent AS userAgent,
            metadata,
            created_at AS createdAt
        FROM security_logs
        ${whereClause}
        ORDER BY created_at DESC
        LIMIT ?
        OFFSET ?`,
        [...values, Number(limit), Number(offset)]
    );

    return rows.map((row) => ({
        ...row,
        metadata: row.metadata ? JSON.parse(row.metadata) : null
    }));
};
