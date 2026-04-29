const FollowUpReminder = require('../models/FollowUpReminder');
const Lead = require('../models/Lead');
const { logActivity } = require('../services/leadScoringService');

const followUpController = {
  // POST /api/follow-ups
  async createFollowUp(req, res, next) {
    try {
      const { leadId, scheduledDate, notes } = req.body;
      const lead = await Lead.findById(leadId);
      if (!lead) return res.status(404).json({ error: 'Lead not found', details: {} });

      if (req.user.role === 'Agent' && lead.assignedTo?.toString() !== req.user._id.toString()) {
        return res.status(403).json({ error: 'Access forbidden', details: {} });
      }

      const followUp = new FollowUpReminder({
        leadId,
        agentId: req.user._id,
        scheduledDate: new Date(scheduledDate),
        notes,
        status: 'pending',
      });
      await followUp.save();
      await followUp.populate('agentId', 'name email');

      await logActivity({
        leadId,
        action: 'updated',
        performedBy: req.user._id,
        details: { followUp: followUp.toObject() },
        description: `Follow-up scheduled for ${new Date(scheduledDate).toLocaleDateString()} by ${req.user.name}`,
      });

      res.status(201).json({ message: 'Follow-up created', followUp });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/follow-ups/my (Agent sees their follow-ups)
  async getMyFollowUps(req, res, next) {
    try {
      const agentId = req.user.role === 'Agent' ? req.user._id : req.query.agentId;
      const query = agentId ? { agentId } : {};

      // Auto-mark overdue
      await FollowUpReminder.updateMany(
        { ...query, scheduledDate: { $lt: new Date() }, status: 'pending' },
        { $set: { status: 'overdue' } }
      );

      const followUps = await FollowUpReminder.find(query)
        .populate('leadId', 'name email phone propertyInterest score status lastActivityDate')
        .populate('agentId', 'name email')
        .sort({ scheduledDate: 1 });

      // Check stale leads (no activity for 7 days)
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const staleLeads = await Lead.find({
        assignedTo: agentId || req.user._id,
        lastActivityDate: { $lt: sevenDaysAgo },
        status: { $ne: 'Closed' },
      }).select('name email phone propertyInterest score lastActivityDate');

      res.json({ followUps, staleLeads });
    } catch (err) {
      next(err);
    }
  },

  // PUT /api/follow-ups/:id/complete
  async completeFollowUp(req, res, next) {
    try {
      const followUp = await FollowUpReminder.findById(req.params.id);
      if (!followUp) return res.status(404).json({ error: 'Follow-up not found', details: {} });

      if (req.user.role === 'Agent' && followUp.agentId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ error: 'Access forbidden', details: {} });
      }

      followUp.status = 'completed';
      followUp.completedAt = new Date();
      await followUp.save();

      await logActivity({
        leadId: followUp.leadId,
        action: 'follow_up_completed',
        performedBy: req.user._id,
        details: { followUpId: followUp._id },
        description: `Follow-up completed by ${req.user.name}`,
      });

      // Update lead last activity
      await Lead.findByIdAndUpdate(followUp.leadId, { lastActivityDate: new Date() });

      res.json({ message: 'Follow-up completed', followUp });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/follow-ups/suggestions (AI-style suggestions based on rules)
  async getSuggestions(req, res, next) {
    try {
      const agentId = req.user.role === 'Agent' ? req.user._id : req.query.agentId;
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);

      const suggestions = [];

      // High score leads with no recent activity
      const highPriorityStale = await Lead.find({
        assignedTo: agentId,
        score: 'High',
        lastActivityDate: { $lt: sevenDaysAgo },
        status: { $nin: ['Closed'] },
      }).limit(5);

      highPriorityStale.forEach((lead) => {
        suggestions.push({
          type: 'urgent',
          lead,
          message: `High priority lead "${lead.name}" has had no activity for over 7 days`,
          suggestedDate: new Date(Date.now() + 24 * 60 * 60 * 1000), // Tomorrow
        });
      });

      // In Progress > 14 days
      const stalledProgress = await Lead.find({
        assignedTo: agentId,
        status: 'In Progress',
        lastActivityDate: { $lt: fourteenDaysAgo },
      }).limit(5);

      stalledProgress.forEach((lead) => {
        suggestions.push({
          type: 'priority',
          lead,
          message: `"${lead.name}" has been In Progress for over 14 days`,
          suggestedDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        });
      });

      res.json({ suggestions });
    } catch (err) {
      next(err);
    }
  },
};

module.exports = followUpController;
