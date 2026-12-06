// Small fetch wrapper: adds the JWT, parses JSON and throws readable errors
export const getToken = () => localStorage.getItem('token');

export async function api(path, { method = 'GET', body } = {}) {
  const token = getToken();
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.dispatchEvent(new Event('auth-expired')); // App listens and returns to the login page
    }
    throw new Error(
      data.message ||
        (res.status >= 500 ? 'Cannot reach the server. Please check that the backend is running.' : 'Request failed')
    );
  }
  return data;
}
