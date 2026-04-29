const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { validate, schemas } = require('../middleware/validation');
const { authenticate } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');

router.post('/signup', authLimiter, validate(schemas.signup), authController.signup);
router.post('/login', authLimiter, validate(schemas.login), authController.login);
router.post('/logout', authenticate, authController.logout);
router.get('/me', authenticate, authController.me);
router.post('/request-password-reset', authLimiter, validate(schemas.requestPasswordReset), authController.requestPasswordReset);
router.post('/reset-password', authLimiter, validate(schemas.resetPassword), authController.resetPassword);
router.get('/validate-reset-token/:token', authController.validateResetToken);

module.exports = router;
