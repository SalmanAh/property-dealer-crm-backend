const mongoose = require('mongoose');

const followUpReminderSchema = new mongoose.Schema({
  leadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', required: true },
  agentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  scheduledDate: { type: Date, required: true },
  status: { type: String, enum: ['pending', 'completed', 'overdue'], default: 'pending' },
  notes: { type: String, trim: true, default: '' },
  completedAt: { type: Date, default: null },
}, { timestamps: true });

followUpReminderSchema.index({ agentId: 1, status: 1 });
followUpReminderSchema.index({ leadId: 1 });
followUpReminderSchema.index({ scheduledDate: 1 });

module.exports = mongoose.model('FollowUpReminder', followUpReminderSchema);
