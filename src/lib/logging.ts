import 'server-only';

function sanitise(message: string): string {
  return message
    .replace(/\b[\w.+-]+@[\w-]+\.[\w.]+\b/g, '[redacted-email]')
    .replace(/(access_token|refresh_token|token|password|apikey|api_key)=[^&\s]+/gi, '$1=[redacted]')
    .slice(0, 160);
}

// Server-side error logging for Route Handlers / Server Actions (NFR-05).
// Only the context, error name/code and a sanitised, truncated message are
// logged — never personal data, passwords, answer keys, tokens, or raw
// request payloads.
export function logError(context: string, error: unknown): void {
  let name = 'UnknownError';
  let code: string | null = null;
  let message = 'Unknown error';
  if (error instanceof Error) {
    name = error.name;
    message = error.message;
    const maybeCode = (error as { code?: unknown }).code;
    if (typeof maybeCode === 'string') code = maybeCode;
  } else if (error && typeof error === 'object') {
    const shape = error as { code?: unknown; name?: unknown; message?: unknown };
    if (typeof shape.name === 'string') name = shape.name;
    if (typeof shape.code === 'string') code = shape.code;
    if (typeof shape.message === 'string') message = shape.message;
  }
  console.error(JSON.stringify({ context, name, code, message: sanitise(message), at: new Date().toISOString() }));
}
