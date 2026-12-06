import test from 'node:test';
import assert from 'node:assert/strict';
import { mailFrom } from '../server/mail.js';

test('email: off without a key or a sender, Brevo gets the right letter, errors never carry the address', async t => {
  assert.equal(mailFrom({}), null);
  assert.equal(mailFrom({ BREVO_API_KEY: 'k' }), null);
  assert.equal(mailFrom({ MAIL_FROM: 'a@b.cc' }), null);
  let sent, ok = true;
  const real = globalThis.fetch;
  t.after(() => { globalThis.fetch = real; });
  globalThis.fetch = async (url, o) => { sent = { url, key: o.headers['api-key'], ...JSON.parse(o.body) }; return { ok, status: ok ? 201 : 401 }; };
  const send = mailFrom({ BREVO_API_KEY: 'k', MAIL_FROM: 'Hub <hub@example.com>' });
  const letter = { to: 'person@example.com', subject: 'Mindful Game Hub', text: 'code' };
  await send(letter);
  assert.deepEqual(sent, { url: 'https://api.brevo.com/v3/smtp/email', key: 'k', sender: { name: 'Mindful Game Hub', email: 'hub@example.com' }, to: [{ email: 'person@example.com' }], subject: 'Mindful Game Hub', textContent: 'code' });
  ok = false;
  await assert.rejects(send(letter), e => e.message === 'mail 401');
});
