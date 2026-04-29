const rateLimit = require('express-rate-limit');

// Create limiters at app initialization time
const adminLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW || '60000'),
  max: parseInt(process.env.ADMIN_RATE_LIMIT || '200'),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later', details: {} },
  handler: (req, res, next, options) => {
    console.log(`Rate limit exceeded: ${req.user?.email || req.ip} at ${new Date().toISOString()}`);
    res.status(429).json(options.message);
  },
  skip: (req) => req.user?.role !== 'Admin',
});

const agentLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW || '60000'),
  max: parseInt(process.env.AGENT_RATE_LIMIT || '50'),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later', details: {} },
  handler: (req, res, next, options) => {
    console.log(`Rate limit exceeded: ${req.user?.email || req.ip} at ${new Date().toISOString()}`);
    res.status(429).json(options.message);
  },
  skip: (req) => req.user?.role === 'Admin',
});

// Role-based limiter that uses pre-created limiters
const roleBasedLimiter = (req, res, next) => {
  if (req.user?.role === 'Admin') {
    return adminLimiter(req, res, next);
  }
  return agentLimiter(req, res, next);
};

// General limiter for auth routes (prevent brute force)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 per 15 min
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts, please try again later', details: {} },
  handler: (req, res, next, options) => {
    console.log(`Auth rate limit exceeded: ${req.body?.email || req.ip} at ${new Date().toISOString()}`);
    res.status(429).json(options.message);
  },
});

module.exports = { roleBasedLimiter, authLimiter };
