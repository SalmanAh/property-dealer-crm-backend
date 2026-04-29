/**
 * Activity Timeline Service
 * Provides utilities for formatting and managing activity logs
 */

const ACTION_DESCRIPTIONS = {
  created: 'Lead created',
  updated: 'Lead updated',
  assigned: 'Lead assigned',
  status_changed: 'Status changed',
  note_added: 'Note added',
  deleted: 'Lead deleted',
  follow_up_completed: 'Follow-up completed',
  email_sent: 'Email sent',
  score_changed: 'Score changed',
};

const ACTION_ICONS = {
  created: 'add_circle',
  updated: 'edit',
  assigned: 'person_add',
  status_changed: 'sync_alt',
  note_added: 'note_add',
  deleted: 'delete',
  follow_up_completed: 'check_circle',
  email_sent: 'mail',
  score_changed: 'trending_up',
};

const ACTION_COLORS = {
  created: 'indigo',
  updated: 'slate',
  assigned: 'indigo',
  status_changed: 'orange',
  note_added: 'slate',
  deleted: 'red',
  follow_up_completed: 'green',
  email_sent: 'blue',
  score_changed: 'amber',
};

/**
 * Format a single activity log entry for display
 * @param {Object} activity - Activity log document
 * @returns {Object} Formatted activity entry
 */
function formatActivityEntry(activity) {
  const baseDescription = ACTION_DESCRIPTIONS[activity.action] || 'Unknown action';
  let fullDescription = baseDescription;

  // Add context-specific details
  if (activity.action === 'status_changed' && activity.details?.from && activity.details?.to) {
    fullDescription = `Status changed from ${activity.details.from} to ${activity.details.to}`;
  } else if (activity.action === 'score_changed' && activity.details?.from && activity.details?.to) {
    fullDescription = `Score changed from ${activity.details.from} to ${activity.details.to}`;
  } else if (activity.action === 'assigned' && activity.details?.agentName) {
    fullDescription = `Lead assigned to ${activity.details.agentName}`;
  } else if (activity.action === 'note_added') {
    fullDescription = `Note added`;
  } else if (activity.description) {
    fullDescription = activity.description;
  }

  return {
    _id: activity._id,
    action: activity.action,
    description: fullDescription,
    actor: activity.performedBy?.name || 'Unknown',
    timestamp: activity.createdAt,
    icon: ACTION_ICONS[activity.action] || 'info',
    color: ACTION_COLORS[activity.action] || 'slate',
    details: activity.details || {},
  };
}

/**
 * Format multiple activity entries
 * @param {Array} activities - Array of activity log documents
 * @returns {Array} Array of formatted activity entries
 */
function formatActivityEntries(activities) {
  return activities.map(formatActivityEntry);
}

/**
 * Format timestamp as ISO 8601
 * @param {Date} date - Date to format
 * @returns {string} ISO 8601 formatted date
 */
function formatTimestampISO(date) {
  return new Date(date).toISOString();
}

/**
 * Format timestamp as relative time (e.g., "2 hours ago")
 * @param {Date} date - Date to format
 * @returns {string} Relative time string
 */
function formatTimestampRelative(date) {
  const now = new Date();
  const diff = now - new Date(date);
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (seconds < 60) return 'just now';
  if (minutes < 60) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
  if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  if (days < 7) return `${days} day${days > 1 ? 's' : ''} ago`;
  
  return formatTimestampISO(date);
}

/**
 * Get human-readable description for an action type
 * @param {string} action - Action type
 * @param {Object} details - Action details
 * @returns {string} Human-readable description
 */
function getActionDescription(action, details = {}) {
  let description = ACTION_DESCRIPTIONS[action] || 'Unknown action';

  if (action === 'status_changed' && details.from && details.to) {
    description = `Status changed from ${details.from} to ${details.to}`;
  } else if (action === 'score_changed' && details.from && details.to) {
    description = `Score changed from ${details.from} to ${details.to}`;
  } else if (action === 'assigned' && details.agentName) {
    description = `Lead assigned to ${details.agentName}`;
  }

  return description;
}

module.exports = {
  formatActivityEntry,
  formatActivityEntries,
  formatTimestampISO,
  formatTimestampRelative,
  getActionDescription,
  ACTION_DESCRIPTIONS,
  ACTION_ICONS,
  ACTION_COLORS,
};
