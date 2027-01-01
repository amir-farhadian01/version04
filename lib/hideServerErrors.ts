/**
 * A 500 answer often carries the text of what broke (a query, a table, a file path).
 * The text is written to the server log and the caller gets a plain sentence instead.
 */
import type { ErrorRequestHandler, RequestHandler } from 'express';

export const SERVER_ERROR = 'Something went wrong. Please try again.';

export const hideServerErrors: RequestHandler = (req, res, next) => {
  const send = res.json.bind(res);
  res.json = (body: unknown) => {
    if (res.statusCode !== 500 || !body || typeof body !== 'object') return send(body);
    const shown = { ...(body as Record<string, unknown>) };
    const raw = [shown.error, shown.message, shown.details].filter(Boolean);
    if (raw.length) console.error(`500 ${req.method} ${req.path}:`, ...raw);
    if ('error' in shown) shown.error = SERVER_ERROR;
    if ('message' in shown) shown.message = SERVER_ERROR;
    delete shown.details;
    delete shown.stack;
    return send(shown);
  };
  next();
};

/** What a route passed to `next`. Errors with their own 4xx status keep it. */
export const lastError: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = (err as { status?: number }).status;
  if (status && status >= 400 && status < 500) {
    res.status(status).json({ error: status === 404 ? 'Not found' : 'The request could not be read.' });
    return;
  }
  console.error(`500 ${req.method} ${req.path}:`, err);
  res.status(500).json({ error: SERVER_ERROR });
};
