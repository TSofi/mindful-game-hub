// Email services. Errors carry only a status number, never the address.
async function post(url, headers, body) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`mail ${r.status}`);
}

/** The function that sends emails, or null when no service is connected. Brevo works without an own domain, Resend needs one. */
export function mailFrom({ BREVO_API_KEY, RESEND_API_KEY, MAIL_FROM }) {
  const from = MAIL_FROM?.trim();
  if (!from) return null;
  if (BREVO_API_KEY) {
    const email = /<(.+)>/.exec(from)?.[1] ?? from;
    return ({ to, subject, text }) => post('https://api.brevo.com/v3/smtp/email', { 'api-key': BREVO_API_KEY.trim() },
      { sender: { name: 'Mindful Game Hub', email }, to: [{ email: to }], subject, textContent: text });
  }
  if (RESEND_API_KEY) {
    return ({ to, subject, text }) => post('https://api.resend.com/emails', { Authorization: `Bearer ${RESEND_API_KEY.trim()}` }, { from, to: [to], subject, text });
  }
  return null;
}
