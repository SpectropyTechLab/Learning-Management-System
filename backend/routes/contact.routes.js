import { Router } from 'express';

const router = Router();
const attempts = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function clean(value, maxLength) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength + 1) : '';
}

router.post('/contact', async (req, res) => {
  const now = Date.now();
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const recent = (attempts.get(ip) || []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= MAX_ATTEMPTS) {
    res.set('Retry-After', String(Math.ceil((WINDOW_MS - (now - recent[0])) / 1000)));
    return res.status(429).json({ error: 'Too many enquiries. Please try again later.' });
  }
  recent.push(now);
  attempts.set(ip, recent);
  if (attempts.size > 1000) {
    for (const [key, times] of attempts) {
      if (times.every((time) => now - time >= WINDOW_MS)) attempts.delete(key);
    }
  }

  const schoolName = clean(req.body?.schoolName, 120);
  const area = clean(req.body?.area, 120);
  const personName = clean(req.body?.personName, 120);
  const contact = clean(req.body?.contact, 10);
  const email = clean(req.body?.email, 254);
  const query = clean(req.body?.query, 3000);
  const website = clean(req.body?.website, 200);

  if (website) return res.json({ message: 'Your enquiry has been sent.' });
  if (!schoolName || schoolName.length > 120 || !personName || personName.length > 120 ||
      !/^[6-9]\d{9}$/.test(contact) || area.length > 120 || query.length > 3000 ||
      (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))) {
    return res.status(400).json({ error: 'Please check the form fields and try again.' });
  }

  if (!process.env.RESEND_API_KEY) {
    console.error('Contact form: RESEND_API_KEY is not configured');
    return res.status(503).json({ error: 'Email service is unavailable. Please try again later.' });
  }

  const lines = [
    `School Name: ${schoolName}`,
    `Area: ${area || 'Not provided'}`,
    `Person Name: ${personName}`,
    `Contact: ${contact}`,
    `Mail: ${email || 'Not provided'}`,
    '',
    'Query:',
    query || 'Not provided',
  ];

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'Spectropy <notifications@spectropy.com>',
        to: ['contact@spectropy.com'],
        subject: `Website enquiry: ${schoolName.replace(/[\r\n]/g, ' ')}`,
        text: lines.join('\n'),
        ...(email ? { reply_to: email } : {}),
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      console.error('Contact form: Resend rejected email', response.status, await response.text());
      return res.status(502).json({ error: 'We could not send your enquiry. Please try again.' });
    }
    return res.json({ message: 'Your enquiry has been sent.' });
  } catch (error) {
    console.error('Contact form: Resend request failed', error);
    return res.status(502).json({ error: 'We could not send your enquiry. Please try again.' });
  }
});

export default router;
