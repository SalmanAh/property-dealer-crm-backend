const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema({
  leadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', required: true },
  action: {
    type: String,
    enum: ['created', 'updated', 'assigned', 'status_changed', 'note_added', 'deleted', 'follow_up_completed', 'email_sent', 'score_changed'],
    required: true
  },
  performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
  description: { type: String, required: true },
}, { timestamps: true });

activityLogSchema.index({ leadId: 1, createdAt: -1 });

module.exports = mongoose.model('ActivityLog', activityLogSchema);
