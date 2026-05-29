const { success, error } = require('../utils/response');
const User = require('../model/userModel');
const Session = require('../model/sessionModel');
const { getClientIp, getUserAgent } = require('../utils/request');
const { logSecurityEvent } = require('../utils/securityLog');
const {
    comparePassword,
    createSessionToken,
    hashPassword,
    hashToken
} = require('../utils/auth');

const SESSION_DURATION_DAYS = Number(process.env.AUTH_SESSION_DAYS) || 7;
const MAX_FAILED_LOGIN_ATTEMPTS = Number(process.env.AUTH_MAX_FAILED_ATTEMPTS) || 5;
const ACCOUNT_LOCK_MINUTES = Number(process.env.AUTH_LOCK_MINUTES) || 15;

const sanitizeUser = (user) => ({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt
});

const validateRole = (role) => ['admin', 'staff'].includes(role);
const isStrongPassword = (password) =>
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(String(password || ''));
const isLocked = (user) =>
    Boolean(user?.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now());
const createSessionExpiry = () => {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + SESSION_DURATION_DAYS);
    return expiresAt;
};

const issueAuthPayload = async (user, req) => {
    const token = createSessionToken();
    const expiresAt = createSessionExpiry();

    await Session.createSession({
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt,
        ipAddress: getClientIp(req),
        userAgent: getUserAgent(req)
    });

    return {
        token,
        expiresAt,
        user: sanitizeUser(user)
    };
};

exports.register = async (req, res) => {
    const { name, email, password, role } = req.body;
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const trimmedName = String(name || '').trim();
    const ipAddress = getClientIp(req);
    const userAgent = getUserAgent(req);

    if (!trimmedName || !normalizedEmail || !password || !role) {
        return error(res, 'Name, email, password, and role are required', 400);
    }

    if (!validateRole(role)) {
        return error(res, 'Role must be either admin or staff', 400);
    }

    if (!isStrongPassword(password)) {
        return error(
            res,
            'Password must be at least 8 characters and include uppercase, lowercase, number, and special character',
            400
        );
    }

    try {
        const existingUser = await User.findByEmail(normalizedEmail);
        if (existingUser) {
            await logSecurityEvent({
                eventType: 'auth.register',
                status: 'failure',
                message: 'Registration attempted with an email that already exists',
                userId: existingUser.id,
                email: normalizedEmail,
                ipAddress,
                userAgent
            });
            return error(res, 'Email address is already registered', 409);
        }

        const result = await User.createUser({
            name: trimmedName,
            email: normalizedEmail,
            passwordHash: hashPassword(password),
            role
        });

        const createdUser = await User.findById(result.insertId);
        const authPayload = await issueAuthPayload(createdUser, req);

        await logSecurityEvent({
            eventType: 'auth.register',
            status: 'success',
            message: 'User account created successfully',
            userId: createdUser.id,
            email: normalizedEmail,
            ipAddress,
            userAgent,
            metadata: { role }
        });

        return success(
            res,
            authPayload,
            'Account created successfully'
        );
    } catch (err) {
        await logSecurityEvent({
            eventType: 'auth.register',
            status: 'failure',
            message: 'Registration failed unexpectedly',
            email: normalizedEmail,
            ipAddress,
            userAgent,
            metadata: { error: err.message }
        });
        return error(res, err.message, 500);
    }
};

exports.login = async (req, res) => {
    const { email, password } = req.body;
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const ipAddress = getClientIp(req);
    const userAgent = getUserAgent(req);

    if (!normalizedEmail || !password) {
        return error(res, 'Email and password are required', 400);
    }

    try {
        const user = await User.findByEmail(normalizedEmail);

        if (!user) {
            await logSecurityEvent({
                eventType: 'auth.login',
                status: 'failure',
                message: 'Login failed because the account was not found',
                email: normalizedEmail,
                ipAddress,
                userAgent
            });
            return error(res, 'Invalid credentials', 401);
        }

        if (!user.isActive) {
            await logSecurityEvent({
                eventType: 'auth.login',
                status: 'warning',
                message: 'Login blocked because the account is inactive',
                userId: user.id,
                email: normalizedEmail,
                ipAddress,
                userAgent
            });
            return error(res, 'This account has been disabled', 403);
        }

        if (isLocked(user)) {
            await logSecurityEvent({
                eventType: 'auth.login',
                status: 'warning',
                message: 'Login blocked because the account is temporarily locked',
                userId: user.id,
                email: normalizedEmail,
                ipAddress,
                userAgent,
                metadata: { lockedUntil: user.lockedUntil }
            });
            return error(
                res,
                {
                    message: 'Account is temporarily locked. Please try again later.',
                    failedLoginAttempts: user.failedLoginAttempts || 0,
                    lockedUntil: user.lockedUntil
                },
                423
            );
        }

        if (!comparePassword(password, user.passwordHash)) {
            await User.recordFailedLoginAttempt({
                userId: user.id,
                maxAttempts: MAX_FAILED_LOGIN_ATTEMPTS,
                lockMinutes: ACCOUNT_LOCK_MINUTES
            });

            const updatedUser = await User.findByEmail(normalizedEmail);
            const accountLocked = isLocked(updatedUser);

            await logSecurityEvent({
                eventType: 'auth.login',
                status: accountLocked ? 'warning' : 'failure',
                message: accountLocked
                    ? 'Login blocked after too many failed attempts'
                    : 'Login failed because credentials were invalid',
                userId: user.id,
                email: normalizedEmail,
                ipAddress,
                userAgent,
                metadata: {
                    failedLoginAttempts: updatedUser?.failedLoginAttempts || 0,
                    lockedUntil: updatedUser?.lockedUntil || null
                }
            });

            if (accountLocked) {
                return error(
                    res,
                    {
                        message: 'Account is temporarily locked. Please try again later.',
                        failedLoginAttempts: updatedUser?.failedLoginAttempts || 0,
                        lockedUntil: updatedUser?.lockedUntil || null
                    },
                    423
                );
            }

            return error(
                res,
                {
                    message: 'Invalid credentials',
                    failedLoginAttempts: updatedUser?.failedLoginAttempts || 0,
                    lockedUntil: updatedUser?.lockedUntil || null
                },
                401
            );
        }

        await User.resetLoginSecurityState(user.id);
        const authPayload = await issueAuthPayload(user, req);

        await logSecurityEvent({
            eventType: 'auth.login',
            status: 'success',
            message: 'User logged in successfully',
            userId: user.id,
            email: normalizedEmail,
            ipAddress,
            userAgent,
            metadata: { role: user.role }
        });

        return success(
            res,
            authPayload,
            'Login successful'
        );
    } catch (err) {
        await logSecurityEvent({
            eventType: 'auth.login',
            status: 'failure',
            message: 'Login failed unexpectedly',
            email: normalizedEmail,
            ipAddress,
            userAgent,
            metadata: { error: err.message }
        });
        return error(res, err.message, 500);
    }
};

exports.me = async (req, res) => {
    return success(res, { user: req.auth.user }, 'Authenticated user retrieved successfully');
};

exports.logout = async (req, res) => {
    try {
        await Session.deleteSessionByTokenHash(req.auth.tokenHash);
        await logSecurityEvent({
            eventType: 'auth.logout',
            status: 'success',
            message: 'User logged out successfully',
            userId: req.auth.user.id,
            email: req.auth.user.email,
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req)
        });
        return success(res, null, 'Logout successful');
    } catch (err) {
        await logSecurityEvent({
            eventType: 'auth.logout',
            status: 'failure',
            message: 'Logout failed unexpectedly',
            userId: req.auth?.user?.id,
            email: req.auth?.user?.email,
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
            metadata: { error: err.message }
        });
        return error(res, err.message, 500);
    }
};
