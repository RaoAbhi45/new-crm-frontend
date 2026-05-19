/**
 * Lead Management API Service
 * Centralized service for all Lead and Organization API calls
 * Base URL: http://localhost:8082/api/v1
 */

export const LEAD_API_BASE_URL =
  import.meta.env.VITE_LEAD_API_BASE_URL || "http://localhost:8082/api/v1";

// Common response envelope handler
const handleResponse = async (response) => {
  const json = await response.json().catch(() => ({}));
  if (!response.ok || json.status === "ERROR") {
    const err = new Error(json.message || json.error || json.detail || json.errorMessage || `API Error: ${response.status} ${response.statusText}`);
    err.responseData = json.data;
    err.status = response.status;
    err.response = json;
    throw err;
  }
  return json;
};

// Error handler
const handleError = (error) => {
  console.error("API Error:", error);
  throw error;
};

const requestLeadApi = async (path, options = {}, fallbackPath) => {
  const request = (targetPath) => fetch(`${LEAD_API_BASE_URL}${targetPath}`, options);
  const response = await request(path);

  if (response.ok || !fallbackPath || ![400, 404].includes(response.status)) {
    return handleResponse(response);
  }

  return handleResponse(await request(fallbackPath));
};

// Helper to get team member ID — reads from logged-in user if not passed explicitly
const getTeamMemberId = (teamMemberId) => {
  if (teamMemberId) return teamMemberId;
  try {
    const u = JSON.parse(localStorage.getItem("user") || "{}");
    return u.id || 1;
  } catch {
    return 1;
  }
};

// Manager ID is resolved dynamically from user context; fallback to 1 if unknown
const getManagerForBDE = () => {
  try {
    const u = JSON.parse(localStorage.getItem("user") || "{}");
    return u.managerId || 1;
  } catch { return 1; }
};

// ─────────────────────────────────────────────────────────────────────────────
// LEAD APIs
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 1. Create Lead From Inquiry
 * POST /leads/from-inquiry
 */
export const createLeadFromInquiry = async (payload, teamMemberId = 1) => {
  try {
    const response = await fetch(`${LEAD_API_BASE_URL}/leads/from-inquiry`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Team-Member-Id": getTeamMemberId(teamMemberId).toString(),
      },
      body: JSON.stringify(payload),
    });
    return handleResponse(response);
  } catch (error) {
    return handleError(error);
  }
};

/**
 * 2. Get Lead Details
 * GET /leads/{id}
 */
export const getLeadDetails = async (leadId, teamMemberId = 1) => {
  try {
    return requestLeadApi(`/leads/${leadId}`, {
      method: "GET",
      headers: {
        "X-Team-Member-Id": getTeamMemberId(teamMemberId).toString(),
      },
    });
  } catch (error) {
    return handleError(error);
  }
};

/**
 * 3. Update Lead Details
 * PUT /leads/{id}
 */
export const updateLeadDetails = async (leadId, payload, teamMemberId = 1) => {
  try {
    return requestLeadApi(`/leads/${leadId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-Team-Member-Id": getTeamMemberId(teamMemberId).toString(),
      },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    return handleError(error);
  }
};

/**
 * 4. Assign BDE to Lead
 * POST /leads/{id}/assign-bde
 */
export const assignBDEToLead = async (leadId, bdeId, teamMemberId = 2) => {
  try {
    const response = await fetch(`${LEAD_API_BASE_URL}/leads/${leadId}/assign-bde`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Team-Member-Id": getTeamMemberId(teamMemberId).toString(),
      },
      body: JSON.stringify({ bdeId }),
    });
    return handleResponse(response);
  } catch (error) {
    return handleError(error);
  }
};

/**
 * 5. Submit Lead For Qualification
 * POST /leads/{id}/submit-qualification
 */
export const submitLeadForQualification = async (leadId, teamMemberId = 1) => {
  try {
    const response = await fetch(`${LEAD_API_BASE_URL}/leads/${leadId}/submit-qualification`, {
      method: "POST",
      headers: {
        "X-Team-Member-Id": getTeamMemberId(teamMemberId).toString(),
      },
    });
    if (response.ok || ![400, 404].includes(response.status)) {
      return handleResponse(response);
    }

    const fallbackResponse = await fetch(`${LEAD_API_BASE_URL}/leads/${leadId}/submit-approval`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Team-Member-Id": getTeamMemberId(teamMemberId).toString(),
      },
      body: JSON.stringify({ managerId: getManagerForBDE() }),
    });
    return handleResponse(fallbackResponse);
  } catch (error) {
    return handleError(error);
  }
};

/**
 * 6. Get Duplicate Candidates
 * GET /leads/{id}/duplicates
 */
export const getLeadDuplicates = async (leadId) => {
  try {
    const response = await fetch(`${LEAD_API_BASE_URL}/leads/${leadId}/duplicates`, {
      method: "GET",
    });
    return handleResponse(response);
  } catch (error) {
    return handleError(error);
  }
};

/**
 * 7. Get Lead Activities
 * GET /leads/{id}/activities
 */
export const getLeadActivities = async (leadId) => {
  try {
    const response = await fetch(`${LEAD_API_BASE_URL}/leads/${leadId}/activities`, {
      method: "GET",
    });
    return handleResponse(response);
  } catch (error) {
    return handleError(error);
  }
};

/**
 * 8. Get Approval History
 * GET /leads/{id}/approval-history
 */
export const getApprovalHistory = async (leadId) => {
  try {
    const response = await fetch(`${LEAD_API_BASE_URL}/leads/${leadId}/approval-history`, {
      method: "GET",
    });
    return handleResponse(response);
  } catch (error) {
    return handleError(error);
  }
};

/**
 * 9. Convert Lead To Opportunity
 * POST /leads/{id}/convert
 */
export const convertLeadToOpportunity = async (leadId, teamMemberId = 1) => {
  try {
    const response = await fetch(`${LEAD_API_BASE_URL}/leads/${leadId}/convert`, {
      method: "POST",
      headers: {
        "X-Team-Member-Id": getTeamMemberId(teamMemberId).toString(),
      },
    });
    return handleResponse(response);
  } catch (error) {
    return handleError(error);
  }
};

/**
 * 10. Mark Lead Lost
 * POST /leads/{id}/mark-lost?reason={reason}
 */
export const markLeadLost = async (leadId, reason, teamMemberId = 1) => {
  try {
    const response = await fetch(
      `${LEAD_API_BASE_URL}/leads/${leadId}/mark-lost?reason=${encodeURIComponent(reason)}`,
      {
        method: "POST",
        headers: {
          "X-Team-Member-Id": getTeamMemberId(teamMemberId).toString(),
        },
      }
    );
    return handleResponse(response);
  } catch (error) {
    return handleError(error);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// APPROVAL APIs
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 11. Get Pending Approvals
 * GET /approvals/pending
 */
export const getPendingApprovals = async (teamMemberId = 2) => {
  try {
    const response = await fetch(`${LEAD_API_BASE_URL}/approvals/pending`, {
      method: "GET",
      headers: {
        "X-Team-Member-Id": getTeamMemberId(teamMemberId).toString(),
      },
    });
    return handleResponse(response);
  } catch (error) {
    return handleError(error);
  }
};

/**
 * 12. Submit Approval Decision
 * POST /approvals/{leadId}/decision
 */
export const submitApprovalDecision = async (leadId, status, comments, teamMemberId = 2) => {
  try {
    const response = await fetch(`${LEAD_API_BASE_URL}/approvals/${leadId}/decision`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Team-Member-Id": getTeamMemberId(teamMemberId).toString(),
      },
      body: JSON.stringify({ status, comments }),
    });
    return handleResponse(response);
  } catch (error) {
    return handleError(error);
  }
};

/**
 * 13. Get Approved / Qualified Leads
 * GET /approvals/approved
 */
export const getApprovedLeads = async () => {
  try {
    const response = await fetch(`${LEAD_API_BASE_URL}/approvals/approved`, {
      method: "GET",
    });
    return handleResponse(response);
  } catch (error) {
    return handleError(error);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// DASHBOARD APIs
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 14. Dashboard - All Leads
 * GET /dashboard/leads
 */
export const getDashboardAllLeads = async () => {
  try {
    const response = await fetch(`${LEAD_API_BASE_URL}/dashboard/leads`, {
      method: "GET",
    });
    return handleResponse(response);
  } catch (error) {
    return handleError(error);
  }
};

/**
 * 15. Dashboard - Unassigned Leads
 * GET /dashboard/leads/unassigned
 */
export const getDashboardUnassignedLeads = async () => {
  try {
    const response = await fetch(`${LEAD_API_BASE_URL}/dashboard/leads/unassigned`, {
      method: "GET",
    });
    return handleResponse(response);
  } catch (error) {
    return handleError(error);
  }
};

/**
 * 16. Dashboard - My Assigned Leads
 * GET /dashboard/leads/my-assigned
 */
export const getDashboardMyAssignedLeads = async (teamMemberId = 1) => {
  try {
    const response = await fetch(`${LEAD_API_BASE_URL}/dashboard/leads/my-assigned`, {
      method: "GET",
      headers: {
        "X-Team-Member-Id": getTeamMemberId(teamMemberId).toString(),
      },
    });
    return handleResponse(response);
  } catch (error) {
    return handleError(error);
  }
};

/**
 * 17. Dashboard - Qualified Leads
 * GET /dashboard/leads/qualified
 */
export const getDashboardQualifiedLeads = async () => {
  try {
    const response = await fetch(`${LEAD_API_BASE_URL}/dashboard/leads/qualified`, {
      method: "GET",
    });
    return handleResponse(response);
  } catch (error) {
    return handleError(error);
  }
};

/**
 * 18. Dashboard - Leads By Status
 * GET /dashboard/leads/status/{status}
 */
export const getDashboardLeadsByStatus = async (status) => {
  try {
    const response = await fetch(`${LEAD_API_BASE_URL}/dashboard/leads/status/${status}`, {
      method: "GET",
    });
    return handleResponse(response);
  } catch (error) {
    return handleError(error);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// ORGANIZATION APIs
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 19. Create Organization
 * POST /organizations
 */
export const createOrganization = async (payload) => {
  try {
    const response = await fetch(`${LEAD_API_BASE_URL}/organizations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    return handleResponse(response);
  } catch (error) {
    return handleError(error);
  }
};

/**
 * 20. Get All Organizations
 * GET /organizations
 */
export const getAllOrganizations = async () => {
  try {
    const response = await fetch(`${LEAD_API_BASE_URL}/organizations`, {
      method: "GET",
    });
    return handleResponse(response);
  } catch (error) {
    return handleError(error);
  }
};

/**
 * 21. Search Organizations
 * GET /organizations/search?query={text}
 */
export const searchOrganizations = async (query) => {
  try {
    const response = await fetch(
      `${LEAD_API_BASE_URL}/organizations/search?query=${encodeURIComponent(query)}`,
      {
        method: "GET",
      }
    );
    return handleResponse(response);
  } catch (error) {
    return handleError(error);
  }
};

/**
 * 22. Get Organization By ID
 * GET /organizations/{id}
 */
export const getOrganizationById = async (organizationId) => {
  try {
    const response = await fetch(`${LEAD_API_BASE_URL}/organizations/${organizationId}`, {
      method: "GET",
    });
    return handleResponse(response);
  } catch (error) {
    return handleError(error);
  }
};

/**
 * 23. Update Organization
 * PUT /organizations/{id}
 */
export const updateOrganization = async (organizationId, payload) => {
  try {
    const response = await fetch(`${LEAD_API_BASE_URL}/organizations/${organizationId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    return handleResponse(response);
  } catch (error) {
    return handleError(error);
  }
};

/**
 * 24. Get Organizations By Industry
 * GET /organizations/industry/{industry}
 */
export const getOrganizationsByIndustry = async (industry) => {
  try {
    const response = await fetch(`${LEAD_API_BASE_URL}/organizations/industry/${industry}`, {
      method: "GET",
    });
    return handleResponse(response);
  } catch (error) {
    return handleError(error);
  }
};

export default {
  // Lead APIs
  createLeadFromInquiry,
  getLeadDetails,
  updateLeadDetails,
  assignBDEToLead,
  submitLeadForQualification,
  getLeadDuplicates,
  getLeadActivities,
  getApprovalHistory,
  convertLeadToOpportunity,
  markLeadLost,
  // Approval APIs
  getPendingApprovals,
  submitApprovalDecision,
  getApprovedLeads,
  // Dashboard APIs
  getDashboardAllLeads,
  getDashboardUnassignedLeads,
  getDashboardMyAssignedLeads,
  getDashboardQualifiedLeads,
  getDashboardLeadsByStatus,
  // Organization APIs
  createOrganization,
  getAllOrganizations,
  searchOrganizations,
  getOrganizationById,
  updateOrganization,
  getOrganizationsByIndustry,
};
