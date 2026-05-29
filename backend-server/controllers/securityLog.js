const { success, error } = require('../utils/response');
const SecurityLog = require('../model/securityLogModel');
const { logSecurityEvent } = require('../utils/securityLog');

const SESSION_EVENT_TYPES = ['auth.login', 'auth.logout', 'auth.token'];

const parseNumber = (value, fallback) => {
  const parsed = Number(value);
  return Number.isNaN(parsed) || parsed < 0 ? fallback : parsed;
};

exports.getLogs = async (req, res) => {
  try {
    const query = {
      userId: parseNumber(req.query.userId, undefined),
      limit: parseNumber(req.query.limit, 100),
      offset: parseNumber(req.query.offset, 0),
      eventType: req.query.eventType,
      excludeEventTypes: SESSION_EVENT_TYPES,
      status: req.query.status,
      email: req.query.email,
      since: req.query.since,
      until: req.query.until
    };

    const logs = await SecurityLog.findLogs(query);
    return success(res, { logs }, 'Security logs retrieved successfully');
  } catch (err) {
    await logSecurityEvent({
      eventType: 'security.logs.read',
      status: 'failure',
      message: 'Failed to retrieve security logs',
      userId: req.auth?.user?.id,
      email: req.auth?.user?.email,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      metadata: { error: err.message }
    });
    return error(res, err.message, 500);
  }
};

exports.getMyLogs = async (req, res) => {
  try {
    const logs = await SecurityLog.findLogs({
      userId: req.auth.user.id,
      limit: 100,
      offset: 0,
      excludeEventTypes: SESSION_EVENT_TYPES
    });
    return success(res, { logs }, 'Your security logs were retrieved successfully');
  } catch (err) {
    await logSecurityEvent({
      eventType: 'security.logs.read',
      status: 'failure',
      message: 'Failed to retrieve user security logs',
      userId: req.auth?.user?.id,
      email: req.auth?.user?.email,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      metadata: { error: err.message }
    });
    return error(res, err.message, 500);
  }
};
