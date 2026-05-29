const SecurityLog = require('../model/securityLogModel');

const logSecurityEvent = async (payload) => {
    try {
        await SecurityLog.createLog(payload);
    } catch (err) {
        console.error('Security Log Error:', err.message);
    }
};

module.exports = {
    logSecurityEvent
};
