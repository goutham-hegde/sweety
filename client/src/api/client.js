// Small fetch wrapper for the Sweety API.
// - always sends the auth cookie (credentials: 'include')
// - turns the API's { error: { message, field } } into a thrown ApiError
// - reports a 401 outside /auth to the AuthContext, which treats it as an expired session

export const NETWORK_MESSAGE = "Can't reach the server. Check your connection and try again.";
const FALLBACK_MESSAGE = 'Something went wrong. Please try again.';

export class ApiError extends Error {
  constructor(status, message, field = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.field = field;
  }
}

let onUnauthorized = () => {};
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

export async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'include',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, NETWORK_MESSAGE);
  }

  if (res.status === 204) return null;

  let data = null;
  try {
    data = await res.json();
  } catch {
    // Not JSON: e.g. the dev proxy's own error page when the API isn't running.
  }

  if (res.ok) return data;

  if (res.status === 401 && !path.startsWith('/auth/')) onUnauthorized();

  const error = data?.error;
  if (!error) {
    // No API error body means the request never reached the API.
    throw new ApiError(
      res.status >= 500 ? 0 : res.status,
      res.status >= 500 ? NETWORK_MESSAGE : FALLBACK_MESSAGE,
    );
  }
  throw new ApiError(res.status, error.message || FALLBACK_MESSAGE, error.field ?? null);
}
