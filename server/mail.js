/** Sends through Resend. Errors carry only a status number, never the address. */
export const resendMail = (key, from) => async ({ to, subject, text }) => {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, text }),
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`mail ${r.status}`);
};
