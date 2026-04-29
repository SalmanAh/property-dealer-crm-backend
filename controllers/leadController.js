const Lead = require('../models/Lead');
const ActivityLog = require('../models/ActivityLog');
const FollowUpReminder = require('../models/FollowUpReminder');
const User = require('../models/User');
const emailService = require('../services/emailService');
const notificationService = require('../services/notificationService');
const { logActivity } = require('../services/leadScoringService');

const SCORE_ORDER = { High: 0, Medium: 1, Low: 2 };

const leadController = {
  // GET /api/leads
  async getLeads(req, res, next) {
    try {
      const { status, score, agentId, search, dateFrom, dateTo, page = 1, limit = 20 } = req.query;
      const filter = {};

      // RBAC: Agents only see their leads
      if (req.user.role === 'Agent') {
        filter.assignedTo = req.user._id;
      } else if (agentId) {
        filter.assignedTo = agentId;
      }

      if (status) filter.status = status;
      
      // Score-based filtering: support High/Medium/Low
      if (score) {
        if (Array.isArray(score)) {
          filter.score = { $in: score };
        } else {
          filter.score = score;
        }
      }
      
      if (dateFrom || dateTo) {
        filter.createdAt = {};
        if (dateFrom) filter.createdAt.$gte = new Date(dateFrom);
        if (dateTo) filter.createdAt.$lte = new Date(dateTo);
      }
      if (search) {
        filter.$or = [
          { name: { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } },
          { phone: { $regex: search, $options: 'i' } },
        ];
      }

      const skip = (parseInt(page) - 1) * parseInt(limit);
      const total = await Lead.countDocuments(filter);
      const leads = await Lead.find(filter)
        .populate('assignedTo', 'name email phone')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit));

      // Sort by score priority
      leads.sort((a, b) => (SCORE_ORDER[a.score] ?? 3) - (SCORE_ORDER[b.score] ?? 3));

      res.json({ leads, total, page: parseInt(page), limit: parseInt(limit), totalPages: Math.ceil(total / parseInt(limit)) });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/leads/:id
  async getLeadById(req, res, next) {
    try {
      const lead = await Lead.findById(req.params.id).populate('assignedTo', 'name email phone');
      if (!lead) return res.status(404).json({ error: 'Lead not found', details: {} });

      // RBAC check for agents
      if (req.user.role === 'Agent' && lead.assignedTo?._id.toString() !== req.user._id.toString()) {
        return res.status(403).json({ error: 'Access forbidden', details: {} });
      }

      const activities = await ActivityLog.find({ leadId: lead._id })
        .populate('performedBy', 'name email')
        .sort({ createdAt: -1 });

      const followUps = await FollowUpReminder.find({ leadId: lead._id })
        .populate('agentId', 'name email')
        .sort({ scheduledDate: 1 });

      res.json({ lead, activities, followUps });
    } catch (err) {
      next(err);
    }
  },

  // POST /api/leads
  async createLead(req, res, next) {
    try {
      const { name, email, phone, propertyInterest, budget, notes, status, assignedTo, source } = req.body;

      const lead = new Lead({ name, email, phone, propertyInterest, budget, notes, status, assignedTo: assignedTo || null, source });
      await lead.save();
      await lead.populate('assignedTo', 'name email phone');

      // Log activity
      await logActivity({
        leadId: lead._id,
        action: 'created',
        performedBy: req.user._id,
        details: { lead: lead.toObject() },
        description: `Lead created by ${req.user.name}`,
      });

      // Real-time notification
      notificationService.newLead(lead);

      // Email admins
      const admins = await User.find({ role: 'Admin', status: 'Active' }).select('email');
      emailService.sendNewLeadNotification(admins.map((a) => a.email), lead);

      res.status(201).json({ message: 'Lead created successfully', lead });
    } catch (err) {
      next(err);
    }
  },

  // PUT /api/leads/:id
  async updateLead(req, res, next) {
    try {
      const lead = await Lead.findById(req.params.id);
      if (!lead) return res.status(404).json({ error: 'Lead not found', details: {} });

      // RBAC check
      if (req.user.role === 'Agent' && lead.assignedTo?.toString() !== req.user._id.toString()) {
        return res.status(403).json({ error: 'Access forbidden', details: {} });
      }

      const before = lead.toObject();
      const updates = req.body;
      const oldScore = lead.score;
      const oldStatus = lead.status;

      Object.assign(lead, updates);
      lead.lastActivityDate = new Date();
      await lead.save();
      await lead.populate('assignedTo', 'name email phone');

      const after = lead.toObject();

      await logActivity({
        leadId: lead._id,
        action: 'updated',
        performedBy: req.user._id,
        details: { before, after },
        description: `Lead updated by ${req.user.name}`,
      });

      // Log score change
      if (lead.score !== oldScore) {
        await logActivity({
          leadId: lead._id,
          action: 'score_changed',
          performedBy: req.user._id,
          details: { from: oldScore, to: lead.score },
          description: `Score changed from ${oldScore} to ${lead.score}`,
        });
      }

      // Log status change & send email on closure
      if (updates.status && updates.status !== oldStatus) {
        await logActivity({
          leadId: lead._id,
          action: 'status_changed',
          performedBy: req.user._id,
          details: { from: oldStatus, to: updates.status },
          description: `Status changed from ${oldStatus} to ${updates.status}`,
        });

        if (updates.status === 'Closed' && lead.assignedTo) {
          const agent = await User.findById(lead.assignedTo._id);
          if (agent) emailService.sendLeadClosureNotification(agent.email, agent.name, lead);
        }
      }

      notificationService.leadUpdated(lead);
      res.json({ message: 'Lead updated successfully', lead });
    } catch (err) {
      next(err);
    }
  },

  // DELETE /api/leads/:id
  async deleteLead(req, res, next) {
    try {
      const lead = await Lead.findById(req.params.id);
      if (!lead) return res.status(404).json({ error: 'Lead not found', details: {} });

      await logActivity({
        leadId: lead._id,
        action: 'deleted',
        performedBy: req.user._id,
        details: { lead: lead.toObject() },
        description: `Lead deleted by ${req.user.name}`,
      });

      // Cascade delete
      await ActivityLog.deleteMany({ leadId: lead._id });
      await FollowUpReminder.deleteMany({ leadId: lead._id });
      await Lead.findByIdAndDelete(req.params.id);

      notificationService.leadDeleted(req.params.id);
      res.json({ message: 'Lead deleted successfully' });
    } catch (err) {
      next(err);
    }
  },

  // POST /api/leads/:id/assign
  async assignLead(req, res, next) {
    try {
      const { agentId } = req.body;
      const lead = await Lead.findById(req.params.id);
      if (!lead) return res.status(404).json({ error: 'Lead not found', details: {} });

      const agent = await User.findById(agentId);
      if (!agent || agent.role !== 'Agent') {
        return res.status(400).json({ error: 'Invalid agent ID', details: {} });
      }

      lead.assignedTo = agentId;
      lead.status = 'Assigned';
      lead.lastActivityDate = new Date();
      await lead.save();
      await lead.populate('assignedTo', 'name email phone');

      await logActivity({
        leadId: lead._id,
        action: 'assigned',
        performedBy: req.user._id,
        details: { agentId, agentName: agent.name },
        description: `Lead assigned to ${agent.name} by ${req.user.name}`,
      });

      notificationService.leadAssigned(agentId, lead);
      emailService.sendLeadAssignmentNotification(agent.email, agent.name, lead);

      res.json({ message: 'Lead assigned successfully', lead });
    } catch (err) {
      next(err);
    }
  },

  // POST /api/leads/:id/note
  async addNote(req, res, next) {
    try {
      const { notes } = req.body;
      const lead = await Lead.findById(req.params.id);
      if (!lead) return res.status(404).json({ error: 'Lead not found', details: {} });

      if (req.user.role === 'Agent' && lead.assignedTo?.toString() !== req.user._id.toString()) {
        return res.status(403).json({ error: 'Access forbidden', details: {} });
      }

      const oldNote = lead.notes;
      lead.notes = notes;
      lead.lastActivityDate = new Date();
      await lead.save();

      await logActivity({
        leadId: lead._id,
        action: 'note_added',
        performedBy: req.user._id,
        details: { oldNote, newNote: notes },
        description: `Note added by ${req.user.name}`,
      });

      res.json({ message: 'Note added successfully', lead });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/leads/:id/whatsapp
  async getWhatsAppLink(req, res, next) {
    try {
      const lead = await Lead.findById(req.params.id);
      if (!lead) return res.status(404).json({ error: 'Lead not found', details: {} });

      let phone = lead.phone.replace(/\D/g, '');
      if (phone.startsWith('0')) phone = '92' + phone.slice(1);
      else if (!phone.startsWith('92')) phone = '92' + phone;

      const link = `https://wa.me/${phone}`;
      res.json({ link, phone });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/leads/:id/activity
  async getActivityTimeline(req, res, next) {
    try {
      const { actionType, page = 1, limit = 20 } = req.query;
      const lead = await Lead.findById(req.params.id);
      if (!lead) return res.status(404).json({ error: 'Lead not found', details: {} });

      // RBAC check for agents
      if (req.user.role === 'Agent' && lead.assignedTo?.toString() !== req.user._id.toString()) {
        return res.status(403).json({ error: 'Access forbidden', details: {} });
      }

      const filter = { leadId: lead._id };

      // Filter by action type(s)
      if (actionType) {
        if (Array.isArray(actionType)) {
          filter.action = { $in: actionType };
        } else {
          filter.action = actionType;
        }
      }

      const skip = (parseInt(page) - 1) * parseInt(limit);
      const total = await ActivityLog.countDocuments(filter);
      
      const activities = await ActivityLog.find(filter)
        .populate('performedBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit));

      // Format activities with human-readable descriptions and timestamps
      const { formatActivityEntries, formatTimestampISO, formatTimestampRelative } = require('../services/activityTimelineService');
      const formattedActivities = formatActivityEntries(activities);

      res.json({
        activities: formattedActivities,
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit)),
      });
    } catch (err) {
      next(err);
    }
  },
};

module.exports = leadController;
