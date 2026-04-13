const nodemailer = require('nodemailer');

// Create transporter — using SendGrid's SMTP
// You can swap this for any SMTP provider
const transporter = nodemailer.createTransport({
  host: 'smtp.sendgrid.net',
  port: 587,
  auth: {
    user: 'apikey',
    pass: process.env.SENDGRID_API_KEY,
  },
});

async function sendVerificationEmail(toEmail, firstName, code) {
  const html = `
    <!DOCTYPE html>
    <html>
    <body style="font-family: Arial, sans-serif; background: #f2f5f9; padding: 40px 20px;">
      <div style="max-width: 480px; margin: 0 auto; background: #fff; border-radius: 16px; padding: 40px; border: 1px solid #c8d5e8;">
        <div style="font-size: 1.4rem; font-weight: 800; margin-bottom: 8px;">
          Auto<span style="color: #800020;">Dispute</span>Center
        </div>
        <h2 style="margin: 24px 0 8px; font-size: 1.3rem;">Verify your email</h2>
        <p style="color: #6b7f99; margin-bottom: 28px;">Hi ${firstName}, use the code below to verify your account.</p>
        <div style="background: #f2f5f9; border-radius: 12px; padding: 24px; text-align: center; letter-spacing: 0.3em; font-size: 2rem; font-weight: 800; color: #18232f;">
          ${code}
        </div>
        <p style="color: #6b7f99; font-size: 0.85rem; margin-top: 24px;">
          This code expires in 15 minutes. If you didn't create an account, you can ignore this email.
        </p>
      </div>
    </body>
    </html>
  `;

  await transporter.sendMail({
    from: `"${process.env.EMAIL_FROM_NAME}" <${process.env.EMAIL_FROM}>`,
    to: toEmail,
    subject: 'Verify your AutoDisputeCenter account',
    html,
  });
}

async function sendTicketNotification(toEmail, contactName, ticketId, consumerName, topic) {
  const html = `
    <!DOCTYPE html>
    <html>
    <body style="font-family: Arial, sans-serif; background: #f2f5f9; padding: 40px 20px;">
      <div style="max-width: 480px; margin: 0 auto; background: #fff; border-radius: 16px; padding: 40px; border: 1px solid #c8d5e8;">
        <div style="font-size: 1.4rem; font-weight: 800; margin-bottom: 8px;">
          Auto<span style="color: #800020;">Dispute</span>Center
        </div>
        <h2 style="margin: 24px 0 8px;">New Ticket: ${ticketId}</h2>
        <p style="color: #6b7f99;">Hi ${contactName},</p>
        <p style="color: #6b7f99; margin-bottom: 20px;">A new ticket has been submitted by <strong>${consumerName}</strong> regarding <strong>${topic}</strong>.</p>
        <a href="${process.env.FRONTEND_URL}/dashboard" 
           style="display: inline-block; background: #800020; color: #fff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 600;">
          View Ticket →
        </a>
      </div>
    </body>
    </html>
  `;

  await transporter.sendMail({
    from: `"${process.env.EMAIL_FROM_NAME}" <${process.env.EMAIL_FROM}>`,
    to: toEmail,
    subject: `New Ticket ${ticketId} — ${topic}`,
    html,
  });
}

module.exports = { sendVerificationEmail, sendTicketNotification };
