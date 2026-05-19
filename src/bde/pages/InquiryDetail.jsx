import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  getInquiryById,
  getInquiryActivities,
  updateInquiry,
  closeInquiry,
  convertInquiry,
  analyzeInquiry,
} from '../services/inquiryApi';
import { createOrganization, createLeadFromInquiry } from '../services/leadApi';
import { Copy } from "lucide-react";
import Sidebar from '../components/ui/layout/Sidebar';
import TopBar from '../components/ui/layout/TopBar';
import { normalizeStatus, splitCustomerName } from '../services/apiNormalize';

const categoryMap = {
  Training:            ["Walk-In / Direct", "College", "University", "Institution", "Organization"],
  "Partnership Program": ["Franchise", "Partnership"],
  Services:            ["Product Sales", "IT", "Digital Marketing", "Turnkey Project"],
  Consulting:          ["Internship", "Placement"],
};

const categoryToVerticalMap = {
  Training: "CEA",
  "Partnership Program": "CEPP",
  Services: "CES",
  Consulting: "CEC",
};

const resolveOwner = (ob) => ob || null;

/* ─────────────────────────────────────────────
   MAIN INQUIRY DETAIL
───────────────────────────────────────────── */
export default function InquiryDetail() {
  const { reqNo, id } = useParams();
  const inquiryId = reqNo || id;
  const navigate = useNavigate();


  const [inquiry, setInquiry] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activity, setActivity] = useState([]);
  const [toast, setToast] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const toastTimer = useRef(null);

  const showToast = (msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3000);
  };

  const [status, setStatus]           = useState('');
  const [owner, setOwner]             = useState(null);
  const [, setShowReassign]           = useState(false);
  const [category, setCategory]       = useState("");
  const [subCategory, setSubCategory] = useState("");
  const [callOutcome, setCallOutcome] = useState("");
  const [remarks, setRemarks]         = useState("");
  const [copied, setCopied]           = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState('inquiry');
  const [showConvertModal, setShowConvertModal] = useState(false);
  const [orgName, setOrgName]         = useState('');
  const [orgIndustry, setOrgIndustry] = useState('');
  const [converting, setConverting]   = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const [businessVertical, setBusinessVertical] = useState("");
  const [savedMessage, setSavedMessage] = useState("");

  const handleSearchChange = (e) => {
    setSearchValue(e.target.value);
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);
        const inquiryRes = await getInquiryById(inquiryId);
        if (inquiryRes.status === 'SUCCESS' && inquiryRes.data) {
          const { fullName, firstName, lastName } = splitCustomerName(inquiryRes.data);
          setInquiry({
            ...inquiryRes.data,
            customerName: fullName,
            firstName,
            lastName,
            status: normalizeStatus(inquiryRes.data.status, 'New'),
          });
          setStatus(normalizeStatus(inquiryRes.data.status, 'New'));
          setOwner(resolveOwner(inquiryRes.data.ownedBy));
          setCategory(inquiryRes.data.category || inquiryRes.data.areaOfInterest || '');
          setSubCategory(inquiryRes.data.subCategory || '');
          setBusinessVertical(inquiryRes.data.businessVertical || categoryToVerticalMap[inquiryRes.data.category || inquiryRes.data.areaOfInterest] || '');
          setCallOutcome(inquiryRes.data.callOutcome || '');
          setRemarks(inquiryRes.data.executiveRemarks || '');
        }
        const actRes = await getInquiryActivities(inquiryId);
        if (actRes.status === 'SUCCESS' && actRes.data) {
          setActivity(actRes.data);
        }
      } catch (err) {
        setError(err.message || 'Failed to load inquiry');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [inquiryId]);

  const isClosed = status === "Closed";
  const isConverted = status === "Converted to Lead";

  const data = {
    id: inquiryId,
    prospect: {
      firstName: inquiry?.firstName || "",
      lastName:  inquiry?.lastName || "",
      email:     inquiry?.email || "",
      phone:     inquiry?.phone || "",
      message:   inquiry?.executiveRemarks || "",
    },
  };

  /* ── Handlers ── */
  const copyToClipboard = async (text, type) => {
    await navigator.clipboard.writeText(text);
    setCopied(type);
    setTimeout(() => setCopied(""), 1200);
  };


  // API-backed handlers
  const refreshActivity = async () => {
    try {
      const actRes = await getInquiryActivities(inquiryId);
      if (actRes.data) setActivity(Array.isArray(actRes.data) ? actRes.data : []);
    } catch { /* silent */ }
  };

  const markClosed = async () => {
    if (status === "Closed") return;
    try {
      setLoading(true);
      await closeInquiry(inquiryId);
      setStatus("Closed");
      showToast("Inquiry closed");
      refreshActivity();
    } catch (err) {
      showToast(err.message || 'Failed to close inquiry');
    } finally {
      setLoading(false);
    }
  };

  const saveInternalUpdate = async () => {
    try {
      setLoading(true);
      setSavedMessage("");
      const updateRes = await updateInquiry(inquiryId, {
        category,
        subCategory,
        businessVertical,
        callOutcome,
        executiveRemarks: remarks,
      });
      if (updateRes.data) {
        setInquiry((prev) => ({ ...prev, ...updateRes.data }));
        setCategory(updateRes.data.category || updateRes.data.areaOfInterest || category);
        setSubCategory(updateRes.data.subCategory || subCategory);
        setBusinessVertical(updateRes.data.businessVertical || categoryToVerticalMap[updateRes.data.category] || businessVertical);
        setCallOutcome(updateRes.data.callOutcome || callOutcome);
        setRemarks(updateRes.data.executiveRemarks || remarks);
      }
      setSavedMessage("Changes saved successfully.");
      showToast("Changes saved");
      refreshActivity();
    } catch (err) {
      showToast(err.message || 'Failed to update inquiry');
    } finally {
      setLoading(false);
    }
  };

  const convertToLead = () => {
    if (status === "Converted to Lead") return;
    setOrgName('');
    setOrgIndustry('');
    setShowConvertModal(true);
  };

  const handleConvertConfirm = async () => {
    if (!orgName.trim() || !orgIndustry) {
      showToast('Organization name and industry are required');
      return;
    }
    try {
      setConverting(true);
      const orgRes = await createOrganization({ organizationName: orgName.trim(), industry: orgIndustry });
      const orgId = orgRes.data?.id || orgRes.data?.organizationId;
      if (!orgId) throw new Error('Organization creation failed — no ID returned');
      await convertInquiry(inquiryId);
      await createLeadFromInquiry({ inquiryId: Number(inquiryId), organizationId: orgId });
      setStatus("Converted to Lead");
      setShowConvertModal(false);
      showToast('Lead created successfully');
      refreshActivity();
    } catch (err) {
      showToast(err.message || 'Failed to convert inquiry');
    } finally {
      setConverting(false);
    }
  };

  const handleAnalyze = async () => {
    try {
      setAnalyzing(true);
      const res = await analyzeInquiry(inquiryId);
      showToast(res.data?.analysis ? "Analysis complete" : "Analysis done");
    } catch (err) {
      showToast(err.message || 'Analysis failed');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleConfirmReassign = (exec) => {
    const prev = owner;
    setOwner(exec);
    setShowReassign(false);
    setActivity((a) => [
      {
        title: `Reassigned to ${exec.name}`,
        sub: `${prev ? `Previously: ${prev.name} • ` : ""}System • ${new Date().toLocaleString()}`,
      },
      ...a,
    ]);
  };
  void handleConfirmReassign;

  /* status badge colour */
  const statusBadge = {
    New:                 "bg-yellow-100 text-yellow-800",
    Open:                "bg-blue-100 text-blue-800",
    Closed:              "bg-gray-200 text-gray-600",
    "Converted to Lead": "bg-green-100 text-green-800",
  }[status] || "bg-gray-100 text-gray-600";

  /* ── UI ── */
  // UI
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f4f2]">
        <div className="text-center">
          <div className="inline-block mb-3">
            <div className="w-10 h-10 border-4 border-gray-200 border-t-[#755949] rounded-full animate-spin" />
          </div>
          <p className="text-gray-600 text-sm">Loading inquiry details...</p>
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f4f2]">
        <div className="text-center bg-red-50 border border-red-200 rounded-lg p-6 max-w-md">
          <p className="text-red-700 font-medium mb-2">Failed to load inquiry</p>
          <p className="text-red-600 text-sm mb-4">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-red-600 text-white rounded text-sm hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="flex min-h-screen" style={{ backgroundColor: '#f7f4f2' }}>
      {/* Sticky Sidebar */}
      <div className="sticky top-0 hidden h-screen lg:block">
        <Sidebar
          isOpen={sidebarOpen}
          toggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          activeMenu={activeMenu}
          setActiveMenu={setActiveMenu}
        />
      </div>
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <TopBar
          title="Inquiry Queue"
          showBreadcrumb={true}
          breadcrumbItems={[
            { label: 'CRM' },
            { label: 'Inquiry Queue', onClick: () => navigate('/bde/inquiry') },
            { label: 'Inquiry Detail', active: true },
          ]}
          showSearch={true}
          searchPosition="center"
          searchPlaceholder="Search Leads"
          searchWidth="w-full sm:w-[300px]"
          searchValue={searchValue}
          onSearchChange={handleSearchChange}
          showNotification={true}
          showProfile={true}
          showProfileArrow={true}
          showLeadActions={true}
          onMenuToggle={() => setSidebarOpen(!sidebarOpen)}
        />
        {/* Header */}
          <div className="px-4 py-4 sm:px-6 lg:px-8 border-b border-gray-100">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${statusBadge}`}>
                    {status}
                  </span>
                  <span className="text-xs text-gray-400">Inquiry Stage</span>
                </div>
              </div>

              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={convertToLead}
                  disabled={isConverted || isClosed}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors
                    ${isConverted || isClosed
                      ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                      : "bg-emerald-600 hover:bg-emerald-700 text-white"
                    }`}
                >
                  ✦ Convert To Lead
                </button>
                <button
                  onClick={markClosed}
                  disabled={isClosed || isConverted}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors
                    ${isClosed || isConverted
                      ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                      : "bg-red-500 hover:bg-red-600 text-white"
                    }`}
                >
                  ✕ Mark Closed
                </button>
                <button
                  onClick={handleAnalyze}
                  disabled={analyzing || isClosed}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors
                    ${analyzing || isClosed
                      ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                      : "bg-blue-500 hover:bg-blue-600 text-white"
                    }`}
                >
                  {analyzing ? "Analyzing…" : "⚡ Analyze"}
                </button>
              </div>
            </div>
          </div>

          {/* Main Grid */}
          <div className="px-4 py-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-3 gap-5">

            {/* ── LEFT (col-span-2) ── */}
            <div className="lg:col-span-2 space-y-5">

              {/* Prospect Submission */}
              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
                <h3 className="font-semibold text-sm text-gray-800 mb-4 flex items-center gap-2">
                  <span className="w-1 h-4 bg-[#755949] rounded-full inline-block" />
                  Prospect Submission
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-gray-400 mb-1">First Name</p>
                    <p className="text-sm font-medium text-gray-800">{data.prospect.firstName}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-gray-400 mb-1">Last Name</p>
                    <p className="text-sm font-medium text-gray-800">{data.prospect.lastName}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-gray-400 mb-1">Email</p>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-gray-800">{data.prospect.email}</span>
                      <button onClick={() => copyToClipboard(data.prospect.email, "email")}>
                        <Copy size={13} className="text-gray-400 hover:text-[#755949] transition-colors" />
                      </button>
                      {copied === "email" && <span className="text-[10px] text-green-600 font-medium">Copied!</span>}
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-gray-400 mb-1">Phone</p>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-gray-800">{data.prospect.phone}</span>
                      <button onClick={() => copyToClipboard(data.prospect.phone, "phone")}>
                        <Copy size={13} className="text-gray-400 hover:text-[#755949] transition-colors" />
                      </button>
                      {copied === "phone" && <span className="text-[10px] text-green-600 font-medium">Copied!</span>}
                    </div>
                  </div>
                </div>

                {data.prospect.message && (
                  <div className="mt-4">
                    <p className="text-[10px] uppercase tracking-wide text-gray-400 mb-1">Message</p>
                    <p className="text-sm text-gray-600 bg-gray-50 rounded-lg px-3 py-2 leading-relaxed">
                      {data.prospect.message}
                    </p>
                  </div>
                )}
              </div>

              {/* Inquiry Classification */}
              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
                <h3 className="font-semibold text-sm text-gray-800 mb-4 flex items-center gap-2">
                  <span className="w-1 h-4 bg-[#755949] rounded-full inline-block" />
                  Inquiry Classification
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="text-[10px] uppercase tracking-wide text-gray-400 mb-1 block">Category</label>
                    <select
                      value={category}
                      onChange={(e) => {
                        const selectedCategory = e.target.value;
                        setCategory(selectedCategory);
                        setSubCategory("");

                        // 🔥 Auto set business vertical
                        setBusinessVertical(categoryToVerticalMap[selectedCategory] || "");
                      }}
                      className="w-full border border-gray-200 px-3 py-2 rounded-lg text-xs text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#755949]/40"
                    >
                      <option value="">Select Category</option>
                      {Object.keys(categoryMap).map((cat) => <option key={cat}>{cat}</option>)}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] uppercase tracking-wide text-gray-400 mb-1 block">Sub Category</label>
                    <select
                      value={subCategory}
                      onChange={(e) => setSubCategory(e.target.value)}
                      disabled={!category}
                      className="w-full border border-gray-200 px-3 py-2 rounded-lg text-xs text-gray-700 disabled:opacity-50 focus:outline-none focus:ring-1 focus:ring-[#755949]/40"
                    >
                      <option value="">Select Sub Category</option>
                      {category && categoryMap[category].map((sub) => <option key={sub}>{sub}</option>)}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] uppercase tracking-wide text-gray-400 mb-1 block">
                      Business Vertical
                    </label>
                    <select
                      value={businessVertical}
                      onChange={(e) => setBusinessVertical(e.target.value)}
                      className="w-full border border-gray-200 px-3 py-2 rounded-lg text-xs text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#755949]/40"
                    >
                      <option value="">Select Business Vertical</option>
                      <option value="CEA">CEA</option>
                      <option value="CEC">CEC</option>
                      <option value="CES">CES</option>
                      <option value="CEPP">CEPP</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Internal Working */}
              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
                <h3 className="font-semibold text-sm text-gray-800 mb-4 flex items-center gap-2">
                  <span className="w-1 h-4 bg-[#755949] rounded-full inline-block" />
                  Internal Working
                </h3>

                <select
                  value={callOutcome}
                  onChange={(e) => setCallOutcome(e.target.value)}
                  className="w-full border border-gray-200 px-3 py-2 rounded-lg text-xs text-gray-700 mb-3 focus:outline-none focus:ring-1 focus:ring-[#755949]/40"
                >
                  <option value="">Call Outcome</option>
                  <option>Interested</option>
                  <option>Not Interested</option>
                  <option>Call Back Later</option>
                  <option>No Response</option>
                </select>

                <textarea
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Executive Remarks…"
                  rows={3}
                  className="w-full border border-gray-200 px-3 py-2 rounded-lg text-xs text-gray-700 mb-3 resize-none focus:outline-none focus:ring-1 focus:ring-[#755949]/40"
                />

                <button
                  onClick={saveInternalUpdate}
                  className="bg-[#755949] hover:bg-[#5F473B] text-white px-5 py-2 rounded-lg text-xs font-semibold transition-colors"
                >
                  Save Changes
                </button>
                {savedMessage && (
                  <span className="ml-3 text-xs font-medium text-green-700">{savedMessage}</span>
                )}
              </div>
            </div>

            {/* ── RIGHT ── */}
            <div className="space-y-5">

              {/* Activity History */}
              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
                <h3 className="font-semibold text-sm text-gray-800 mb-4 flex items-center gap-2">
                  <span className="w-1 h-4 bg-[#755949] rounded-full inline-block" />
                  Activity History
                </h3>

                <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                  {activity.map((a, i) => (
                    <div key={i} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <div className="w-2 h-2 rounded-full bg-[#755949] shrink-0 mt-1" />
                        {i < activity.length - 1 && (
                          <div className="w-px flex-1 bg-gray-200 mt-1" />
                        )}
                      </div>
                      <div className="pb-3 flex-1">
                        <p className="text-xs font-semibold text-gray-800">{a.title}</p>
                        <p className="text-[10px] text-gray-400 mt-0.5">{a.sub}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          </div>
      </div>

      {/* Convert to Lead Modal */}
      {showConvertModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-sm mx-4">
            <h3 className="text-sm font-semibold text-gray-800 mb-1">Convert to Lead</h3>
            <p className="text-xs text-gray-500 mb-4">Provide organization details to create the lead.</p>

            <label className="text-[10px] uppercase tracking-wide text-gray-400 mb-1 block">Organization Name *</label>
            <input
              type="text"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="e.g. Acme Corp"
              className="w-full border border-gray-200 px-3 py-2 rounded-lg text-xs text-gray-700 mb-3 focus:outline-none focus:ring-1 focus:ring-[#755949]/40"
            />

            <label className="text-[10px] uppercase tracking-wide text-gray-400 mb-1 block">Industry *</label>
            <select
              value={orgIndustry}
              onChange={(e) => setOrgIndustry(e.target.value)}
              className="w-full border border-gray-200 px-3 py-2 rounded-lg text-xs text-gray-700 mb-5 focus:outline-none focus:ring-1 focus:ring-[#755949]/40"
            >
              <option value="">Select Industry</option>
              <option>Education</option>
              <option>Technology</option>
              <option>Healthcare</option>
              <option>Finance</option>
              <option>Manufacturing</option>
              <option>Retail</option>
              <option>Services</option>
              <option>Consulting</option>
              <option>Other</option>
            </select>

            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setShowConvertModal(false)}
                disabled={converting}
                className="px-4 py-2 rounded-lg text-xs font-medium border border-gray-200 text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleConvertConfirm}
                disabled={converting}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-60"
              >
                {converting ? 'Converting…' : 'Confirm & Convert'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 bg-gray-800 text-white text-sm px-4 py-2 rounded-lg shadow-lg z-50">
          {toast}
        </div>
      )}
    </div>
  );
}
