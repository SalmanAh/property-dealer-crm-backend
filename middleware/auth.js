const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Verify JWT token
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided', details: {} });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.userId).select('-password');
    if (!user) {
      return res.status(401).json({ error: 'User not found', details: {} });
    }
    if (user.status === 'Inactive') {
      return res.status(401).json({ error: 'Account is inactive', details: {} });
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired', details: {} });
    }
    return res.status(401).json({ error: 'Invalid token', details: {} });
  }
};

// Admin only middleware
const adminOnly = (req, res, next) => {
  if (req.user.role !== 'Admin') {
    return res.status(403).json({ error: 'Access forbidden: Admins only', details: {} });
  }
  next();
};

// Agent only middleware
const agentOnly = (req, res, next) => {
  if (req.user.role !== 'Agent') {
    return res.status(403).json({ error: 'Access forbidden: Agents only', details: {} });
  }
  next();
};

// Admin or Agent middleware
const adminOrAgent = (req, res, next) => {
  if (!['Admin', 'Agent'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Access forbidden', details: {} });
  }
  next();
};

module.exports = { authenticate, adminOnly, agentOnly, adminOrAgent };
