// The one Vercel function. vercel.json sends every /api/... request here.
import { createHash } from 'node:crypto';
import { createApp } from '../server/app.js';
import { answer } from '../server/http.js';
import { resendMail } from '../server/mail.js';
import { onlineDb } from '../server/online-db.js';

const { DATABASE_URL, APP_SECRET, RESEND_API_KEY, MAIL_FROM } = process.env;
const app = DATABASE_URL && createApp({
  db: onlineDb(DATABASE_URL),
  secret: APP_SECRET || createHash('sha256').update(`mgh:${DATABASE_URL}`).digest('hex'),
  sendMail: RESEND_API_KEY && MAIL_FROM ? resendMail(RESEND_API_KEY, MAIL_FROM) : null,
});

export default async function handler(req, res) {
  if (!app) return res.status(503).json({ error: 'server' });
  return answer(app, req, res, String(req.headers['x-real-ip'] || ''));
}
