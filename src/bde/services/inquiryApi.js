/**
 * Inquiry Service API
 * Vite proxy: /api/inq/* → http://localhost:8081/api/v1/*
 */

const SVC = '/api/inq';

const getUserId = () => {
  try {
    return JSON.parse(localStorage.getItem('user') || '{}').id || null;
  } catch {
    return null;
  }
};

const http = async (method, path, { body, teamMemberId } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  const id = teamMemberId ?? getUserId();
  if (id) headers['X-Team-Member-Id'] = id;

  const res = await fetch(`${SVC}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const json = await res.json().catch(() => ({}));

  if (!res.ok || json.status === 'ERROR') {
    const err = new Error(json.message || `HTTP ${res.status}`);
    err.status = res.status;
    err.data = json.data;
    throw err;
  }
  return json;
};

// POST /inquiries
export const createInquiry = (payload) =>
  http('POST', '/inquiries', { body: payload });

// GET /inquiries/:id
export const getInquiryById = (id) =>
  http('GET', `/inquiries/${id}`);

// PUT /inquiries/:id  (requires auth)
export const updateInquiry = (id, payload) =>
  http('PUT', `/inquiries/${id}`, { body: payload });

// POST /inquiries/:id/convert  (requires auth)
export const convertInquiry = (id) =>
  http('POST', `/inquiries/${id}/convert`);

// POST /inquiries/:id/close  (requires auth)
export const closeInquiry = (id) =>
  http('POST', `/inquiries/${id}/close`);

// GET /inquiries/:id/activities
export const getInquiryActivities = (id) =>
  http('GET', `/inquiries/${id}/activities`);

// POST /inquiries/:id/analyze
export const analyzeInquiry = (id) =>
  http('POST', `/inquiries/${id}/analyze`);

// GET /dashboard/inquiries
export const getDashboardInquiries = () =>
  http('GET', '/dashboard/inquiries');

// POST /dashboard/inquiries/:id/assign  (requires auth)
export const assignInquiry = (id, teamMemberId) =>
  http('POST', `/dashboard/inquiries/${id}/assign`, { teamMemberId });

// GET /my-inquiries  (requires auth)
export const getMyInquiries = () =>
  http('GET', '/my-inquiries');
