const MAX_BODY = 200_000;

async function readBody(req) {
  if (req.body !== undefined) return typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body; // Vercel has read it already
  let size = 0;
  const parts = [];
  for await (const part of req) {
    size += part.length;
    if (size > MAX_BODY) throw new Error('too big');
    parts.push(part);
  }
  return parts.length ? JSON.parse(Buffer.concat(parts).toString('utf8')) : {};
}

/** Connects the app to a Node request and response. */
export async function answer(app, req, res, ip) {
  let out;
  try {
    const url = new URL(req.url, 'http://x');
    const path = (url.searchParams.get('route') ?? url.pathname.replace(/^\/api\/?/, '')).replace(/\/$/, '');
    const body = req.method === 'POST' ? await readBody(req) : {};
    out = await app({ method: req.method, path, body, ip, cookie: req.headers.cookie, type: req.headers['content-type'], origin: req.headers.origin, host: req.headers.host });
  } catch {
    out = { status: 400, body: { error: 'bad_request' } };
  }
  res.statusCode = out.status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (out.cookie) res.setHeader('Set-Cookie', out.cookie);
  res.end(JSON.stringify(out.body));
}
