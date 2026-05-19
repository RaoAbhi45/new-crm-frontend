import React, { useState, useMemo, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { assignInquiry as assignInquiryToTeamMember, closeInquiry, getDashboardInquiries, getInquiryById } from "../../bde/services/inquiryApi";
import { formatDate, initialsForName, normalizeStatus, splitCustomerName, toArray, uniqueByContact } from "../../bde/services/apiNormalize";

const sourceStyles = {
  Website: "bg-blue-50 text-blue-700",
  WhatsApp: "bg-green-50 text-green-700",
  LinkedIn: "bg-sky-50 text-sky-700",
  Referral: "bg-purple-50 text-purple-700",
  "Offline Event": "bg-orange-50 text-orange-700",
  "Manual Entry": "bg-gray-100 text-gray-600",
};

const statusStyles = {
  New: "bg-yellow-50 text-yellow-700",
  Open: "bg-blue-50 text-blue-700",
  "In Progress": "bg-amber-50 text-amber-700",
  Closed: "bg-green-50 text-green-700",
};

const avatarStyles = [
  { avatarBg: "bg-blue-100", avatarColor: "text-blue-700" },
  { avatarBg: "bg-pink-100", avatarColor: "text-pink-800" },
  { avatarBg: "bg-sky-100", avatarColor: "text-sky-700" },
  { avatarBg: "bg-green-100", avatarColor: "text-green-700" },
  { avatarBg: "bg-yellow-100", avatarColor: "text-yellow-700" },
  { avatarBg: "bg-purple-100", avatarColor: "text-purple-700" },
];

const pickAvatarStyle = (value) => {
  const text = String(value || "");
  const index = text.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0) % avatarStyles.length;
  return avatarStyles[index];
};

const normalizeOwner = (owner) => {
  if (!owner) return null;
  const name = owner.name || owner.fullName || owner.customerName || owner.email || "";
  if (!name) return null;
  return {
    ...pickAvatarStyle(name),
    name,
    initials: owner.initials || initialsForName(name),
    role: owner.role || owner.designation || "",
    email: owner.email || "",
    phone: owner.phone || "",
  };
};

const getCurrentUser = () => {
  try {
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    const name = user.name || user.fullName || user.customerName || user.email || "Current User";
    return {
      id: user.id,
      name,
      initials: initialsForName(name),
      ...pickAvatarStyle(name),
      role: user.role || "",
      email: user.email || "",
      phone: user.phone || "",
    };
  } catch {
    return {
      id: undefined,
      name: "Current User",
      initials: "CU",
      ...pickAvatarStyle("Current User"),
      role: "",
      email: "",
      phone: "",
    };
  }
};

const normalizeInquiry = (inquiry) => {
  const { fullName } = splitCustomerName(inquiry);
  const id = inquiry.id || inquiry._id || inquiry.inquiryId || inquiry.inquiryNo || "";
  const displayName = fullName || inquiry.name || inquiry.email || "Unknown Customer";
  const createdValue = inquiry.createdAt || inquiry.createdDate || inquiry.created;
  const lastActivityValue = inquiry.updatedAt || inquiry.lastActivityAt || inquiry.createdAt;

  return {
    ...pickAvatarStyle(displayName || id),
    id,
    reqNo: inquiry.inquiryNo || inquiry.reqNo || id,
    initials: initialsForName(displayName),
    name: displayName,
    phone: inquiry.phone || inquiry.mobile || inquiry.phoneNumber || "",
    email: inquiry.email || "",
    source: inquiry.source || "",
    area: inquiry.areaOfInterest || inquiry.area || inquiry.category || "",
    status: normalizeStatus(inquiry.status, "Open"),
    ownedBy: normalizeOwner(inquiry.ownedBy || inquiry.assignedTo || inquiry.owner),
    created: formatDate(createdValue, ""),
    createdRaw: createdValue || "",
    lastActivity: formatDate(lastActivityValue, ""),
  };
};

function StatusPill({ label, count, dotColor, pillBg, pillBorder, pillText, active, onClick }) {
  return (
    <div
      onClick={onClick}
      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer select-none transition-all ${pillBg} ${pillBorder} ${pillText} ${active ? "ring-2 ring-offset-1 ring-current shadow-sm" : "opacity-80 hover:opacity-100"}`}
    >
      <span className={`w-2 h-2 rounded-full ${dotColor} shrink-0`} />
      {label} ({count})
    </div>
  );
}

export default function InquiryQueue() {
  const navigate = useNavigate();
  const [inquiries, setInquiries] = useState([]);
  const [selected, setSelected] = useState([]);
  const [showAssignDropdown, setShowAssignDropdown] = useState(false);
  const [sortConfig, setSortConfig] = useState({ key: null, asc: true });
  const [showFilters, setShowFilters] = useState(true);
  const [activeStatusFilter, setActiveStatusFilter] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({
    search: "",
    status: "All Status",
    source: "All Sources",
    area: "All Areas",
    ownedBy: "All Executives",
    dateFrom: "",
    dateTo: "",
  });
  const [appliedFilters, setAppliedFilters] = useState({ ...filters });
  const assignDropdownRef = useRef(null);
  const currentUser = useMemo(() => getCurrentUser(), []);

  const loadInquiries = async () => {
    try {
      setLoading(true);
      setError("");
      const response = await getDashboardInquiries(1, 100);
      const inquiriesList = toArray(response?.data || response, ["inquiries"]);
      const enrichedInquiries = await Promise.all(
        inquiriesList.map(async (inquiry) => {
          if (inquiry.phone || inquiry.email || inquiry.source || inquiry.areaOfInterest) return inquiry;
          try {
            const detailResponse = await getInquiryById(inquiry.id || inquiry._id || inquiry.inquiryId);
            return detailResponse?.data ? { ...inquiry, ...detailResponse.data } : inquiry;
          } catch {
            return inquiry;
          }
        })
      );

      setInquiries(uniqueByContact(enrichedInquiries).map(normalizeInquiry));
      setSelected([]);
    } catch (err) {
      console.error("Failed to fetch inquiries:", err);
      setError(err.message || "Failed to load inquiries");
      setInquiries([]);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    const handler = (e) => {
      if (assignDropdownRef.current && !assignDropdownRef.current.contains(e.target)) {
        setShowAssignDropdown(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    loadInquiries();
  }, []);

  // Proper date comparison function
  const parseDate = (dateString) => {
    if (!dateString) return null;
    if (dateString instanceof Date) return dateString;
    if (String(dateString).includes("T")) {
      const date = new Date(dateString);
      return Number.isNaN(date.getTime()) ? null : date;
    }
    const [year, month, day] = dateString.split("-").map(Number);
    if (!year || !month || !day) {
      const date = new Date(dateString);
      return Number.isNaN(date.getTime()) ? null : date;
    }
    return new Date(year, month - 1, day);
  };

  const filtered = useMemo(() => {
    let list = inquiries.filter((item) => {
      // Status filter logic
      if (activeStatusFilter) {
        if (activeStatusFilter === "Unassigned") {
          if (item.ownedBy) return false;
        } else {
          if (item.status !== activeStatusFilter) return false;
        }
      }

      // Search filter
      const q = appliedFilters.search.toLowerCase();
      if (q && !item.name.toLowerCase().includes(q) &&
          !item.email.toLowerCase().includes(q) &&
          !String(item.id).toLowerCase().includes(q) &&
          !String(item.phone).includes(q)) return false;

      // Static filters
      if (appliedFilters.status !== "All Status" && item.status !== appliedFilters.status) return false;
      if (appliedFilters.source !== "All Sources" && item.source !== appliedFilters.source) return false;
      if (appliedFilters.area !== "All Areas" && item.area !== appliedFilters.area) return false;
      if (appliedFilters.ownedBy !== "All Executives" && item.ownedBy?.name !== appliedFilters.ownedBy) return false;

      // Date range filter
      if (appliedFilters.dateFrom || appliedFilters.dateTo) {
        const itemDate = parseDate(item.createdRaw || item.created);
        
        if (appliedFilters.dateFrom) {
          const fromDate = parseDate(appliedFilters.dateFrom);
          if (itemDate && fromDate && itemDate < fromDate) return false;
        }
        
        if (appliedFilters.dateTo) {
          const toDate = parseDate(appliedFilters.dateTo);
          if (itemDate && toDate && itemDate > toDate) return false;
        }
      }

      return true;
    });

    // Sorting logic
    if (sortConfig.key) {
      list = [...list].sort((a, b) => {
        const va = a[sortConfig.key] ?? "";
        const vb = b[sortConfig.key] ?? "";
        return sortConfig.asc
          ? String(va).localeCompare(String(vb))
          : String(vb).localeCompare(String(va));
      });
    }
    return list;
  }, [inquiries, appliedFilters, sortConfig, activeStatusFilter]);

  const allChecked = selected.length === filtered.length && filtered.length > 0;

  const toggleRow = (id) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));

  const toggleAll = () =>
    setSelected(allChecked ? [] : filtered.map((i) => i.id));

  const setFilter = (key, val) => setFilters((f) => ({ ...f, [key]: val }));

  const applyFilters = () => {
    setAppliedFilters({ ...filters });
    setActiveStatusFilter(null);
  };

  const clearFilters = () => {
    const reset = {
      search: "",
      status: "All Status",
      source: "All Sources",
      area: "All Areas",
      ownedBy: "All Executives",
      dateFrom: "",
      dateTo: "",
    };
    setFilters(reset);
    setAppliedFilters(reset);
    setActiveStatusFilter(null);
  };

  const handleSort = (key) => {
    setSortConfig((prev) =>
      prev.key === key ? { key, asc: !prev.asc } : { key, asc: true }
    );
  };

  const assignSelected = async () => {
    try {
      await Promise.all(selected.map((id) => assignInquiryToTeamMember(id, currentUser.id)));
      setInquiries((prev) =>
        prev.map((inq) =>
          selected.includes(inq.id)
            ? { ...inq, ownedBy: currentUser, status: inq.status === "New" ? "Open" : inq.status }
            : inq
        )
      );
      setSelected([]);
      setShowAssignDropdown(false);
    } catch (err) {
      setError(err.message || "Failed to assign selected inquiries");
    }
  };

  const closeSelected = async () => {
    try {
      await Promise.all(selected.map((id) => closeInquiry(id)));
      setInquiries((prev) =>
        prev.map((inq) =>
          selected.includes(inq.id)
            ? { ...inq, status: "Closed" }
            : inq
        )
      );
      setSelected([]);
    } catch (err) {
      setError(err.message || "Failed to close selected inquiries");
    }
  };

  const exportCSV = () => {
    const headers = ["ID", "Name", "Phone", "Email", "Source", "Area of Interest", "Status", "Owned By", "Created", "Last Activity"];
    const rows = filtered.map((d) => [
      d.id, d.name, d.phone, d.email, d.source, d.area, d.status,
      d.ownedBy?.name || "Unassigned", d.created, d.lastActivity,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const a = document.createElement("a");
    a.href = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
    a.download = `inquiries_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleViewInquiry = (item) => {
    navigate(`/manager/inquiries/${item.id}`, { state: { inquiry: item } });
  };

  const SortIcon = ({ col }) => (
    <span
      className="ml-1 cursor-pointer text-gray-400 hover:text-gray-600 select-none inline-block"
      onClick={(e) => { e.stopPropagation(); handleSort(col); }}
    >
      {sortConfig.key === col ? (sortConfig.asc ? "↑" : "↓") : "↕"}
    </span>
  );

  const newCount = inquiries.filter((d) => d.status === "New").length;
  const openCount = inquiries.filter((d) => d.status === "Open").length;
  const closedCount = inquiries.filter((d) => d.status === "Closed").length;
  const unassignedCount = inquiries.filter((d) => !d.ownedBy).length;
  const ownerFilterOptions = useMemo(
    () => [...new Set(inquiries.map((item) => item.ownedBy?.name).filter(Boolean))],
    [inquiries]
  );
  const sourceFilterOptions = useMemo(
    () => [...new Set(inquiries.map((item) => item.source).filter(Boolean))],
    [inquiries]
  );
  const areaFilterOptions = useMemo(
    () => [...new Set(inquiries.map((item) => item.area).filter(Boolean))],
    [inquiries]
  );
  const statusFilterOptions = useMemo(
    () => [...new Set(inquiries.map((item) => item.status).filter(Boolean))],
    [inquiries]
  );

  const hasActiveFilters =
    appliedFilters.search ||
    appliedFilters.status !== "All Status" ||
    appliedFilters.source !== "All Sources" ||
    appliedFilters.area !== "All Areas" ||
    appliedFilters.ownedBy !== "All Executives" ||
    appliedFilters.dateFrom ||
    appliedFilters.dateTo ||
    activeStatusFilter;

  const TABLE_HEADERS = [
    { label: "Req No.", col: "id" },
    { label: "Name", col: "name" },
    { label: "Phone", col: "phone" },
    { label: "Email", col: "email" },
    { label: "Source", col: "source" },
    { label: "Area of Interest", col: "area" },
    { label: "Status", col: "status" },
    { label: "Owned By", col: null },
    { label: "Created", col: "created" },
    { label: "Last Activity", col: "lastActivity" },
    { label: "Action", col: null },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-3 sm:p-4 lg:p-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-[#755949] to-[#8A6C5A] bg-clip-text text-transparent">Inquiry Queue</h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">Manage and assign incoming sales inquiries</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowFilters((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm border rounded-lg transition-all ${showFilters ? "bg-[#755949] text-white border-[#755949] shadow-md" : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"}`}
          >
            ☰ Filters {hasActiveFilters && <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />}
          </button>
          <button
            onClick={exportCSV}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm border border-gray-200 rounded-lg bg-white text-gray-600 hover:bg-gray-50 transition-all shadow-sm"
          >
            ↓ Export CSV
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="mb-4">
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">🔍</span>
          <input
            type="text"
            placeholder="Search by name, email, phone, or ID…"
            className="w-full pl-9 pr-4 py-2.5 text-xs sm:text-sm border border-gray-200 rounded-xl bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#755949]/30 focus:border-[#755949] transition-all"
            value={filters.search}
            onChange={(e) => {
              setFilter("search", e.target.value);
              setAppliedFilters((prev) => ({ ...prev, search: e.target.value }));
            }}
          />
          {filters.search && (
            <button
              onClick={() => { setFilter("search", ""); setAppliedFilters((p) => ({ ...p, search: "" })); }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-sm transition-colors"
            >✕</button>
          )}
        </div>
      </div>

      {/* Status Pills */}
      <div className="flex flex-wrap gap-2 mb-5 overflow-x-auto pb-2">
        <StatusPill
          label="New" count={newCount}
          dotColor="bg-yellow-400" pillBg="bg-yellow-50" pillBorder="border-yellow-200" pillText="text-yellow-800"
          active={activeStatusFilter === "New"}
          onClick={() => setActiveStatusFilter((v) => v === "New" ? null : "New")}
        />
        <StatusPill
          label="Open" count={openCount}
          dotColor="bg-blue-400" pillBg="bg-blue-50" pillBorder="border-blue-200" pillText="text-blue-800"
          active={activeStatusFilter === "Open"}
          onClick={() => setActiveStatusFilter((v) => v === "Open" ? null : "Open")}
        />
        <StatusPill
          label="Closed" count={closedCount}
          dotColor="bg-gray-400" pillBg="bg-gray-100" pillBorder="border-gray-200" pillText="text-gray-600"
          active={activeStatusFilter === "Closed"}
          onClick={() => setActiveStatusFilter((v) => v === "Closed" ? null : "Closed")}
        />
        <StatusPill
          label="Unassigned" count={unassignedCount}
          dotColor="bg-red-400" pillBg="bg-red-50" pillBorder="border-red-200" pillText="text-red-700"
          active={activeStatusFilter === "Unassigned"}
          onClick={() => setActiveStatusFilter((v) => v === "Unassigned" ? null : "Unassigned")}
        />
        {activeStatusFilter && (
          <button
            onClick={() => setActiveStatusFilter(null)}
            className="text-xs text-gray-400 underline hover:text-gray-600 self-center ml-2 whitespace-nowrap"
          >Clear filter</button>
        )}
      </div>

      {/* Filter Card */}
      {showFilters && (
        <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-5 mb-4 shadow-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
            {[
              { label: "Status", key: "status", options: ["All Status", ...statusFilterOptions] },
              { label: "Source", key: "source", options: ["All Sources", ...sourceFilterOptions] },
              { label: "Area of Interest", key: "area", options: ["All Areas", ...areaFilterOptions] },
              { label: "Owned By", key: "ownedBy", options: ["All Executives", ...ownerFilterOptions] },
            ].map(({ label, key, options }) => (
              <div key={key}>
                <label className="block text-xs sm:text-sm font-semibold text-gray-700 mb-1.5">{label}</label>
                <select
                  className="w-full text-xs sm:text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#755949]/30 focus:border-[#755949] transition-all"
                  value={filters[key]}
                  onChange={(e) => setFilter(key, e.target.value)}
                >
                  {options.map((o) => <option key={o}>{o}</option>)}
                </select>
              </div>
            ))}
            <div>
              <label className="block text-xs sm:text-sm font-semibold text-gray-700 mb-1.5">From Date</label>
              <input
                type="date"
                className="w-full text-xs sm:text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#755949]/30 focus:border-[#755949] transition-all"
                value={filters.dateFrom}
                onChange={(e) => setFilter("dateFrom", e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs sm:text-sm font-semibold text-gray-700 mb-1.5">To Date</label>
              <input
                type="date"
                className="w-full text-xs sm:text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#755949]/30 focus:border-[#755949] transition-all"
                value={filters.dateTo}
                onChange={(e) => setFilter("dateTo", e.target.value)}
              />
            </div>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4 pt-4 border-t border-gray-100">
            <button
              onClick={clearFilters}
              className="text-xs sm:text-sm text-gray-500 underline hover:text-gray-700 transition-colors w-full sm:w-auto"
            >
              Clear All Filters
            </button>
            <button
              onClick={applyFilters}
              className="w-full sm:w-auto px-5 py-2 bg-[#755949] hover:bg-[#654840] text-white text-xs sm:text-sm rounded-lg transition-all font-semibold shadow-md hover:shadow-lg"
            >
              Apply Filters
            </button>
          </div>
        </div>
      )}

      {/* Active filter chips */}
      {hasActiveFilters && (
        <div className="flex flex-wrap gap-2 mb-4">
          {appliedFilters.status !== "All Status" && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#755949]/10 text-[#755949] text-xs sm:text-sm rounded-full font-medium border border-[#755949]/20">
              Status: {appliedFilters.status}
              <button onClick={() => { setFilter("status", "All Status"); setAppliedFilters((p) => ({ ...p, status: "All Status" })); }} className="hover:text-red-600 transition-colors">✕</button>
            </span>
          )}
          {appliedFilters.source !== "All Sources" && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#755949]/10 text-[#755949] text-xs sm:text-sm rounded-full font-medium border border-[#755949]/20">
              Source: {appliedFilters.source}
              <button onClick={() => { setFilter("source", "All Sources"); setAppliedFilters((p) => ({ ...p, source: "All Sources" })); }} className="hover:text-red-600 transition-colors">✕</button>
            </span>
          )}
          {appliedFilters.area !== "All Areas" && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#755949]/10 text-[#755949] text-xs sm:text-sm rounded-full font-medium border border-[#755949]/20">
              Area: {appliedFilters.area}
              <button onClick={() => { setFilter("area", "All Areas"); setAppliedFilters((p) => ({ ...p, area: "All Areas" })); }} className="hover:text-red-600 transition-colors">✕</button>
            </span>
          )}
          {appliedFilters.ownedBy !== "All Executives" && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#755949]/10 text-[#755949] text-xs sm:text-sm rounded-full font-medium border border-[#755949]/20">
              Owned By: {appliedFilters.ownedBy}
              <button onClick={() => { setFilter("ownedBy", "All Executives"); setAppliedFilters((p) => ({ ...p, ownedBy: "All Executives" })); }} className="hover:text-red-600 transition-colors">✕</button>
            </span>
          )}
          {(appliedFilters.dateFrom || appliedFilters.dateTo) && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#755949]/10 text-[#755949] text-xs sm:text-sm rounded-full font-medium border border-[#755949]/20">
              {appliedFilters.dateFrom && appliedFilters.dateTo
                ? `${appliedFilters.dateFrom} to ${appliedFilters.dateTo}`
                : appliedFilters.dateFrom ? `From ${appliedFilters.dateFrom}` : `Until ${appliedFilters.dateTo}`}
              <button onClick={() => { setFilter("dateFrom", ""); setFilter("dateTo", ""); setAppliedFilters((p) => ({ ...p, dateFrom: "", dateTo: "" })); }} className="hover:text-red-600 transition-colors">✕</button>
            </span>
          )}
        </div>
      )}

      {/* Table - Responsive */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-gray-700 border-collapse">
            <thead>
              <tr className="bg-gradient-to-r from-gray-50 to-gray-100 border-b border-gray-200">
                <th className="px-3 py-3 text-left w-8">
                  <input
                    type="checkbox"
                    checked={allChecked}
                    ref={(el) => { if (el) el.indeterminate = selected.length > 0 && selected.length < filtered.length; }}
                    onChange={toggleAll}
                    className="w-4 h-4 cursor-pointer accent-[#755949]"
                  />
                </th>
                {TABLE_HEADERS.map(({ label, col }) => (
                  <th
                    key={label}
                    className="px-3 py-3 text-left font-bold text-gray-600 uppercase tracking-wider text-[10px] sm:text-[11px] whitespace-nowrap"
                  >
                    {label}
                    {col && <SortIcon col={col} />}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={TABLE_HEADERS.length + 1} className="px-4 py-12 text-center">
                    <div className="text-gray-500 text-sm">Loading inquiries...</div>
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={TABLE_HEADERS.length + 1} className="px-4 py-12 text-center">
                    <div className="space-y-3">
                      <div className="text-red-600 text-sm font-medium">Failed to load inquiries</div>
                      <div className="text-red-500 text-xs">{error}</div>
                      <button
                        onClick={loadInquiries}
                        className="px-4 py-2 bg-red-600 text-white rounded-lg text-xs font-semibold hover:bg-red-700 transition-colors"
                      >
                        Retry
                      </button>
                    </div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={TABLE_HEADERS.length + 1} className="px-4 py-12 text-center">
                    <div className="text-gray-400 text-sm">No inquiries match the current filters.</div>
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const isSel = selected.includes(item.id);
                  const srcStyle = sourceStyles[item.source] || "bg-gray-100 text-gray-600";
                  const stStyle = statusStyles[item.status] || "bg-gray-100 text-gray-600";

                  return (
                    <tr
                      key={item.id}
                      className={`border-b border-gray-100 last:border-b-0 transition-all ${!item.ownedBy ? "bg-red-50 hover:bg-red-100" : isSel ? "bg-amber-50" : "hover:bg-gray-50"}`}
                    >
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          checked={isSel}
                          onChange={() => toggleRow(item.id)}
                          className="w-4 h-4 cursor-pointer accent-[#755949]"
                        />
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap font-mono text-xs sm:text-sm">
                        <button
                          onClick={() => handleViewInquiry(item)}
                          className="text-[#3e2d8c] font-bold underline underline-offset-2 hover:text-[#755949] transition-all"
                        >
                          {item.id}
                        </button>
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ${item.avatarBg} ${item.avatarColor}`}>
                            {item.initials}
                          </div>
                          <span className="font-medium text-gray-800 hidden sm:inline text-sm">{item.name}</span>
                          <span className="font-medium text-gray-800 sm:hidden text-xs">{item.name.split(" ")[0]}</span>
                        </div>
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap hidden md:table-cell">
                        <a href={`tel:${item.phone}`} onClick={(e) => e.stopPropagation()} className="text-blue-600 hover:underline text-xs sm:text-sm">
                          {item.phone}
                        </a>
                      </td>

                      <td className="px-3 py-3 max-w-[140px] sm:max-w-[160px] truncate hidden lg:table-cell" title={item.email}>
                        <a href={`mailto:${item.email}`} onClick={(e) => e.stopPropagation()} className="text-blue-600 hover:underline text-xs sm:text-sm">
                          {item.email}
                        </a>
                      </td>

                      <td className="px-3 py-3 hidden sm:table-cell">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium whitespace-nowrap ${srcStyle}`}>
                          {item.source}
                        </span>
                      </td>

                      <td className="px-3 py-3 max-w-[120px] sm:max-w-[150px] truncate hidden lg:table-cell text-gray-700" title={item.area}>
                        {item.area}
                      </td>

                      <td className="px-3 py-3">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${stStyle}`}>
                          {item.status}
                        </span>
                      </td>

                      <td className="px-3 py-3 hidden md:table-cell">
                        {item.ownedBy ? (
                          <div className="flex items-center gap-1.5">
                            <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-semibold shrink-0 ${item.ownedBy.avatarBg} ${item.ownedBy.avatarColor}`}>
                              {item.ownedBy.initials}
                            </div>
                            <span className="text-gray-700 whitespace-nowrap text-xs sm:text-sm">{item.ownedBy.name}</span>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-red-600 font-semibold text-xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-red-600 shrink-0" />
                            Unassigned
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-3 text-gray-400 whitespace-nowrap hidden xl:table-cell text-xs sm:text-sm">{item.created}</td>
                      <td className="px-3 py-3 text-gray-400 whitespace-nowrap hidden 2xl:table-cell text-xs sm:text-sm">{item.lastActivity}</td>

                      <td className="px-3 py-3">
                        <button
                          onClick={() => handleViewInquiry(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#755949]/30 rounded-md text-xs bg-white hover:bg-[#755949] hover:text-white transition-all font-medium whitespace-nowrap shadow-sm hover:shadow-md"
                        >
                          View <span className="hidden sm:inline">→</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom Action Bar - Mobile Optimized */}
      {selected.length > 0 && (
        <div className="sticky bottom-0 left-0 right-0 flex items-center justify-center z-50 mt-4 mb-4">
          <div className="bg-gradient-to-r from-[#3D2B22] to-[#2A1F18] text-white rounded-2xl flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3 sm:gap-4 px-4 sm:px-6 py-4 text-sm shadow-2xl shadow-[#755949]/40 border border-[#755949]/50 w-full sm:w-auto">
            <span className="font-semibold text-amber-100 text-center w-full sm:w-auto">
              {selected.length} {selected.length === 1 ? "inquiry" : "inquiries"} selected
            </span>

            {/* Assign Dropdown */}
            <div className="relative w-full sm:w-auto" ref={assignDropdownRef}>
              <button
                onClick={() => setShowAssignDropdown((v) => !v)}
                className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 bg-[#755949] hover:bg-[#8A6C5A] text-white rounded-lg text-xs sm:text-sm font-semibold transition-all shadow-md"
              >
                👤 Assign {showAssignDropdown ? "▴" : "▾"}
              </button>
              {showAssignDropdown && (
                <div className="absolute bottom-full mb-2 left-0 right-0 sm:left-0 sm:right-auto bg-white border border-gray-200 rounded-xl shadow-2xl z-50 w-full sm:w-56 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-gray-100 bg-gray-50">
                    <span className="text-xs font-bold text-gray-600 uppercase tracking-wider">Select Executive</span>
                  </div>
                  <button
                    onClick={assignSelected}
                    className="w-full flex items-center gap-3 px-4 py-3 text-left text-sm text-gray-700 hover:bg-[#755949]/5 transition-all"
                  >
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0 ${currentUser.avatarBg} ${currentUser.avatarColor}`}>
                      {currentUser.initials}
                    </div>
                    <div>
                      <div className="font-semibold text-gray-800">{currentUser.name}</div>
                      <div className="text-xs text-gray-500">{currentUser.role || "Assign selected inquiries"}</div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            {/* Close Button */}
            <button
              onClick={closeSelected}
              className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 bg-red-900/60 hover:bg-red-900/80 text-white rounded-lg text-xs sm:text-sm font-semibold border border-red-700/40 transition-all shadow-md"
            >
              ✕ Close {selected.length > 1 ? `(${selected.length})` : ""}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
