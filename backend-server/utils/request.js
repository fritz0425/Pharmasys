const normalizeIp = (value) => {
    const candidate = String(value || '').trim();

    if (!candidate) {
        return null;
    }

    return candidate.replace(/^::ffff:/, '');
};

const getClientIp = (req) => {
    const forwardedFor = req.headers['x-forwarded-for'];
    if (forwardedFor) {
        const forwardedIp = String(forwardedFor).split(',')[0];
        return normalizeIp(forwardedIp);
    }

    return normalizeIp(req.ip || req.socket?.remoteAddress || req.connection?.remoteAddress);
};

const getUserAgent = (req) => {
    const userAgent = String(req.headers['user-agent'] || '').trim();
    return userAgent ? userAgent.slice(0, 255) : null;
};

module.exports = {
    getClientIp,
    getUserAgent
};
