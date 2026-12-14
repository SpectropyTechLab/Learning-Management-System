import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import contactRoutes from '../routes/contact.routes.js';

test('public contact endpoint validates fields and sends an enquiry through Resend', async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.RESEND_API_KEY;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return { ok: true };
  };
  process.env.RESEND_API_KEY = 'test-key';
  const app = express();
  app.use(express.json());
  app.use('/api', contactRoutes);
  const server = app.listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/contact`;
  const post = (body) => originalFetch(baseUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  try {
    const invalid = await post({ schoolName: 'Example School', personName: 'Asha', contact: '123' });
    assert.equal(invalid.status, 400);
    const spam = await post({ website: 'https://spam.example' });
    assert.equal(spam.status, 200);
    assert.equal(calls.length, 0);

    const sent = await post({ schoolName: 'Example School', personName: 'Asha', contact: '9876543210', email: 'asha@example.com' });
    assert.equal(sent.status, 200);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://api.resend.com/emails');
    assert.equal(calls[0].options.headers.Authorization, 'Bearer test-key');
    const payload = JSON.parse(calls[0].options.body);
    assert.equal(payload.from, 'Spectropy <notifications@spectropy.com>');
    assert.deepEqual(payload.to, ['contact@spectropy.com']);
    assert.equal(payload.reply_to, 'asha@example.com');
    assert.match(payload.text, /Contact: 9876543210/);

    await post({ schoolName: 'Example School', personName: 'Asha', contact: '9876543210' });
    await post({ schoolName: 'Example School', personName: 'Asha', contact: '9876543210' });
    const limited = await post({ schoolName: 'Example School', personName: 'Asha', contact: '9876543210' });
    assert.equal(limited.status, 429);
    assert.equal(calls.length, 3);
  } finally {
    server.close();
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = originalKey;
  }
});
