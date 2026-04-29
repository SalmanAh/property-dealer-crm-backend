# Password Reset Functionality Documentation

## Overview

The password reset functionality provides a secure mechanism for users to reset their forgotten passwords. The implementation follows security best practices including:

- Secure token generation using cryptographic randomness
- Token hashing before storage (SHA-256)
- Time-limited tokens (1-hour expiration)
- Email-based verification
- Password strength validation
- Rate limiting on reset requests
- Session invalidation after password change

## Architecture

### Components

1. **User Model** (`Backend/models/User.js`)
   - `passwordResetToken`: Hashed reset token stored in database
   - `passwordResetExpires`: Token expiration timestamp

2. **Auth Controller** (`Backend/controllers/authController.js`)
   - `requestPasswordReset()`: Initiates password reset process
   - `resetPassword()`: Completes password reset with new password
   - `validateResetToken()`: Validates token before reset form display

3. **Email Service** (`Backend/services/emailService.js`)
   - `sendPasswordResetEmail()`: Sends reset link to user
   - `sendPasswordResetConfirmation()`: Confirms successful reset

4. **Validation Middleware** (`Backend/middleware/validation.js`)
   - `requestPasswordReset` schema: Validates email format
   - `resetPassword` schema: Validates token and password strength

5. **Auth Routes** (`Backend/routes/auth.js`)
   - `POST /api/auth/request-password-reset`
   - `POST /api/auth/reset-password`
   - `GET /api/auth/validate-reset-token/:token`

## API Endpoints

### 1. Request Password Reset

**Endpoint:** `POST /api/auth/request-password-reset`

**Request Body:**
```json
{
  "email": "user@example.com"
}
```

**Response (Success - 200):**
```json
{
  "message": "If an account exists with this email, a password reset link has been sent."
}
```

**Response (Validation Error - 400):**
```json
{
  "error": "Validation failed",
  "details": {
    "email": "\"email\" must be a valid email"
  }
}
```

**Response (Rate Limited - 429):**
```json
{
  "error": "Too many requests, please try again later"
}
```

**Process:**
1. Validates email format
2. Finds user by email (doesn't reveal if email exists for security)
3. Generates random 32-byte token
4. Hashes token with SHA-256
5. Stores hashed token and 1-hour expiration in database
6. Sends email with reset link containing unhashed token
7. Returns success message regardless of email existence

### 2. Reset Password

**Endpoint:** `POST /api/auth/reset-password`

**Request Body:**
```json
{
  "token": "abc123def456...",
  "password": "NewPassword123!"
}
```

**Response (Success - 200):**
```json
{
  "message": "Password has been reset successfully. You can now log in with your new password."
}
```

**Response (Invalid Token - 400):**
```json
{
  "error": "Invalid or expired reset token",
  "details": {}
}
```

**Response (Validation Error - 400):**
```json
{
  "error": "Validation failed",
  "details": {
    "password": "Password must have uppercase, lowercase, number, and special character"
  }
}
```

**Process:**
1. Validates token format and password strength
2. Hashes provided token with SHA-256
3. Searches for user with matching token hash and valid expiration
4. Updates user password (automatically hashed with bcrypt, salt round 10)
5. Clears reset token and expiration
6. Sends confirmation email
7. Returns success message

### 3. Validate Reset Token

**Endpoint:** `GET /api/auth/validate-reset-token/:token`

**Response (Valid - 200):**
```json
{
  "message": "Token is valid",
  "valid": true
}
```

**Response (Invalid/Expired - 400):**
```json
{
  "error": "Invalid or expired reset token",
  "details": {}
}
```

**Process:**
1. Hashes provided token with SHA-256
2. Searches for user with matching token hash and valid expiration
3. Returns validation result (used by frontend to show/hide reset form)

## Security Features

### Token Security

1. **Cryptographic Generation**
   - Uses `crypto.randomBytes(32)` for 256-bit entropy
   - Generates 64-character hexadecimal string

2. **Token Hashing**
   - Tokens are hashed with SHA-256 before storage
   - Only hashed tokens stored in database
   - Unhashed token sent via email only

3. **Token Expiration**
   - Tokens expire after 1 hour
   - Expiration checked on every reset attempt
   - Expired tokens cannot be reused

4. **One-Time Use**
   - Token cleared immediately after successful reset
   - Cannot be reused for multiple resets
   - New token required for each reset request

### Password Security

1. **Strength Requirements**
   - Minimum 8 characters
   - At least one uppercase letter
   - At least one lowercase letter
   - At least one number
   - At least one special character (@$!%*?&)

2. **Hashing**
   - Passwords hashed with bcrypt
   - Salt round: 10
   - Automatic hashing on save via Mongoose pre-hook

3. **Session Invalidation**
   - Old password no longer works after reset
   - User must log in with new password
   - All existing sessions remain valid (JWT is stateless)

### Email Security

1. **No Email Enumeration**
   - Same response for existing and non-existing emails
   - Prevents attackers from discovering registered emails

2. **Secure Links**
   - Reset links include full token
   - Links expire after 1 hour
   - Links are one-time use only

3. **Email Templates**
   - Professional HTML formatting
   - Clear security warnings
   - Instructions for non-requesters

### Rate Limiting

1. **Request Throttling**
   - Uses `authLimiter` middleware
   - Prevents brute force attacks
   - Configurable per role (50 req/min for agents, 200 for admins)

2. **Retry-After Header**
   - Included in 429 responses
   - Indicates when user can retry

## Database Schema

### User Model Extensions

```javascript
{
  // ... existing fields ...
  passwordResetToken: {
    type: String,
    default: null,
    // Stores SHA-256 hash of the reset token
  },
  passwordResetExpires: {
    type: Date,
    default: null,
    // Stores expiration timestamp (1 hour from request)
  }
}
```

## Email Templates

### Password Reset Email

**Subject:** Password Reset Request - PropCRM

**Content:**
- Professional header with PropCRM branding
- Greeting with user name
- Explanation of password reset request
- Prominent reset button with link
- Fallback link for email clients that don't support buttons
- Security warning about unauthorized requests
- Professional footer with copyright

### Password Reset Confirmation Email

**Subject:** Password Changed Successfully - PropCRM

**Content:**
- Success confirmation message
- Notification that password has been changed
- Security warning about unauthorized changes
- Professional footer

## Frontend Integration

### Reset Request Flow

1. User clicks "Forgot Password" on login page
2. User enters email address
3. Frontend calls `POST /api/auth/request-password-reset`
4. User receives email with reset link
5. User clicks link in email
6. Frontend validates token with `GET /api/auth/validate-reset-token/:token`
7. If valid, show password reset form
8. User enters new password
9. Frontend calls `POST /api/auth/reset-password` with token and password
10. On success, redirect to login page

### Environment Variables

```env
# Email Configuration
EMAIL_SERVICE=gmail
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-password

# Frontend URL for reset links
FRONTEND_URL=https://yourdomain.com

# JWT Configuration
JWT_SECRET=your-secret-key
JWT_EXPIRATION=24h
```

## Testing

### Unit Tests

Located in `Backend/__tests__/passwordReset.unit.test.js`

**Test Coverage:**
- Token generation and hashing
- Token expiration logic
- Password hashing with bcrypt
- Password validation rules
- Email validation
- Security properties
- Rate limiting logic
- Data consistency

**Run Tests:**
```bash
npm test -- __tests__/passwordReset.unit.test.js
```

### Integration Tests

Located in `Backend/__tests__/passwordReset.test.js`

**Test Coverage:**
- Full password reset flow
- Email sending
- Token validation
- Password reset with new password
- Login with new password
- Token expiration handling
- Invalid token rejection
- Password strength validation
- Security edge cases
- Rate limiting enforcement

**Run Tests:**
```bash
npm test -- __tests__/passwordReset.test.js
```

## Error Handling

### Common Errors

1. **Invalid Email Format**
   - Status: 400
   - Message: "Validation failed"
   - Details: Email validation error

2. **Invalid Token**
   - Status: 400
   - Message: "Invalid or expired reset token"
   - Reason: Token not found or expired

3. **Weak Password**
   - Status: 400
   - Message: "Validation failed"
   - Details: Password strength requirements

4. **Rate Limited**
   - Status: 429
   - Message: "Too many requests"
   - Retry-After: Seconds until retry allowed

5. **Server Error**
   - Status: 500
   - Message: "Internal server error"
   - Logged for debugging

## Best Practices

### For Users

1. Use strong, unique passwords
2. Don't share reset links
3. Check email spam folder for reset emails
4. Reset password immediately if account compromised
5. Log out from other devices after password reset

### For Developers

1. Always hash tokens before storage
2. Always validate token expiration
3. Always clear tokens after use
4. Always hash passwords with bcrypt
5. Always rate limit password reset endpoints
6. Always use HTTPS for password reset links
7. Always log password reset attempts
8. Always send confirmation emails

### For Administrators

1. Monitor password reset attempts
2. Alert on suspicious patterns
3. Implement additional verification for high-value accounts
4. Regularly audit password reset logs
5. Test password reset flow regularly

## Troubleshooting

### Reset Email Not Received

1. Check email configuration in `.env`
2. Verify email service credentials
3. Check spam/junk folder
4. Verify email address is correct
5. Check email service logs

### Token Expired

1. Request new password reset
2. Tokens expire after 1 hour
3. Check system time synchronization

### Password Reset Failed

1. Verify password meets strength requirements
2. Verify token is valid and not expired
3. Check database connection
4. Review error logs

### Rate Limiting Issues

1. Wait for rate limit window to reset
2. Check Retry-After header for exact time
3. Contact administrator if legitimate use is blocked

## Future Enhancements

1. **Two-Factor Authentication**
   - Require additional verification for password reset
   - SMS or authenticator app verification

2. **Security Questions**
   - Additional verification method
   - User-defined security questions

3. **Password History**
   - Prevent reuse of recent passwords
   - Configurable history length

4. **Suspicious Activity Detection**
   - Alert on unusual reset patterns
   - Require additional verification

5. **Passwordless Authentication**
   - Magic links instead of passwords
   - Biometric authentication

## Compliance

### GDPR

- User data is protected
- Password reset tokens are temporary
- Confirmation emails sent for audit trail
- Users can request data deletion

### OWASP

- Follows OWASP authentication guidelines
- Implements secure password reset
- Uses cryptographic best practices
- Implements rate limiting

### PCI DSS

- Passwords hashed with bcrypt
- No plaintext password storage
- Secure token generation
- Audit logging enabled

## References

- [OWASP Password Reset](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)
- [bcryptjs Documentation](https://github.com/dcodeIO/bcrypt.js)
- [Node.js Crypto Module](https://nodejs.org/api/crypto.html)
- [JWT Best Practices](https://tools.ietf.org/html/rfc8725)
