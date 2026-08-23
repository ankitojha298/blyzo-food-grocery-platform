import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

let transporter = null;

const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = process.env.SMTP_PORT || 587;
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;

if (SMTP_HOST && SMTP_USER && SMTP_PASS) {
  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });
  console.log('🟢 Nodemailer SMTP transporter initialized');
} else {
  console.log('🟡 SMTP credentials missing. Using console logger transporter for emails.');
}

export const sendMail = async ({ to, subject, html, text }) => {
  if (transporter) {
    try {
      const info = await transporter.sendMail({
        from: `"${process.env.FROM_NAME || 'BLYZO Support'}" <${process.env.FROM_EMAIL || 'no-reply@blyzo.com'}>`,
        to,
        subject,
        text,
        html,
      });
      console.log(`📧 Email sent to ${to}: ${info.messageId}`);
      return info;
    } catch (error) {
      console.error(`🔴 Error sending email to ${to}:`, error.message);
      throw error;
    }
  } else {
    console.log(`\n📧 --- [MOCK EMAIL SENT] ---`);
    console.log(`To:      ${to}`);
    console.log(`Subject: ${subject}`);
    console.log(`Content: ${text || 'HTML Content Supplied'}`);
    console.log(`-----------------------------\n`);
    return { messageId: `mock_email_${Date.now()}` };
  }
};
