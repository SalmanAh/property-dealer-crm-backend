const nodemailer = require('nodemailer');

let transporter = null;

const getTransporter = () => {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: process.env.EMAIL_SERVICE || 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD,
      },
    });
  }
  return transporter;
};

const sendWithRetry = async (mailOptions, retries = 3, delay = 1000) => {
  for (let i = 0; i < retries; i++) {
    try {
      const info = await getTransporter().sendMail(mailOptions);
      return info;
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise((r) => setTimeout(r, delay * Math.pow(2, i)));
    }
  }
};

const brandHeader = `
  <div style="background:#4648d4;padding:20px;text-align:center;border-radius:8px 8px 0 0;">
    <h1 style="color:#fff;margin:0;font-family:Inter,sans-serif;font-size:24px;">PropCRM</h1>
  </div>
`;

const brandFooter = `
  <div style="background:#f5f2fe;padding:16px;text-align:center;border-radius:0 0 8px 8px;margin-top:24px;">
    <p style="color:#767586;font-family:Inter,sans-serif;font-size:12px;margin:0;">
      © 2024 PropCRM - Property Dealer CRM System. All rights reserved.
    </p>
  </div>
`;

const emailService = {
  async sendNewLeadNotification(adminEmails, lead) {
    if (!process.env.EMAIL_USER) return; // Skip if not configured
    const mailOptions = {
      from: `"PropCRM" <${process.env.EMAIL_USER}>`,
      to: adminEmails.join(', '),
      subject: `New Lead: ${lead.name} - ${lead.score} Priority`,
      html: `
        ${brandHeader}
        <div style="padding:24px;font-family:Inter,sans-serif;background:#fff;">
          <h2 style="color:#1b1b23;">New Lead Received</h2>
          <table style="width:100%;border-collapse:collapse;">
            <tr><td style="padding:8px;color:#464554;font-weight:600;">Name:</td><td style="padding:8px;">${lead.name}</td></tr>
            <tr><td style="padding:8px;color:#464554;font-weight:600;">Email:</td><td style="padding:8px;">${lead.email}</td></tr>
            <tr><td style="padding:8px;color:#464554;font-weight:600;">Phone:</td><td style="padding:8px;">${lead.phone}</td></tr>
            <tr><td style="padding:8px;color:#464554;font-weight:600;">Property Interest:</td><td style="padding:8px;">${lead.propertyInterest}</td></tr>
            <tr><td style="padding:8px;color:#464554;font-weight:600;">Budget:</td><td style="padding:8px;">PKR ${lead.budget?.toLocaleString()}</td></tr>
            <tr><td style="padding:8px;color:#464554;font-weight:600;">Priority:</td><td style="padding:8px;"><span style="background:${lead.score === 'High' ? '#ffdad6' : lead.score === 'Medium' ? '#dae2fd' : '#e4e1ed'};padding:4px 8px;border-radius:4px;font-weight:600;">${lead.score}</span></td></tr>
          </table>
        </div>
        ${brandFooter}
      `,
    };
    try { await sendWithRetry(mailOptions); } catch (err) { console.error('Email failed:', err.message); }
  },

  async sendLeadAssignmentNotification(agentEmail, agentName, lead) {
    if (!process.env.EMAIL_USER) return;
    const mailOptions = {
      from: `"PropCRM" <${process.env.EMAIL_USER}>`,
      to: agentEmail,
      subject: `Lead Assigned: ${lead.name}`,
      html: `
        ${brandHeader}
        <div style="padding:24px;font-family:Inter,sans-serif;background:#fff;">
          <h2 style="color:#1b1b23;">Lead Assigned to You</h2>
          <p style="color:#464554;">Hi ${agentName}, a new lead has been assigned to you.</p>
          <table style="width:100%;border-collapse:collapse;">
            <tr><td style="padding:8px;color:#464554;font-weight:600;">Name:</td><td style="padding:8px;">${lead.name}</td></tr>
            <tr><td style="padding:8px;color:#464554;font-weight:600;">Phone:</td><td style="padding:8px;">${lead.phone}</td></tr>
            <tr><td style="padding:8px;color:#464554;font-weight:600;">Property Interest:</td><td style="padding:8px;">${lead.propertyInterest}</td></tr>
            <tr><td style="padding:8px;color:#464554;font-weight:600;">Budget:</td><td style="padding:8px;">PKR ${lead.budget?.toLocaleString()}</td></tr>
            <tr><td style="padding:8px;color:#464554;font-weight:600;">Assigned At:</td><td style="padding:8px;">${new Date().toLocaleString()}</td></tr>
          </table>
        </div>
        ${brandFooter}
      `,
    };
    try { await sendWithRetry(mailOptions); } catch (err) { console.error('Email failed:', err.message); }
  },

  async sendLeadClosureNotification(agentEmail, agentName, lead) {
    if (!process.env.EMAIL_USER) return;
    const mailOptions = {
      from: `"PropCRM" <${process.env.EMAIL_USER}>`,
      to: agentEmail,
      subject: `Lead Closed: ${lead.name}`,
      html: `
        ${brandHeader}
        <div style="padding:24px;font-family:Inter,sans-serif;background:#fff;">
          <h2 style="color:#1b1b23;">🎉 Lead Successfully Closed!</h2>
          <p style="color:#464554;">Hi ${agentName}, the lead for <strong>${lead.name}</strong> has been marked as Closed.</p>
          <p style="color:#464554;">Property Interest: ${lead.propertyInterest}</p>
          <p style="color:#464554;">Budget: PKR ${lead.budget?.toLocaleString()}</p>
        </div>
        ${brandFooter}
      `,
    };
    try { await sendWithRetry(mailOptions); } catch (err) { console.error('Email failed:', err.message); }
  },

  async sendPasswordResetEmail(userEmail, userName, resetToken) {
    if (!process.env.EMAIL_USER) return;
    const resetLink = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password?token=${resetToken}`;
    const mailOptions = {
      from: `"PropCRM" <${process.env.EMAIL_USER}>`,
      to: userEmail,
      subject: 'Password Reset Request - PropCRM',
      html: `
        ${brandHeader}
        <div style="padding:24px;font-family:Inter,sans-serif;background:#fff;">
          <h2 style="color:#1b1b23;">Password Reset Request</h2>
          <p style="color:#464554;">Hi ${userName},</p>
          <p style="color:#464554;">We received a request to reset your password. Click the button below to reset it. This link will expire in 1 hour.</p>
          <div style="text-align:center;margin:24px 0;">
            <a href="${resetLink}" style="background:#4648d4;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;display:inline-block;font-weight:600;">Reset Password</a>
          </div>
          <p style="color:#464554;">Or copy and paste this link in your browser:</p>
          <p style="color:#4648d4;word-break:break-all;font-size:12px;">${resetLink}</p>
          <p style="color:#ba1a1a;margin-top:24px;font-size:12px;"><strong>Security Note:</strong> If you didn't request this password reset, please ignore this email or contact support immediately.</p>
        </div>
        ${brandFooter}
      `,
    };
    try { await sendWithRetry(mailOptions); } catch (err) { console.error('Email failed:', err.message); }
  },

  async sendPasswordResetConfirmation(userEmail, userName) {
    if (!process.env.EMAIL_USER) return;
    const mailOptions = {
      from: `"PropCRM" <${process.env.EMAIL_USER}>`,
      to: userEmail,
      subject: 'Password Changed Successfully - PropCRM',
      html: `
        ${brandHeader}
        <div style="padding:24px;font-family:Inter,sans-serif;background:#fff;">
          <h2 style="color:#1b1b23;">✓ Password Changed Successfully</h2>
          <p style="color:#464554;">Hi ${userName},</p>
          <p style="color:#464554;">Your password has been successfully changed. You can now log in with your new password.</p>
          <p style="color:#464554;">If you didn't make this change, please contact support immediately.</p>
        </div>
        ${brandFooter}
      `,
    };
    try { await sendWithRetry(mailOptions); } catch (err) { console.error('Email failed:', err.message); }
  },
};

module.exports = emailService;
