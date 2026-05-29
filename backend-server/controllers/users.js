const { success, error } = require('../utils/response');
const User = require('../model/userModel');
const { getClientIp, getUserAgent } = require('../utils/request');
const { logSecurityEvent } = require('../utils/securityLog');

const validateRole = (role) => ['admin', 'staff'].includes(role);

exports.listUsers = async (req, res) => {
    try {
        const users = await User.fetchAllUsers();
        return success(res, users, 'Users retrieved successfully');
    } catch (err) {
        return error(res, 'Failed to retrieve users', 500);
    }
};

exports.updateUserRole = async (req, res) => {
    const { userId } = req.params;
    const { role } = req.body;
    const currentUser = req.auth.user;
    const ipAddress = getClientIp(req);
    const userAgent = getUserAgent(req);

    if (!validateRole(role)) {
        return error(res, 'Role must be either admin or staff', 400);
    }

    if (Number(userId) === currentUser.id) {
        return error(res, 'You cannot update your own role', 403);
    }

    try {
        const user = await User.findById(userId);
        if (!user) {
            return error(res, 'User not found', 404);
        }

        await User.updateUserRole(userId, role);

        await logSecurityEvent({
            eventType: 'user.update',
            status: 'success',
            message: `User role updated to ${role}`,
            userId: currentUser.id,
            targetUserId: userId,
            email: user.email,
            ipAddress,
            userAgent,
            metadata: { oldRole: user.role, newRole: role }
        });

        return success(res, null, 'User role updated successfully');
    } catch (err) {
        return error(res, 'Failed to update user role', 500);
    }
};

exports.toggleUserStatus = async (req, res) => {
    const { userId } = req.params;
    const { isActive } = req.body;
    const currentUser = req.auth.user;
    const ipAddress = getClientIp(req);
    const userAgent = getUserAgent(req);

    if (Number(userId) === currentUser.id) {
        return error(res, 'You cannot update your own status', 403);
    }

    try {
        const user = await User.findById(userId);
        if (!user) {
            return error(res, 'User not found', 404);
        }

        if (isActive) {
            await User.activateUser(userId);
        } else {
            await User.deactivateUser(userId);
        }

        await logSecurityEvent({
            eventType: 'user.update',
            status: 'success',
            message: `User ${isActive ? 'activated' : 'deactivated'}`,
            userId: currentUser.id,
            targetUserId: userId,
            email: user.email,
            ipAddress,
            userAgent,
            metadata: { isActive }
        });

        return success(res, null, `User ${isActive ? 'activated' : 'deactivated'} successfully`);
    } catch (err) {
        return error(res, 'Failed to update user status', 500);
    }
};
