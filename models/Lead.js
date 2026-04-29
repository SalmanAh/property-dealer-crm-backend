const mongoose = require('mongoose');

const calculateScore = (budget) => {
  if (budget > 20000000) return 'High';
  if (budget >= 10000000) return 'Medium';
  return 'Low';
};

const leadSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true },
  phone: { type: String, required: true, trim: true },
  propertyInterest: { type: String, required: true, trim: true },
  budget: { type: Number, required: true, min: 0 },
  score: { type: String, enum: ['High', 'Medium', 'Low'], default: 'Low' },
  status: { type: String, enum: ['New', 'Assigned', 'In Progress', 'Closed'], default: 'New' },
  notes: { type: String, trim: true, default: '' },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  source: { type: String, enum: ['Facebook Ads', 'Walk-in', 'Website', 'Other'], default: 'Other' },
  isStale: { type: Boolean, default: false },
  lastActivityDate: { type: Date, default: Date.now },
}, { timestamps: true });

// Auto-calculate score before saving
leadSchema.pre('save', function () {
  if (this.isModified('budget') || this.isNew) {
    this.score = calculateScore(this.budget);
  }
});

// Index for performance
leadSchema.index({ status: 1 });
leadSchema.index({ score: 1 });
leadSchema.index({ assignedTo: 1 });
leadSchema.index({ createdAt: -1 });
leadSchema.index({ name: 'text', email: 'text', phone: 'text' });

module.exports = mongoose.model('Lead', leadSchema);
module.exports.calculateScore = calculateScore;
