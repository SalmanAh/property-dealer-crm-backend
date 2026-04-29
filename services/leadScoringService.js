const ActivityLog = require('../models/ActivityLog');

const logActivity = async ({ leadId, action, performedBy, details = {}, description }) => {
  try {
    const log = new ActivityLog({ leadId, action, performedBy, details, description });
    await log.save();
    return log;
  } catch (err) {
    console.error('Failed to log activity:', err.message);
  }
};

module.exports = { logActivity };
