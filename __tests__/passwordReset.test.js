const request = require('supertest');
const mongoose = require('mongoose');
const User = require('../models/User');
const emailService = require('../services/emailService');

// Mock the email service
jest.mock('../services/emailService');

// Mock server setup
let app;

beforeAll(async () => {
  // Connect to test database
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/property-crm-test';
  await mongoose.connect(mongoUri, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });

  // Import app after database connection
  app = require('../server');
});

afterAll(async () => {
  // Clean up
  await User.deleteMany({});
  await mongoose.connection.close();
});

describe('Password Reset Functionality', () => {
  let testUser;

  beforeEach(async () => {
    // Clear users collection
    await User.deleteMany({});

    // Create a test user
    testUser = new User({
      name: 'Test User',
      email: 'test@example.com',
      password: 'TestPassword123!',
      role: 'Agent',
    });
    await testUser.save();

    // Clear email service mocks
    jest.clearAllMocks();
  });

  describe('POST /api/auth/request-password-reset', () => {
    it('should send password reset email for valid email', async () => {
      const response = await request(app)
        .post('/api/auth/request-password-reset')
        .send({ email: 'test@example.com' });

      expect(response.status).toBe(200);
      expect(response.body.message).toContain('password reset link has been sent');
      expect(emailService.sendPasswordResetEmail).toHaveBeenCalled();
    });

    it('should not reveal if email exists (security)', async () => {
      const response = await request(app)
        .post('/api/auth/request-password-reset')
        .send({ email: 'nonexistent@example.com' });

      expect(response.status).toBe(200);
      expect(response.body.message).toContain('password reset link has been sent');
    });

    it('should set password reset token and expiration', async () => {
      await request(app)
        .post('/api/auth/request-password-reset')
        .send({ email: 'test@example.com' });

      const updatedUser = await User.findById(testUser._id);
      expect(updatedUser.passwordResetToken).toBeTruthy();
      expect(updatedUser.passwordResetExpires).toBeTruthy();
      expect(updatedUser.passwordResetExpires.getTime()).toBeGreaterThan(Date.now());
    });

    it('should set token expiration to 1 hour', async () => {
      const beforeTime = Date.now();
      await request(app)
        .post('/api/auth/request-password-reset')
        .send({ email: 'test@example.com' });

      const updatedUser = await User.findById(testUser._id);
      const expirationTime = updatedUser.passwordResetExpires.getTime();
      const expectedExpiration = beforeTime + 60 * 60 * 1000; // 1 hour

      // Allow 5 second tolerance
      expect(Math.abs(expirationTime - expectedExpiration)).toBeLessThan(5000);
    });

    it('should reject invalid email format', async () => {
      const response = await request(app)
        .post('/api/auth/request-password-reset')
        .send({ email: 'invalid-email' });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Validation failed');
    });

    it('should reject missing email', async () => {
      const response = await request(app)
        .post('/api/auth/request-password-reset')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Validation failed');
    });
  });

  describe('POST /api/auth/reset-password', () => {
    let resetToken;

    beforeEach(async () => {
      // Generate a reset token
      const response = await request(app)
        .post('/api/auth/request-password-reset')
        .send({ email: 'test@example.com' });

      // Get the token from the user (in real scenario, it's sent via email)
      const user = await User.findById(testUser._id);
      resetToken = user.passwordResetToken; // This is the unhashed token
    });

    it('should reset password with valid token', async () => {
      const newPassword = 'NewPassword123!';
      const response = await request(app)
        .post('/api/auth/reset-password')
        .send({ token: resetToken, password: newPassword });

      expect(response.status).toBe(200);
      expect(response.body.message).toContain('Password has been reset successfully');
    });

    it('should allow login with new password after reset', async () => {
      const newPassword = 'NewPassword123!';
      await request(app)
        .post('/api/auth/reset-password')
        .send({ token: resetToken, password: newPassword });

      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({ email: 'test@example.com', password: newPassword });

      expect(loginResponse.status).toBe(200);
      expect(loginResponse.body.token).toBeTruthy();
    });

    it('should clear reset token after successful reset', async () => {
      const newPassword = 'NewPassword123!';
      await request(app)
        .post('/api/auth/reset-password')
        .send({ token: resetToken, password: newPassword });

      const updatedUser = await User.findById(testUser._id);
      expect(updatedUser.passwordResetToken).toBeNull();
      expect(updatedUser.passwordResetExpires).toBeNull();
    });

    it('should send confirmation email after reset', async () => {
      const newPassword = 'NewPassword123!';
      await request(app)
        .post('/api/auth/reset-password')
        .send({ token: resetToken, password: newPassword });

      expect(emailService.sendPasswordResetConfirmation).toHaveBeenCalledWith(
        'test@example.com',
        'Test User'
      );
    });

    it('should reject invalid token', async () => {
      const response = await request(app)
        .post('/api/auth/reset-password')
        .send({ token: 'invalid-token', password: 'NewPassword123!' });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Invalid or expired');
    });

    it('should reject expired token', async () => {
      // Set token expiration to past
      const user = await User.findById(testUser._id);
      user.passwordResetExpires = new Date(Date.now() - 1000);
      await user.save();

      const response = await request(app)
        .post('/api/auth/reset-password')
        .send({ token: resetToken, password: 'NewPassword123!' });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Invalid or expired');
    });

    it('should reject weak password', async () => {
      const response = await request(app)
        .post('/api/auth/reset-password')
        .send({ token: resetToken, password: 'weak' });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Validation failed');
    });

    it('should reject password without uppercase', async () => {
      const response = await request(app)
        .post('/api/auth/reset-password')
        .send({ token: resetToken, password: 'newpassword123!' });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Validation failed');
    });

    it('should reject password without lowercase', async () => {
      const response = await request(app)
        .post('/api/auth/reset-password')
        .send({ token: resetToken, password: 'NEWPASSWORD123!' });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Validation failed');
    });

    it('should reject password without number', async () => {
      const response = await request(app)
        .post('/api/auth/reset-password')
        .send({ token: resetToken, password: 'NewPassword!' });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Validation failed');
    });

    it('should reject password without special character', async () => {
      const response = await request(app)
        .post('/api/auth/reset-password')
        .send({ token: resetToken, password: 'NewPassword123' });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Validation failed');
    });

    it('should hash new password with bcrypt', async () => {
      const newPassword = 'NewPassword123!';
      await request(app)
        .post('/api/auth/reset-password')
        .send({ token: resetToken, password: newPassword });

      const updatedUser = await User.findById(testUser._id);
      const isPasswordMatch = await updatedUser.comparePassword(newPassword);
      expect(isPasswordMatch).toBe(true);
    });

    it('should not allow old password after reset', async () => {
      const newPassword = 'NewPassword123!';
      await request(app)
        .post('/api/auth/reset-password')
        .send({ token: resetToken, password: newPassword });

      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({ email: 'test@example.com', password: 'TestPassword123!' });

      expect(loginResponse.status).toBe(401);
    });
  });

  describe('GET /api/auth/validate-reset-token/:token', () => {
    let resetToken;

    beforeEach(async () => {
      // Generate a reset token
      await request(app)
        .post('/api/auth/request-password-reset')
        .send({ email: 'test@example.com' });

      // Get the token from the user
      const user = await User.findById(testUser._id);
      resetToken = user.passwordResetToken;
    });

    it('should validate valid token', async () => {
      const response = await request(app)
        .get(`/api/auth/validate-reset-token/${resetToken}`);

      expect(response.status).toBe(200);
      expect(response.body.valid).toBe(true);
    });

    it('should reject invalid token', async () => {
      const response = await request(app)
        .get('/api/auth/validate-reset-token/invalid-token');

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Invalid or expired');
    });

    it('should reject expired token', async () => {
      // Set token expiration to past
      const user = await User.findById(testUser._id);
      user.passwordResetExpires = new Date(Date.now() - 1000);
      await user.save();

      const response = await request(app)
        .get(`/api/auth/validate-reset-token/${resetToken}`);

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Invalid or expired');
    });
  });

  describe('Security and Edge Cases', () => {
    it('should not allow token reuse after password reset', async () => {
      // Request password reset
      await request(app)
        .post('/api/auth/request-password-reset')
        .send({ email: 'test@example.com' });

      const user = await User.findById(testUser._id);
      const resetToken = user.passwordResetToken;

      // Reset password
      await request(app)
        .post('/api/auth/reset-password')
        .send({ token: resetToken, password: 'NewPassword123!' });

      // Try to use same token again
      const response = await request(app)
        .post('/api/auth/reset-password')
        .send({ token: resetToken, password: 'AnotherPassword123!' });

      expect(response.status).toBe(400);
    });

    it('should generate different tokens for multiple requests', async () => {
      // First request
      await request(app)
        .post('/api/auth/request-password-reset')
        .send({ email: 'test@example.com' });

      const user1 = await User.findById(testUser._id);
      const token1 = user1.passwordResetToken;

      // Reset the token
      await User.updateOne({ _id: testUser._id }, { passwordResetToken: null });

      // Second request
      await request(app)
        .post('/api/auth/request-password-reset')
        .send({ email: 'test@example.com' });

      const user2 = await User.findById(testUser._id);
      const token2 = user2.passwordResetToken;

      expect(token1).not.toBe(token2);
    });

    it('should handle multiple users independently', async () => {
      // Create second user
      const user2 = new User({
        name: 'Test User 2',
        email: 'test2@example.com',
        password: 'TestPassword123!',
        role: 'Agent',
      });
      await user2.save();

      // Request reset for both users
      await request(app)
        .post('/api/auth/request-password-reset')
        .send({ email: 'test@example.com' });

      await request(app)
        .post('/api/auth/request-password-reset')
        .send({ email: 'test2@example.com' });

      const updatedUser1 = await User.findById(testUser._id);
      const updatedUser2 = await User.findById(user2._id);

      expect(updatedUser1.passwordResetToken).not.toBe(updatedUser2.passwordResetToken);
    });

    it('should rate limit password reset requests', async () => {
      // Make multiple requests rapidly
      const requests = [];
      for (let i = 0; i < 10; i++) {
        requests.push(
          request(app)
            .post('/api/auth/request-password-reset')
            .send({ email: 'test@example.com' })
        );
      }

      const responses = await Promise.all(requests);
      const rateLimitedResponses = responses.filter(r => r.status === 429);

      // At least some should be rate limited
      expect(rateLimitedResponses.length).toBeGreaterThan(0);
    });
  });
});
