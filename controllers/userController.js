const User = require('../models/User');
const Lead = require('../models/Lead');

const userController = {
  // GET /api/users (Admin only)
  async getUsers(req, res, next) {
    try {
      const users = await User.find().sort({ createdAt: -1 });
      res.json({ users });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/users/agents (Admin only) - for assignment dropdown
  async getAgents(req, res, next) {
    try {
      const agents = await User.find({ role: 'Agent', status: 'Active' }).select('name email phone status');
      res.json({ agents });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/users/:id
  async getUserById(req, res, next) {
    try {
      const user = await User.findById(req.params.id);
      if (!user) return res.status(404).json({ error: 'User not found', details: {} });

      // Agents can only view their own profile
      if (req.user.role === 'Agent' && req.user._id.toString() !== req.params.id) {
        return res.status(403).json({ error: 'Access forbidden', details: {} });
      }

      res.json({ user });
    } catch (err) {
      next(err);
    }
  },

  // PUT /api/users/:id
  async updateUser(req, res, next) {
    try {
      const { name, phone, status, role } = req.body;

      // Agents can only update their own profile (not role/status)
      if (req.user.role === 'Agent' && req.user._id.toString() !== req.params.id) {
        return res.status(403).json({ error: 'Access forbidden', details: {} });
      }

      const updates = {};
      if (name) updates.name = name;
      if (phone) updates.phone = phone;
      if (req.user.role === 'Admin') {
        if (status) updates.status = status;
        if (role) updates.role = role;
      }

      const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true });
      if (!user) return res.status(404).json({ error: 'User not found', details: {} });

      res.json({ message: 'User updated successfully', user });
    } catch (err) {
      next(err);
    }
  },

  // DELETE /api/users/:id (Admin only)
  async deleteUser(req, res, next) {
    try {
      const user = await User.findByIdAndDelete(req.params.id);
      if (!user) return res.status(404).json({ error: 'User not found', details: {} });
      res.json({ message: 'User deleted successfully' });
    } catch (err) {
      next(err);
    }
  },
};

module.exports = userController;
