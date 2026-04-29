const Lead = require('../models/Lead');
const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');

const analyticsController = {
  // GET /api/analytics/overview
  async getOverview(req, res, next) {
    try {
      const { dateFrom, dateTo } = req.query;
      
      // Validate date format (ISO 8601)
      if (dateFrom && isNaN(new Date(dateFrom).getTime())) {
        return res.status(400).json({ error: 'Invalid dateFrom format. Use ISO 8601 (YYYY-MM-DD)', details: {} });
      }
      if (dateTo && isNaN(new Date(dateTo).getTime())) {
        return res.status(400).json({ error: 'Invalid dateTo format. Use ISO 8601 (YYYY-MM-DD)', details: {} });
      }

      const dateFilter = {};
      if (dateFrom) dateFilter.$gte = new Date(dateFrom);
      if (dateTo) {
        const endDate = new Date(dateTo);
        endDate.setHours(23, 59, 59, 999);
        dateFilter.$lte = endDate;
      }

      const baseFilter = Object.keys(dateFilter).length ? { createdAt: dateFilter } : {};

      // Total leads
      const totalLeads = await Lead.countDocuments(baseFilter);

      // By status
      const statusCounts = await Lead.aggregate([
        { $match: baseFilter },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]);

      // By score/priority
      const scoreCounts = await Lead.aggregate([
        { $match: baseFilter },
        { $group: { _id: '$score', count: { $sum: 1 } } },
      ]);

      // This month (or within date range if specified)
      let monthStart;
      if (dateFrom) {
        monthStart = new Date(dateFrom);
      } else {
        const now = new Date();
        monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      }
      
      const leadsThisMonth = await Lead.countDocuments({ 
        createdAt: { 
          $gte: monthStart,
          ...(dateTo ? { $lte: new Date(dateTo) } : {})
        } 
      });

      // Active agents
      const activeAgents = await User.countDocuments({ role: 'Agent', status: 'Active' });

      // Format status/score counts
      const formatCounts = (arr) => {
        const result = {};
        arr.forEach((item) => { result[item._id] = item.count; });
        return result;
      };

      res.json({
        totalLeads,
        statusCounts: formatCounts(statusCounts),
        scoreCounts: formatCounts(scoreCounts),
        leadsThisMonth,
        activeAgents,
        dateRange: {
          from: dateFrom || null,
          to: dateTo || null,
        },
      });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/analytics/agents
  async getAgentPerformance(req, res, next) {
    try {
      const { sortBy = 'closedCount', sortOrder = 'desc' } = req.query;

      // Validate sort parameters
      const validSortFields = ['assignedCount', 'inProgressCount', 'closedCount', 'avgScore', 'conversionRate'];
      if (!validSortFields.includes(sortBy)) {
        return res.status(400).json({ 
          error: `Invalid sortBy. Must be one of: ${validSortFields.join(', ')}`, 
          details: {} 
        });
      }

      const validSortOrders = ['asc', 'desc'];
      if (!validSortOrders.includes(sortOrder)) {
        return res.status(400).json({ 
          error: 'Invalid sortOrder. Must be "asc" or "desc"', 
          details: {} 
        });
      }

      const agents = await User.find({ role: 'Agent', status: 'Active' }).select('name email phone');

      const performance = await Promise.all(
        agents.map(async (agent) => {
          const assigned = await Lead.countDocuments({ assignedTo: agent._id });
          const inProgress = await Lead.countDocuments({ assignedTo: agent._id, status: 'In Progress' });
          const closed = await Lead.countDocuments({ assignedTo: agent._id, status: 'Closed' });

          const scoreResult = await Lead.aggregate([
            { $match: { assignedTo: agent._id } },
            { $group: { _id: '$score', count: { $sum: 1 } } },
          ]);
          const scores = {};
          scoreResult.forEach((s) => { scores[s._id] = s.count; });

          // Calculate average score numerically
          const scoreValues = { High: 3, Medium: 2, Low: 1 };
          let totalScore = 0;
          let scoreCount = 0;
          Object.entries(scores).forEach(([score, count]) => {
            totalScore += (scoreValues[score] || 0) * count;
            scoreCount += count;
          });
          const avgScore = scoreCount > 0 ? (totalScore / scoreCount).toFixed(2) : 0;

          const conversionRate = assigned > 0 ? Math.round((closed / assigned) * 100) : 0;

          return {
            agent: { _id: agent._id, name: agent.name, email: agent.email },
            assignedCount: assigned,
            inProgressCount: inProgress,
            closedCount: closed,
            scores,
            avgScore: parseFloat(avgScore),
            conversionRate,
          };
        })
      );

      // Sort performance data
      const sortMap = {
        assignedCount: 'assignedCount',
        inProgressCount: 'inProgressCount',
        closedCount: 'closedCount',
        avgScore: 'avgScore',
        conversionRate: 'conversionRate',
      };

      const sortField = sortMap[sortBy];
      performance.sort((a, b) => {
        const aVal = a[sortField];
        const bVal = b[sortField];
        return sortOrder === 'desc' ? bVal - aVal : aVal - bVal;
      });

      res.json({ performance });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/analytics/recent-activity
  async getRecentActivity(req, res, next) {
    try {
      const activities = await ActivityLog.find()
        .populate('performedBy', 'name')
        .populate('leadId', 'name')
        .sort({ createdAt: -1 })
        .limit(20);

      res.json({ activities });
    } catch (err) {
      next(err);
    }
  },
};

module.exports = analyticsController;
