const { success, error } = require('../utils/response');
const Session = require('../model/sessionModel');

const parseNumber = (value, fallback) => {
  const parsed = Number(value);
  return Number.isNaN(parsed) || parsed < 0 ? fallback : parsed;
};

exports.getSessions = async (req, res) => {
  try {
    const query = {
      userId: parseNumber(req.query.userId, undefined),
      email: req.query.email,
      limit: parseNumber(req.query.limit, 100),
      offset: parseNumber(req.query.offset, 0)
    };

    const sessions = await Session.findSessions(query);
    return success(res, { sessions }, 'Session logs retrieved successfully');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

exports.getMySessions = async (req, res) => {
  try {
    const sessions = await Session.findSessions({
      userId: req.auth.user.id,
      limit: 100,
      offset: 0
    });
    return success(res, { sessions }, 'Your session logs were retrieved successfully');
  } catch (err) {
    return error(res, err.message, 500);
  }
};
