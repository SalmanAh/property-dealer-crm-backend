const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const emailService = require('../services/emailService');

const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRATION || '24h',
  });
};

const generateResetToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

const authController = {
  // POST /api/auth/signup
  async signup(req, res, next) {
    try {
      const { name, email, password, role, phone } = req.body;

      const existing = await User.findOne({ email });
      if (existing) {
        return res.status(409).json({ error: 'Email already registered', details: {} });
      }

      const user = new User({ name, email, password, role: role || 'Agent', phone });
      await user.save();

      const token = generateToken(user._id);
      res.status(201).json({ message: 'User created successfully', user, token });
    } catch (err) {
      next(err);
    }
  },

  // POST /api/auth/login
  async login(req, res, next) {
    try {
      const { email, password } = req.body;

      const user = await User.findOne({ email });
      if (!user) {
        return res.status(401).json({ error: 'Invalid credentials', details: {} });
      }

      const isMatch = await user.comparePassword(password);
      if (!isMatch) {
        return res.status(401).json({ error: 'Invalid credentials', details: {} });
      }

      if (user.status === 'Inactive') {
        return res.status(401).json({ error: 'Account is inactive', details: {} });
      }

      const token = generateToken(user._id);
      res.json({ message: 'Login successful', user, token });
    } catch (err) {
      next(err);
    }
  },

  // POST /api/auth/logout
  async logout(req, res) {
    // JWT is stateless; client should discard token
    res.json({ message: 'Logged out successfully' });
  },

  // GET /api/auth/me
  async me(req, res) {
    res.json({ user: req.user });
  },

  // POST /api/auth/request-password-reset
  async requestPasswordReset(req, res, next) {
    try {
      const { email } = req.body;

      const user = await User.findOne({ email });
      if (!user) {
        // Don't reveal if email exists for security
        return res.status(200).json({ message: 'If an account exists with this email, a password reset link has been sent.' });
      }

      // Generate reset token
      const resetToken = generateResetToken();
      const resetTokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
      
      // Set token and expiration (1 hour)
      user.passwordResetToken = resetTokenHash;
      user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();

      // Send email with reset link
      await emailService.sendPasswordResetEmail(user.email, user.name, resetToken);

      res.status(200).json({ message: 'If an account exists with this email, a password reset link has been sent.' });
    } catch (err) {
      next(err);
    }
  },

  // POST /api/auth/reset-password
  async resetPassword(req, res, next) {
    try {
      const { token, password } = req.body;

      // Hash the token to compare with stored hash
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

      // Find user with matching token and valid expiration
      const user = await User.findOne({
        passwordResetToken: tokenHash,
        passwordResetExpires: { $gt: new Date() },
      });

      if (!user) {
        return res.status(400).json({ error: 'Invalid or expired reset token', details: {} });
      }

      // Update password
      user.password = password;
      user.passwordResetToken = null;
      user.passwordResetExpires = null;
      await user.save();

      // Send confirmation email
      await emailService.sendPasswordResetConfirmation(user.email, user.name);

      res.status(200).json({ message: 'Password has been reset successfully. You can now log in with your new password.' });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/auth/validate-reset-token/:token
  async validateResetToken(req, res, next) {
    try {
      const { token } = req.params;

      // Hash the token to compare with stored hash
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

      // Find user with matching token and valid expiration
      const user = await User.findOne({
        passwordResetToken: tokenHash,
        passwordResetExpires: { $gt: new Date() },
      });

      if (!user) {
        return res.status(400).json({ error: 'Invalid or expired reset token', details: {} });
      }

      res.status(200).json({ message: 'Token is valid', valid: true });
    } catch (err) {
      next(err);
    }
  },
};

module.exports = authController;
