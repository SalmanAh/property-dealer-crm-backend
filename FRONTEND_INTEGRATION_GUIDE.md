# Password Reset - Frontend Integration Guide

## Overview

This guide explains how to integrate the password reset functionality into the frontend application.

## User Flow

```
1. User clicks "Forgot Password" on login page
   ↓
2. User enters email address
   ↓
3. Frontend calls POST /api/auth/request-password-reset
   ↓
4. User receives email with reset link
   ↓
5. User clicks link in email (contains token)
   ↓
6. Frontend validates token with GET /api/auth/validate-reset-token/:token
   ↓
7. If valid, show password reset form
   ↓
8. User enters new password
   ↓
9. Frontend calls POST /api/auth/reset-password with token and password
   ↓
10. On success, redirect to login page
```

## API Endpoints

### 1. Request Password Reset

**Endpoint:** `POST /api/auth/request-password-reset`

**Request:**
```javascript
const response = await fetch('/api/auth/request-password-reset', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    email: 'user@example.com'
  })
});

const data = await response.json();
```

**Success Response (200):**
```json
{
  "message": "If an account exists with this email, a password reset link has been sent."
}
```

**Error Response (400):**
```json
{
  "error": "Validation failed",
  "details": {
    "email": "\"email\" must be a valid email"
  }
}
```

**Error Response (429):**
```json
{
  "error": "Too many requests, please try again later"
}
```

### 2. Validate Reset Token

**Endpoint:** `GET /api/auth/validate-reset-token/:token`

**Request:**
```javascript
const token = new URLSearchParams(window.location.search).get('token');

const response = await fetch(`/api/auth/validate-reset-token/${token}`);
const data = await response.json();

if (response.ok && data.valid) {
  // Show password reset form
} else {
  // Show error message
}
```

**Success Response (200):**
```json
{
  "message": "Token is valid",
  "valid": true
}
```

**Error Response (400):**
```json
{
  "error": "Invalid or expired reset token",
  "details": {}
}
```

### 3. Reset Password

**Endpoint:** `POST /api/auth/reset-password`

**Request:**
```javascript
const response = await fetch('/api/auth/reset-password', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    token: 'abc123def456...',
    password: 'NewPassword123!'
  })
});

const data = await response.json();
```

**Success Response (200):**
```json
{
  "message": "Password has been reset successfully. You can now log in with your new password."
}
```

**Error Response (400):**
```json
{
  "error": "Invalid or expired reset token",
  "details": {}
}
```

**Error Response (400 - Validation):**
```json
{
  "error": "Validation failed",
  "details": {
    "password": "Password must have uppercase, lowercase, number, and special character"
  }
}
```

## Frontend Components

### 1. Forgot Password Page

**Location:** `/forgot-password`

**Features:**
- Email input field
- Submit button
- Loading state
- Error message display
- Success message display
- Link back to login

**Implementation:**
```jsx
import { useState } from 'react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/auth/request-password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.details?.email || data.error);
        return;
      }

      setSuccess(true);
      setEmail('');
    } catch (err) {
      setError('An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="forgot-password-container">
      <h1>Forgot Password</h1>
      
      {success ? (
        <div className="success-message">
          <p>Check your email for a password reset link.</p>
          <p>The link will expire in 1 hour.</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your email"
            required
          />
          
          {error && <div className="error-message">{error}</div>}
          
          <button type="submit" disabled={loading}>
            {loading ? 'Sending...' : 'Send Reset Link'}
          </button>
        </form>
      )}
      
      <a href="/login">Back to Login</a>
    </div>
  );
}
```

### 2. Reset Password Page

**Location:** `/reset-password?token=abc123...`

**Features:**
- Token validation on page load
- Password input field
- Confirm password field
- Password strength indicator
- Submit button
- Loading state
- Error message display
- Success message display

**Implementation:**
```jsx
import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';

export default function ResetPasswordPage() {
  const router = useRouter();
  const { token } = router.query;
  
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [validating, setValidating] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [tokenValid, setTokenValid] = useState(false);

  // Validate token on page load
  useEffect(() => {
    if (!token) return;

    const validateToken = async () => {
      try {
        const response = await fetch(`/api/auth/validate-reset-token/${token}`);
        const data = await response.json();
        
        if (response.ok && data.valid) {
          setTokenValid(true);
        } else {
          setError('Invalid or expired reset link. Please request a new one.');
        }
      } catch (err) {
        setError('An error occurred. Please try again.');
      } finally {
        setValidating(false);
      }
    };

    validateToken();
  }, [token]);

  const validatePassword = () => {
    const regex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/;
    
    if (password.length < 8) {
      return 'Password must be at least 8 characters';
    }
    if (!regex.test(password)) {
      return 'Password must have uppercase, lowercase, number, and special character';
    }
    if (password !== confirmPassword) {
      return 'Passwords do not match';
    }
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const validationError = validatePassword();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password })
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.details?.password || data.error);
        return;
      }

      setSuccess(true);
      
      // Redirect to login after 3 seconds
      setTimeout(() => {
        router.push('/login');
      }, 3000);
    } catch (err) {
      setError('An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (validating) {
    return <div>Validating reset link...</div>;
  }

  if (!tokenValid) {
    return (
      <div className="reset-password-container">
        <div className="error-message">{error}</div>
        <a href="/forgot-password">Request a new reset link</a>
      </div>
    );
  }

  return (
    <div className="reset-password-container">
      <h1>Reset Password</h1>
      
      {success ? (
        <div className="success-message">
          <p>Password reset successfully!</p>
          <p>Redirecting to login...</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>New Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter new password"
              required
            />
            <small>
              Must contain: uppercase, lowercase, number, special character (@$!%*?&)
            </small>
          </div>
          
          <div className="form-group">
            <label>Confirm Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm password"
              required
            />
          </div>
          
          {error && <div className="error-message">{error}</div>}
          
          <button type="submit" disabled={loading}>
            {loading ? 'Resetting...' : 'Reset Password'}
          </button>
        </form>
      )}
    </div>
  );
}
```

### 3. Login Page Update

**Add "Forgot Password" Link:**
```jsx
<div className="login-form">
  {/* ... existing form fields ... */}
  
  <div className="forgot-password-link">
    <a href="/forgot-password">Forgot Password?</a>
  </div>
  
  {/* ... submit button ... */}
</div>
```

## Password Strength Requirements

Users must enter a password that meets ALL of these requirements:

- ✓ Minimum 8 characters
- ✓ At least one uppercase letter (A-Z)
- ✓ At least one lowercase letter (a-z)
- ✓ At least one number (0-9)
- ✓ At least one special character (@$!%*?&)

**Examples:**
- ✓ Valid: `MyPassword123!`
- ✓ Valid: `SecurePass@2024`
- ✗ Invalid: `password123!` (no uppercase)
- ✗ Invalid: `PASSWORD123!` (no lowercase)
- ✗ Invalid: `MyPassword!` (no number)
- ✗ Invalid: `MyPassword123` (no special character)

## Error Handling

### Common Errors

1. **Invalid Email Format**
   - Message: "Validation failed"
   - Details: Email validation error
   - Action: Show error message, ask user to enter valid email

2. **Invalid or Expired Token**
   - Message: "Invalid or expired reset token"
   - Action: Show error message, link to request new reset

3. **Weak Password**
   - Message: "Validation failed"
   - Details: Password strength requirements
   - Action: Show error message, display requirements

4. **Rate Limited**
   - Status: 429
   - Message: "Too many requests"
   - Action: Show error message, disable button for specified time

5. **Server Error**
   - Status: 500
   - Message: "Internal server error"
   - Action: Show generic error message, suggest contacting support

## Email Link Format

The reset link sent to users will be in this format:

```
https://yourdomain.com/reset-password?token=abc123def456...
```

The token is a 64-character hexadecimal string that:
- Expires after 1 hour
- Can only be used once
- Is unique for each reset request

## Security Considerations

1. **HTTPS Only**
   - Always use HTTPS for password reset pages
   - Never send tokens over HTTP

2. **Token in URL**
   - Token is visible in URL (acceptable for password reset)
   - Don't log tokens in browser console
   - Clear token from URL after use

3. **Password Storage**
   - Never store password in localStorage
   - Use secure session storage
   - Clear on logout

4. **Rate Limiting**
   - Respect rate limit responses
   - Show user when they can retry
   - Don't spam requests

5. **Email Verification**
   - Verify email ownership before reset
   - Don't reveal if email exists
   - Send confirmation after reset

## Testing

### Manual Testing Checklist

- [ ] Request password reset with valid email
- [ ] Check email for reset link
- [ ] Click reset link in email
- [ ] Verify token validation works
- [ ] Enter valid new password
- [ ] Verify password reset succeeds
- [ ] Log in with new password
- [ ] Verify old password doesn't work
- [ ] Test with invalid email
- [ ] Test with expired token
- [ ] Test with weak password
- [ ] Test rate limiting

### Automated Testing

```javascript
// Example test
describe('Password Reset', () => {
  it('should reset password successfully', async () => {
    // Request reset
    const resetResponse = await fetch('/api/auth/request-password-reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test@example.com' })
    });
    expect(resetResponse.ok).toBe(true);

    // Get token from email (in test, mock this)
    const token = 'test-token';

    // Validate token
    const validateResponse = await fetch(`/api/auth/validate-reset-token/${token}`);
    expect(validateResponse.ok).toBe(true);

    // Reset password
    const resetPasswordResponse = await fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token,
        password: 'NewPassword123!'
      })
    });
    expect(resetPasswordResponse.ok).toBe(true);

    // Login with new password
    const loginResponse = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test@example.com',
        password: 'NewPassword123!'
      })
    });
    expect(loginResponse.ok).toBe(true);
  });
});
```

## Styling

### Recommended CSS Classes

```css
.forgot-password-container {
  max-width: 400px;
  margin: 0 auto;
  padding: 24px;
}

.reset-password-container {
  max-width: 400px;
  margin: 0 auto;
  padding: 24px;
}

.form-group {
  margin-bottom: 16px;
}

.form-group label {
  display: block;
  margin-bottom: 8px;
  font-weight: 600;
}

.form-group input {
  width: 100%;
  padding: 12px;
  border: 1px solid #c7c4d7;
  border-radius: 8px;
  font-size: 16px;
}

.form-group small {
  display: block;
  margin-top: 4px;
  color: #464554;
  font-size: 12px;
}

.error-message {
  background-color: #ffdad6;
  color: #ba1a1a;
  padding: 12px;
  border-radius: 8px;
  margin-bottom: 16px;
}

.success-message {
  background-color: #d4edda;
  color: #10b981;
  padding: 12px;
  border-radius: 8px;
  margin-bottom: 16px;
}

.forgot-password-link {
  text-align: right;
  margin-top: 12px;
}

.forgot-password-link a {
  color: #4648d4;
  text-decoration: none;
}

.forgot-password-link a:hover {
  text-decoration: underline;
}
```

## Support

For issues or questions:
1. Check the backend documentation: `PASSWORD_RESET_DOCUMENTATION.md`
2. Review test examples: `__tests__/passwordReset.test.js`
3. Contact backend team for API issues
4. Check browser console for client-side errors
