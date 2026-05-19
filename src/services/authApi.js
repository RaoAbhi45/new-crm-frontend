const AUTH_BASE = '/api/auth';

// ── Token storage ──────────────────────────────────────────────────────────
export const getStoredToken = () => localStorage.getItem('auth_token');
export const getStoredRefreshToken = () => localStorage.getItem('refresh_token');

export const setTokens = (token, refreshToken) => {
  if (token) localStorage.setItem('auth_token', token);
  if (refreshToken) localStorage.setItem('refresh_token', refreshToken);
};

export const clearAuthStorage = () => {
  localStorage.removeItem('auth_token');
  localStorage.removeItem('refresh_token');
  localStorage.removeItem('user');
};

// ── Response handler ───────────────────────────────────────────────────────
const handleRes = async (res) => {
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.message || json.error || `Request failed (${res.status})`);
  return json;
};

// ── Auth endpoints ─────────────────────────────────────────────────────────
export const loginApi = (email, password) =>
  fetch(`${AUTH_BASE}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  }).then(handleRes);

export const refreshTokenApi = (refreshToken) =>
  fetch(`${AUTH_BASE}/refresh-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: refreshToken }),
  }).then(handleRes);

export const validateTokenApi = (token) =>
  fetch(`${AUTH_BASE}/validate-token`, {
    headers: { Authorization: `Bearer ${token}` },
  }).then(handleRes);

export const logoutApi = (token) =>
  fetch(`${AUTH_BASE}/logout`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ token: `Bearer ${token}` }),
  }).then(handleRes);

export const forgotPasswordApi = (email) =>
  fetch(`${AUTH_BASE}/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  }).then(handleRes);

export const resetPasswordApi = (token, newPassword) =>
  fetch(`${AUTH_BASE}/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, new_password: newPassword }),
  }).then(handleRes);

export const changePasswordApi = (currentPassword, newPassword) =>
  fetch(`${AUTH_BASE}/change-password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getStoredToken()}`,
    },
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
  }).then(handleRes);

// ── Fetch wrapper with auto token-refresh on 401 ───────────────────────────
let isRefreshing = false;
let refreshPromise = null;

export const authFetch = async (url, options = {}) => {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  let res = await fetch(url, { ...options, headers });
  if (res.status !== 401) return res;

  // Try refresh once
  if (!isRefreshing) {
    isRefreshing = true;
    refreshPromise = (async () => {
      const rt = getStoredRefreshToken();
      if (!rt) throw new Error('No refresh token');
      const data = await refreshTokenApi(rt);
      setTokens(data.new_token, data.new_refresh_token);
      return data.new_token;
    })().finally(() => {
      isRefreshing = false;
      refreshPromise = null;
    });
  }

  try {
    const newToken = await refreshPromise;
    return fetch(url, {
      ...options,
      headers: { ...headers, Authorization: `Bearer ${newToken}` },
    });
  } catch {
    clearAuthStorage();
    window.location.href = '/';
    throw new Error('Session expired. Please log in again.');
  }
};
