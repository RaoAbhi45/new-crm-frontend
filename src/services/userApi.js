import { getStoredToken } from './authApi';

const USER_BASE = '/api/users';

const authHeader = () => {
  const token = getStoredToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const handleRes = async (res) => {
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.message || `Request failed (${res.status})`);
  return json;
};

const toArray = (json) =>
  Array.isArray(json) ? json : json.data || json.users || json.teamMembers || [];

// Returns team members for a given manager (by name). Pass null to get all users.
export const getTeamMembers = async (managerName = null) => {
  const url = managerName
    ? `${USER_BASE}?manager=${encodeURIComponent(managerName)}`
    : USER_BASE;
  const res = await fetch(url, { headers: authHeader() });
  const json = await handleRes(res);
  return toArray(json);
};

// Returns only BDE-role users (optionally scoped to a manager)
export const getBdeUsers = async (managerName = null) => {
  try {
    const all = await getTeamMembers(managerName);
    const bdes = all.filter(u => {
      const role = (u.role || '').toLowerCase();
      const desig = (u.designation || '').toLowerCase();
      return role.includes('executive') || role === 'bde' || desig === 'bde';
    });
    return bdes;
  } catch {
    return [];
  }
};

// Normalise a user object from the backend into a consistent shape
export const normalizeUser = (u = {}) => ({
  id:          u.id || u.userId || u.user_id || '',
  name:        u.name || u.fullName || u.displayName || u.email?.split('@')[0] || '',
  email:       u.email || '',
  role:        (u.role || '').toLowerCase(),
  designation: u.designation || u.jobTitle || '',
  avatar:      (u.name || u.email || '').trim().split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 2),
});
