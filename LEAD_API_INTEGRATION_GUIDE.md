# Lead Management API Integration Guide

## Overview
This guide provides instructions for integrating the Spring Boot Lead Management microservice APIs into the React CRM frontend. The centralized API service has been created at `src/bde/services/leadApi.js`.

## Base Configuration
- **Base URL**: `http://localhost:8082/api/v1`
- **Default Team Member ID**: 1 (Executive/BDE), 2 (Manager)
- **Header**: `X-Team-Member-Id` (required for most APIs)
- **Content-Type**: `application/json` (for POST/PUT requests)

## Response Envelope Format
All API responses follow this structure:
```javascript
{
  "status": "SUCCESS" | "ERROR",
  "message": "string",
  "data": {},
  "timestamp": "datetime"
}
```

### Response Handling Pattern
```javascript
// For successful API calls
if (response.status === 'SUCCESS' && response.data) {
  // Use response.data
  setData(response.data);
} else {
  setError(response.message || 'Failed to fetch');
}

// For errors
catch (err) {
  console.error('Error:', err);
  setError('Failed to load. Please try again.');
}
```

## Implementation Status

### ✅ Completed
1. **leadApi.js** - Centralized API service created with all 24 endpoints
2. **MyLeads.jsx** - BDE lead list integrated with `getDashboardMyAssignedLeads()`
3. **MyOpportunities.jsx** - Opportunities list integrated with conversion data

### 🔄 In Progress
1. **LeadDetail.jsx** - Imports added, needs state management and API calls
2. **AllLeads.jsx** - Needs API integration
3. **PendingApprovals.jsx** - Needs API integration
4. **Dashboard pages** - Need dashboard API integration

## Integration Checklist for Each Page

### For List Pages (MyLeads, AllLeads, etc.)

Add to component:
```javascript
import { useEffect, useState } from 'react';
import { getDashboardMyAssignedLeads } from '../services/leadApi'; // Or appropriate API

// Add state
const [leads, setLeads] = useState([]);
const [loading, setLoading] = useState(true);
const [error, setError] = useState(null);

// Add useEffect to fetch data
useEffect(() => {
  const fetchLeads = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await getDashboardMyAssignedLeads(1); // or other API
      if (response.status === 'SUCCESS' && response.data) {
        setLeads(response.data);
      } else {
        setError(response.message || 'Failed to fetch leads');
      }
    } catch (err) {
      console.error('Error fetching leads:', err);
      setError('Failed to load leads. Please try again.');
    } finally {
      setLoading(false);
    }
  };
  fetchLeads();
}, []);

// Add UI for loading/error states
{error && (
  <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4">
    <p className="text-sm text-red-800">
      <strong>Error:</strong> {error}
    </p>
  </div>
)}

{loading && (
  <div className="mb-5 rounded-lg border border-blue-200 bg-blue-50 p-4">
    <p className="text-sm text-blue-800">Loading...</p>
  </div>
)}
```

### For Detail Pages (LeadDetail, etc.)

```javascript
import { useParams } from 'react-router-dom';
import { 
  getLeadDetails, 
  updateLeadDetails,
  getLeadActivities,
  submitLeadForQualification,
  // ... other APIs
} from '../services/leadApi';

// Get lead ID from URL
const { leadId } = useParams();

// Add states
const [lead, setLead] = useState(null);
const [activities, setActivities] = useState([]);
const [loading, setLoading] = useState(true);
const [error, setError] = useState(null);
const [success, setSuccess] = useState('');

// Fetch lead details
useEffect(() => {
  const fetchLeadData = async () => {
    try {
      setLoading(true);
      const leadRes = await getLeadDetails(leadId, 1);
      if (leadRes.status === 'SUCCESS') {
        setLead(leadRes.data);
      }
      
      const actRes = await getLeadActivities(leadId);
      if (actRes.status === 'SUCCESS') {
        setActivities(actRes.data);
      }
    } catch (err) {
      setError('Failed to load lead details');
    } finally {
      setLoading(false);
    }
  };
  if (leadId) fetchLeadData();
}, [leadId]);

// Handle lead update
const handleUpdateLead = async (payload) => {
  try {
    const response = await updateLeadDetails(leadId, payload, 1);
    if (response.status === 'SUCCESS') {
      setSuccess('Lead updated successfully');
      setLead(response.data);
      // Refresh data
    } else {
      setError(response.message || 'Failed to update lead');
    }
  } catch (err) {
    setError('Error updating lead');
  }
};
```

### For Action Buttons (Submit, Approve, Reject, Convert, etc.)

```javascript
// Submit for Qualification
const handleSubmitQualification = async () => {
  try {
    const response = await submitLeadForQualification(leadId, 1);
    if (response.status === 'SUCCESS') {
      setSuccess('Lead submitted for approval');
      // Refresh lead and navigate
    } else {
      setError(response.message);
    }
  } catch (err) {
    setError('Failed to submit lead');
  }
};

// Approve/Reject Decision
const handleApprovalDecision = async (status, comments) => {
  try {
    const response = await submitApprovalDecision(leadId, status, comments, 2); // Manager ID
    if (response.status === 'SUCCESS') {
      setSuccess(`Lead ${status.toLowerCase()} successfully`);
      // Refresh data
    } else {
      setError(response.message);
    }
  } catch (err) {
    setError('Failed to process approval');
  }
};

// Convert to Opportunity
const handleConvertToOpp = async () => {
  try {
    const response = await convertLeadToOpportunity(leadId, 1);
    if (response.status === 'SUCCESS') {
      setSuccess('Lead converted to opportunity');
      navigate('/opportunities'); // Or refresh
    } else {
      setError(response.message);
    }
  } catch (err) {
    setError('Failed to convert lead');
  }
};

// Mark Lost
const handleMarkLost = async (reason) => {
  try {
    const response = await markLeadLost(leadId, reason, 1);
    if (response.status === 'SUCCESS') {
      setSuccess('Lead marked as lost');
      navigate('/my-leads'); // Or refresh
    } else {
      setError(response.message);
    }
  } catch (err) {
    setError('Failed to mark lead as lost');
  }
};

// Assign BDE
const handleAssignBDE = async (bdeId) => {
  try {
    const response = await assignBDEToLead(leadId, bdeId, 2); // Manager ID
    if (response.status === 'SUCCESS') {
      setSuccess('Lead assigned to BDE');
      // Refresh
    } else {
      setError(response.message);
    }
  } catch (err) {
    setError('Failed to assign lead');
  }
};
```

## Pages to Update - Detailed Instructions

### 1. **Manager Pages/AllLeads.jsx**
- Import: `getDashboardAllLeads`, `getDashboardUnassignedLeads`, `getDashboardLeadsByStatus`
- Use appropriate API based on selected tab
- For "Unassigned": Use `getDashboardUnassignedLeads()`
- For status tabs: Use `getDashboardLeadsByStatus(status)`
- For "All Leads": Use `getDashboardAllLeads()`

### 2. **Manager Pages/PendingApprovals.jsx**
- Import: `getPendingApprovals`, `submitApprovalDecision`
- Fetch approvals using `getPendingApprovals(2)` (Manager ID)
- For Approve/Reject buttons: Use `submitApprovalDecision(leadId, 'APPROVED'/'REJECTED', comments, 2)`
- Show success message: "Lead approved successfully" or "Lead rejected successfully"

### 3. **BDE Pages/LeadDetail.jsx**
- Already has imports added
- Add state for lead, activities, approvals, duplicates
- Fetch: getLeadDetails, getLeadActivities, getApprovalHistory, getLeadDuplicates
- Handle actions: submitLeadForQualification, convertLeadToOpportunity, markLeadLost

### 4. **BDE Pages/InquiryDetail.jsx**
- Import: `createLeadFromInquiry`
- Add button/modal: "Convert to Lead"
- On submit: Call `createLeadFromInquiry(payload, 1)`
- Payload: { inquiryId, organizationId, jobTitle, department, decisionAuthority, budgetAuthority }
- Show success message: "Lead created successfully"

### 5. **BDE Pages/Dashboard.jsx**
- Import: `getDashboardMyAssignedLeads`, `getDashboardQualifiedLeads`
- Use for KPI cards and recent leads display
- Add loading states for each section

### 6. **Manager Pages/Dashboard.jsx**
- Import: `getDashboardAllLeads`, `getDashboardUnassignedLeads`
- Use for overview statistics
- Add loading states

## Common Utilities

### Toast/Notification Component
Create a simple notification system:
```javascript
const [toast, setToast] = useState({ show: false, message: '', type: 'info' });

const showToast = (message, type = 'info') => {
  setToast({ show: true, message, type });
  setTimeout(() => setToast({ ...toast, show: false }), 3000);
};

// Usage in UI:
{toast.show && (
  <div className={`fixed top-4 right-4 p-4 rounded ${
    toast.type === 'success' ? 'bg-green-100 text-green-800' :
    toast.type === 'error' ? 'bg-red-100 text-red-800' :
    'bg-blue-100 text-blue-800'
  }`}>
    {toast.message}
  </div>
)}
```

### Error Boundary
Wrap pages with error boundary for better error handling.

## Testing the Integration

### 1. Start Backend Service
```bash
# Ensure Spring Boot service is running on http://localhost:8082/api/v1
```

### 2. Test with Mock Data Fallback
- All pages currently fallback to mock data if API is unavailable
- To test API: Check browser Network tab to see API calls
- Verify response status and data structure

### 3. Verify API Calls
- Open DevTools > Network tab
- Perform action (e.g., fetch leads)
- Check if request goes to `http://localhost:8082/api/v1/...`
- Verify response has `status: "SUCCESS"` and data

## Environment Variables (Optional)
Create `.env` file if you need different API base URL per environment:
```
REACT_APP_LEAD_API_BASE_URL=http://localhost:8082/api/v1
```

Update `leadApi.js`:
```javascript
const LEAD_API_BASE_URL = process.env.REACT_APP_LEAD_API_BASE_URL || "http://localhost:8082/api/v1";
```

## Troubleshooting

### CORS Issues
If you get CORS errors, ensure the Spring Boot service has CORS enabled for `http://localhost:3000` (or your frontend URL).

### 404 Errors
- Verify API endpoint URL matches the specification
- Check if Spring Boot service is running
- Verify team member IDs (1 = BDE/Executive, 2 = Manager)

### Auth Errors
- Some APIs require `X-Team-Member-Id` header
- Verify the team member ID is being sent correctly

### Data Mapping Issues
If API returns different field names:
- Check the response envelope structure
- Map fields appropriately when setting state
- Use optional chaining (`?.`) for undefined fields

## Next Steps

1. **Update Manager Pages**: Start with AllLeads.jsx and PendingApprovals.jsx
2. **Update BDE Detail Pages**: Complete LeadDetail.jsx integration
3. **Add Inquiry Integration**: Update InquiryDetail.jsx to create leads
4. **Dashboard Integration**: Connect dashboard pages to APIs
5. **Testing**: Test all CRUD operations end-to-end
6. **Error Handling**: Implement comprehensive error handling
7. **Loading States**: Add skeleton loaders for better UX
8. **Notifications**: Add toast notifications for user feedback

## API Endpoint Reference Quick Link

| # | Operation | Method | Endpoint | Header |
|---|-----------|--------|----------|--------|
| 1 | Create Lead From Inquiry | POST | `/leads/from-inquiry` | X-Team-Member-Id: 1 |
| 2 | Get Lead Details | GET | `/leads/{id}` | X-Team-Member-Id |
| 3 | Update Lead Details | PUT | `/leads/{id}` | X-Team-Member-Id |
| 4 | Assign BDE | POST | `/leads/{id}/assign-bde` | X-Team-Member-Id: 2 |
| 5 | Submit for Qualification | POST | `/leads/{id}/submit-qualification` | X-Team-Member-Id: 1 |
| 6 | Get Duplicates | GET | `/leads/{id}/duplicates` | - |
| 7 | Get Activities | GET | `/leads/{id}/activities` | - |
| 8 | Get Approval History | GET | `/leads/{id}/approval-history` | - |
| 9 | Convert to Opportunity | POST | `/leads/{id}/convert` | X-Team-Member-Id |
| 10 | Mark Lost | POST | `/leads/{id}/mark-lost?reason=` | X-Team-Member-Id |
| 11 | Get Pending Approvals | GET | `/approvals/pending` | X-Team-Member-Id: 2 |
| 12 | Approval Decision | POST | `/approvals/{leadId}/decision` | X-Team-Member-Id: 2 |
| 13 | Get Approved Leads | GET | `/approvals/approved` | - |
| 14 | Dashboard All Leads | GET | `/dashboard/leads` | - |
| 15 | Dashboard Unassigned | GET | `/dashboard/leads/unassigned` | - |
| 16 | Dashboard My Assigned | GET | `/dashboard/leads/my-assigned` | X-Team-Member-Id: 1 |
| 17 | Dashboard Qualified | GET | `/dashboard/leads/qualified` | - |
| 18 | Dashboard By Status | GET | `/dashboard/leads/status/{status}` | - |
| 19 | Create Organization | POST | `/organizations` | - |
| 20 | Get All Organizations | GET | `/organizations` | - |
| 21 | Search Organizations | GET | `/organizations/search?query=` | - |
| 22 | Get Organization | GET | `/organizations/{id}` | - |
| 23 | Update Organization | PUT | `/organizations/{id}` | - |
| 24 | Get By Industry | GET | `/organizations/industry/{industry}` | - |
