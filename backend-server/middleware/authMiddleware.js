const Session = require('../model/sessionModel');
const { hashToken } = require('../utils/auth');
const { getClientIp, getUserAgent } = require('../utils/request');
const { logSecurityEvent } = require('../utils/securityLog');
const { error } = require('../utils/response');

const sanitizeUser = (sessionUser) => ({
    id: sessionUser.id,
    name: sessionUser.name,
    email: sessionUser.email,
    role: sessionUser.role,
    createdAt: sessionUser.createdAt
});

const getBearerToken = (authorizationHeader = '') => {
    const [scheme, token] = String(authorizationHeader).split(' ');

    if (scheme !== 'Bearer' || !token) {
        return null;
    }

    return token.trim();
};

const requireAuth = async (req, res, next) => {
    const token = getBearerToken(req.headers.authorization);
    const ipAddress = getClientIp(req);
    const userAgent = getUserAgent(req);

    if (!token) {
        await logSecurityEvent({
            eventType: 'auth.token',
            status: 'failure',
            message: 'Request rejected because no authentication token was provided',
            ipAddress,
            userAgent
        });
        return error(res, 'Authentication token is required', 401);
    }

    try {
        await Session.deleteExpiredSessions();

        const tokenHash = hashToken(token);
        const session = await Session.findActiveSessionByTokenHash(tokenHash);

        if (!session) {
            await logSecurityEvent({
                eventType: 'auth.token',
                status: 'failure',
                message: 'Request rejected because the authentication token was invalid or expired',
                ipAddress,
                userAgent
            });
            return error(res, 'Authentication token is invalid or expired', 401);
        }

        req.auth = {
            token,
            tokenHash,
            sessionId: session.id,
            user: sanitizeUser(session)
        };

        await Session.touchSession(tokenHash);
        return next();
    } catch (err) {
        await logSecurityEvent({
            eventType: 'auth.token',
            status: 'failure',
            message: 'Authentication middleware failed unexpectedly',
            ipAddress,
            userAgent,
            metadata: { error: err.message }
        });
        return error(res, err.message, 500);
    }
};

const requireRole = (roles) => (req, res, next) => {
    if (!req.auth?.user) {
        return error(res, 'Authentication is required', 401);
    }

    if (!roles.includes(req.auth.user.role)) {
        return error(res, 'You do not have permission to perform this action', 403);
    }

    return next();
};

module.exports = {
    requireAuth,
    requireRole
};
