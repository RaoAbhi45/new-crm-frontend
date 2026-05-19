import { useState, useMemo, useEffect } from "react";
import { Download, UserPlus, ChevronLeft, ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  getDashboardAllLeads,
  getDashboardUnassignedLeads,
  getDashboardLeadsByStatus,
  assignBDEToLead,
} from '../../bde/services/leadApi';
import { getBdeUsers, normalizeUser } from '../../services/userApi';

const STAGES = [
  "Lead Created", "Pending Approval", "Lead Qualified",
  "At Risk", "Commit", "Won", "Lost", "Dropped",
];

const TABS = ["All Leads", "Unassigned", ...STAGES,];

const STAGE_BADGE = {
  "Lead Created":     "bg-blue-100 text-blue-700",
  "Pending Approval": "bg-yellow-100 text-yellow-700",
  "Lead Qualified":   "bg-green-100 text-green-700",
  "At Risk":          "bg-orange-100 text-orange-700",
  "Lead Assigned":    "bg-teal-100 text-teal-700",
  Commit:             "bg-indigo-100 text-indigo-700",
  Won:                "bg-emerald-100 text-emerald-700",
  Lost:               "bg-red-100 text-red-700",
  Dropped:            "bg-gray-200 text-gray-600",
};

const STATUS_BADGE = {
  New:          "bg-yellow-100 text-yellow-700",
  Open:         "bg-blue-100 text-blue-700",
  Closed:       "bg-gray-200 text-gray-600",
  "In-Transit": "bg-orange-100 text-orange-700",
};

const LEAD_STATUS_DISPLAY = {
  LEAD_CREATED:     "Lead Created",
  LEAD_ASSIGNED:    "Lead Assigned",
  PENDING_APPROVAL: "Pending Approval",
  LEAD_QUALIFIED:   "Lead Qualified",
  AT_RISK:          "At Risk",
  COMMIT:           "Commit",
  WON:              "Won",
  LOST:             "Lost",
  DROPPED:          "Dropped",
  CONVERTED_TO_OPPORTUNITY: "Converted To Opportunity",
};

const DISPLAY_TO_LEAD_STATUS = Object.fromEntries(
  Object.entries(LEAD_STATUS_DISPLAY).map(([apiStatus, display]) => [display, apiStatus])
);

const STAGE_TO_STATUS = {
  "Lead Created":     "New",
  "Pending Approval": "New",
  "Lead Assigned":    "Open",
  "Lead Qualified":   "Open",
  "At Risk":          "Open",
  "Commit":           "Open",
  "Won":              "Closed",
  "Lost":             "Closed",
  "Dropped":          "Closed",
};

function formatApiDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

function normalizeLeadFromApi(apiLead) {
  const stage = LEAD_STATUS_DISPLAY[apiLead.leadStatus] || apiLead.leadStatus || "";
  const nameParts = (apiLead.customerName || "").trim().split(/\s+/);
  const first = nameParts[0] || "";
  const last  = nameParts.slice(1).join(" ") || "";
  return {
    ...apiLead,
    leadNo:   apiLead.leadNo || `#${apiLead.id}`,
    first,
    last,
    email:    apiLead.email || "",
    phone:    apiLead.phone || "",
    stage,
    status:   STAGE_TO_STATUS[stage] || "New",
    area:     apiLead.areaOfInterest || "",
    category: apiLead.areaOfInterest || "",
    sub:      apiLead.subCategory    || "",
    ownedBy:  apiLead.assignedToName || "UNASSIGNED",
    date:     formatApiDate(apiLead.createdAt),
  };
}

const PAGE_SIZE = 10;

function parseDate(str) {
  if (!str) return null;
  const months = { Jan:0,Feb:1,Mar:2,Apr:3,May:4,Jun:5,Jul:6,Aug:7,Sep:8,Oct:9,Nov:10,Dec:11 };
  const [d, m, y] = str.split(" ");
  return new Date(Number(y), months[m], Number(d));
}

export default function AllLeads() {
  const navigate = useNavigate();
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState("All Leads");
  const [selected, setSelected] = useState([]);
  const [assignUser, setAssignUser] = useState("");
  const [bdeTeam, setBdeTeam] = useState([]); // [{ id, name, avatar }]

  useEffect(() => {
    getBdeUsers().then(list => setBdeTeam(list.map(normalizeUser))).catch(() => {});
  }, []);
  const [pendingFilters, setPendingFilters] = useState({ stage: "", status: "", category: "", sub: "", ownedBy: "", dateFrom: "", dateTo: "" });
  const [appliedFilters, setAppliedFilters] = useState({ stage: "", status: "", category: "", sub: "", ownedBy: "", dateFrom: "", dateTo: "" });
  const [page, setPage] = useState(1);

  // Fetch leads from API based on selected tab
  useEffect(() => {
    const fetchLeads = async () => {
      try {
        setLoading(true);
        setError(null);
        let response;
        
        if (tab === "Unassigned") {
          response = await getDashboardUnassignedLeads();
        } else if (STAGES.includes(tab)) {
          response = await getDashboardLeadsByStatus(DISPLAY_TO_LEAD_STATUS[tab] || tab);
        } else {
          response = await getDashboardAllLeads();
        }
        
        if (response.status === 'SUCCESS' && response.data) {
          setLeads(response.data.map(normalizeLeadFromApi));
        } else {
          setError(response.message || 'Failed to fetch leads');
        }
      } catch (err) {
        console.error('Error fetching leads:', err);
        setError(err.message || 'Failed to load leads. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    fetchLeads();
  }, [tab]);

  const handleRowClick = (lead) => {
    navigate(`/manager/lead/${lead.id}`, { state: { leadData: lead } });
  };

  const uniqueStages   = [...new Set(leads.map(l => l.stage))];
  const uniqueStatus   = [...new Set(leads.map(l => l.status))];
  const uniqueCategory = [...new Set(leads.map(l => l.category))];
  const uniqueSub      = [...new Set(leads.map(l => l.sub))];
  const uniqueOwnedBy  = [...new Set(leads.map(l => l.ownedBy))];

  const counts = useMemo(() => {
    const c = {};
    TABS.forEach(t => c[t] = 0);
    leads.forEach(l => {
      c["All Leads"]++;
      if (l.ownedBy === "UNASSIGNED") c["Unassigned"]++;
      if (c[l.stage] !== undefined) c[l.stage]++;
      if (l.overdue) c["Overdue Follow-ups"]++;
    });
    return c;
  }, [leads]);

  const filtered = useMemo(() => {
    let data = [...leads];
    if (tab === "Unassigned") data = data.filter(l => l.ownedBy === "UNASSIGNED");
    else if (tab === "Overdue Follow-ups") data = data.filter(l => l.overdue);
    else if (STAGES.includes(tab)) data = data.filter(l => l.stage === tab);
    if (appliedFilters.stage)    data = data.filter(l => l.stage === appliedFilters.stage);
    if (appliedFilters.status)   data = data.filter(l => l.status === appliedFilters.status);
    if (appliedFilters.category) data = data.filter(l => l.category === appliedFilters.category);
    if (appliedFilters.sub)      data = data.filter(l => l.sub === appliedFilters.sub);
    if (appliedFilters.ownedBy)  data = data.filter(l => l.ownedBy === appliedFilters.ownedBy);
    if (appliedFilters.dateFrom) {
      const from = new Date(appliedFilters.dateFrom);
      data = data.filter(l => { const d = parseDate(l.date); return d && d >= from; });
    }
    if (appliedFilters.dateTo) {
      const to = new Date(appliedFilters.dateTo);
      data = data.filter(l => { const d = parseDate(l.date); return d && d <= to; });
    }
    return data;
  }, [leads, tab, appliedFilters]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated  = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const applyFilters = () => { setAppliedFilters({ ...pendingFilters }); setPage(1); };
  const clearFilters = () => {
    const blank = { stage:"", status:"", category:"", sub:"", ownedBy:"", dateFrom:"", dateTo:"" };
    setPendingFilters(blank); setAppliedFilters(blank); setPage(1);
  };

  const getBusinessVertical = (category, area) => {
    if (area === "Partnership Program") return "CEPP";
    switch (category) {
      case "Training": return "CEA";
      case "Services": return "CES";
      case "Consulting": return "CEC";
      default: return "-";
    }
  };

  const exportCSV = () => {
    const cols = ["id","first","last","email","phone","stage","status","businessVertical","category","sub","ownedBy","date"];
    const header = cols.join(",");
    const rows = filtered.map(l => cols.map(c => {
      if (c === "businessVertical") {
        return getBusinessVertical(l.category, l.area);
      }
      return l[c] || "";
    }).join(",")).join("\n");
    const blob = new Blob([header + "\n" + rows], { type: "text/csv" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url; a.download = "leads.csv"; a.click();
  };

  const toggleSelect = id => setSelected(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  const toggleAll    = () => selected.length === paginated.length ? setSelected([]) : setSelected(paginated.map(l => l.id));

  const assignSelected = async () => {
    if (!assignUser || selected.length === 0) return;
    const bde = bdeTeam.find(u => u.name === assignUser);
    const bdeId = bde?.id;
    if (!bdeId) return;
    try {
      await Promise.all(selected.map(id => assignBDEToLead(id, bdeId, 2)));
      setLeads(prev => prev.map(l => selected.includes(l.id) ? { ...l, ownedBy: assignUser, stage: "Lead Assigned" } : l));
      setSelected([]);
      setAssignUser("");
    } catch (err) {
      setError(err.message || "Failed to assign selected leads.");
    }
  };

  const closeSelected = () => {
    setSelected([]);
  };

  const handleTabChange = (t) => { setTab(t); setPage(1); setSelected([]); };

  const getPageNumbers = () => {
    const pages = [];
    if (totalPages <= 7) { for (let i = 1; i <= totalPages; i++) pages.push(i); }
    else {
      pages.push(1);
      if (page > 3) pages.push("...");
      for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i);
      if (page < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  };

  return (
    <div className="bg-[#F4F1EE] min-h-screen text-sm font-sans">

      {/* Page Header */}
      <div className="px-6 pt-6 pb-2">
        <div className="flex items-center gap-2 text-xs text-[#9A8880] mb-3">
          <span>CRM</span>
          <span className="text-[#C4B8B0]">/</span>
          <span className="text-[#4E3F39] font-semibold">All Leads</span>
        </div>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[#2A1F1B] tracking-tight">All Leads</h1>
            <p className="text-xs text-[#8A7B73] mt-0.5">{filtered.length} leads found</p>
          </div>
          <button
            onClick={exportCSV}
            className="flex items-center gap-2 px-4 py-2 bg-[#5F473B] text-white rounded-xl text-xs font-semibold hover:bg-[#4A3530] transition-colors shadow-sm"
          >
            <Download size={13} /> Export CSV
          </button>
        </div>
      </div>

      {/* TABS */}
      <div className="px-6 mt-2">
        <div className="flex gap-0 border-b border-[#DDD5CF] overflow-x-auto">
          {TABS.map(t => (
            <button
              key={t}
              onClick={() => handleTabChange(t)}
              className={`pb-2.5 pt-1 px-3 whitespace-nowrap text-xs border-b-2 transition-colors font-medium ${tab === t ? "border-[#755949] text-[#755949]" : "border-transparent text-[#7B6E67] hover:text-[#4E4039]"}`}
            >
              {t}
              <span className={`ml-1 text-[10px] px-1.5 py-0.5 rounded-full ${tab === t ? "bg-[#F1E9E4] text-[#755949]" : "bg-[#EDE5DF] text-[#7B6E67]"}`}>
                {counts[t] ?? 0}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* FILTER BAR */}
      <div className="px-6 mt-4">
        <div className="bg-white rounded-2xl shadow-sm border border-[#E8E2DD] p-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: "Stage",        key: "stage",    options: uniqueStages   },
              { label: "Status",       key: "status",   options: uniqueStatus   },
              { label: "Category",     key: "category", options: uniqueCategory },
              { label: "Sub-Category", key: "sub",      options: uniqueSub      },
              { label: "Owned By",     key: "ownedBy",  options: uniqueOwnedBy  },
            ].map(({ label, key, options }) => (
              <div key={key} className="flex flex-col gap-1">
                <label className="text-[10px] text-[#8A7B73] font-semibold uppercase tracking-wider">{label}</label>
                <select
                  value={pendingFilters[key]}
                  onChange={e => setPendingFilters({ ...pendingFilters, [key]: e.target.value })}
                  className="border border-[#D9CFC8] rounded-xl px-3 py-2 text-xs text-[#2F2723] bg-white focus:outline-none focus:ring-2 focus:ring-[#755949]/20 focus:border-[#755949] transition-all"
                >
                  <option value="">All</option>
                  {options.map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
            ))}
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-[#8A7B73] font-semibold uppercase tracking-wider">From Date</label>
              <input type="date" value={pendingFilters.dateFrom}
                onChange={e => setPendingFilters({ ...pendingFilters, dateFrom: e.target.value })}
                className="border border-[#D9CFC8] rounded-xl px-3 py-2 text-xs text-[#2F2723] w-full focus:outline-none focus:ring-2 focus:ring-[#755949]/20 focus:border-[#755949]"
              />
            </div>
          </div>
          <div className="mt-3 flex items-end gap-3 flex-wrap">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-[#8A7B73] font-semibold uppercase tracking-wider">To Date</label>
              <input type="date" value={pendingFilters.dateTo}
                onChange={e => setPendingFilters({ ...pendingFilters, dateTo: e.target.value })}
                className="border border-[#D9CFC8] rounded-xl px-3 py-2 text-xs text-[#2F2723] focus:outline-none focus:ring-2 focus:ring-[#755949]/20 focus:border-[#755949]"
              />
            </div>
            <div className="flex gap-2">
              <button onClick={applyFilters} className="px-4 py-2 bg-[#755949] text-white rounded-xl text-xs font-semibold hover:bg-[#5F473B] transition-colors">Apply</button>
              <button onClick={clearFilters} className="px-4 py-2 border border-[#D9CFC8] rounded-xl text-xs text-[#5A4C45] hover:bg-[#F5F1EE] transition-colors">Clear</button>
            </div>
          </div>
        </div>
      </div>

      {/* BULK ACTIONS BAR - Fixed with proper click handling */}
      {selected.length > 0 && (
        <div className="fixed bottom-4 left-0 right-0 flex justify-center z-50">
          <div className="bg-[#3D2B22] text-white rounded-2xl px-5 py-3 flex flex-wrap items-center justify-center gap-4 shadow-2xl border border-[#755949]/40">
            <span className="font-medium text-amber-100">
              {selected.length} lead(s) selected
            </span>
            <select 
              value={assignUser} 
              onChange={e => setAssignUser(e.target.value)}
              onClick={e => e.stopPropagation()}
              className="border border-amber-300 rounded-lg px-3 py-1.5 text-xs bg-white text-[#2F2723] focus:outline-none font-medium"
            >
              <option value="">Assign to...</option>
              {bdeTeam.map(u => <option key={u.id} value={u.name}>{u.name}</option>)}
            </select>
            <button 
              onClick={e => { e.stopPropagation(); assignSelected(); }}
              className="px-3.5 py-1.5 bg-[#755949] hover:bg-[#8A6C5A] text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <UserPlus size={12} /> Assign
            </button>
            <button 
              onClick={e => { e.stopPropagation(); closeSelected(); }}
              className="px-3.5 py-1.5 bg-red-900/60 hover:bg-red-900/80 text-white rounded-lg text-xs font-medium border border-red-700/40 transition-colors"
            >
              ✕ Close
            </button>
          </div>
        </div>
      )}

      {/* TABLE */}
      <div className="px-6 mt-3 pb-20">
        {/* Error State */}
        {error && (
          <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4">
            <p className="text-sm text-red-800">
              <strong>Error:</strong> {error}
            </p>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="mb-5 rounded-lg border border-blue-200 bg-blue-50 p-4">
            <p className="text-sm text-blue-800">Loading leads...</p>
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-sm border border-[#E8E2DD] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-[1200px] w-full text-xs whitespace-nowrap">
              <thead>
                <tr className="bg-[#FAF7F5] border-b border-[#EEE7E2]">
                  <th className="p-3 w-8">
                    <input 
                      type="checkbox" 
                      checked={paginated.length > 0 && selected.length === paginated.length} 
                      onChange={e => { e.stopPropagation(); toggleAll(); }}
                      className="rounded accent-[#755949] cursor-pointer"
                    />
                  </th>
                  {["Req No","First Name","Last Name","Email","Phone No","Stage","Status","Business Vertical","Category","Sub-Category","Owned By","Created Date"].map(h => (
                    <th key={h} className="p-3 text-left text-[#8A7B73] font-semibold text-[10px] uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paginated.length === 0 ? (
                  <tr><td colSpan={13} className="p-10 text-center text-[#A89A92] text-xs">No leads found matching current filters.</td></tr>
                ) : (
                  paginated.map((l) => (
                    <tr
                      key={l.id}
                      className={`border-t border-[#F0E9E4] transition-colors ${selected.includes(l.id) ? "bg-[#FDF6F2]" : "hover:bg-[#FBF7F5]"}`}
                    >
                      <td className="p-3">
                        <input 
                          type="checkbox" 
                          checked={selected.includes(l.id)}
                          onChange={e => { e.stopPropagation(); toggleSelect(l.id); }}
                          className="rounded accent-[#755949] cursor-pointer"
                        />
                      </td>
                      <td className="p-3 font-semibold">
                        <button
                          onClick={e => { e.stopPropagation(); handleRowClick(l); }}
                          className="text-[#755949] hover:underline cursor-pointer bg-transparent border-none p-0"
                        >
                          {l.leadNo || l.id}
                        </button>
                      </td>
                      <td className="p-3 text-[#2F2723] font-medium">{l.first}</td>
                      <td className="p-3 text-[#2F2723]">{l.last}</td>
                      <td className="p-3">
                        <a href={`mailto:${l.email}`} onClick={e => e.stopPropagation()} className="text-[#755949] hover:underline">{l.email}</a>
                      </td>
                      <td className="p-3 text-[#5A4C45]">
                        <a href={`tel:${l.phone}`} onClick={e => e.stopPropagation()} className="text-[#755949] hover:underline">{l.phone}</a>
                      </td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${STAGE_BADGE[l.stage] || "bg-gray-100 text-gray-600"}`}>{l.stage}</span>
                      </td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${STATUS_BADGE[l.status] || "bg-gray-100 text-gray-600"}`}>{l.status}</span>
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#EEE7E2] text-[#4E4039]">
                          {getBusinessVertical(l.category, l.area)}
                        </span>
                      </td>
                      <td className="p-3 text-[#5A4C45]">{l.category}</td>
                      <td className="p-3 text-[#5A4C45] max-w-[120px] truncate">{l.sub}</td>
                      <td className="p-3">
                        {l.ownedBy === "UNASSIGNED"
                          ? <span className="text-rose-600 font-semibold text-[10px]">UNASSIGNED</span>
                          : <span className="text-[#5A4C45]">{l.ownedBy}</span>}
                      </td>
                      <td className="p-3 text-[#8A7B73]">{l.date}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* PAGINATION */}
          <div className="flex items-center justify-between px-4 py-3 border-t border-[#EEE7E2] bg-[#FAF7F5]">
            <span className="text-xs text-[#8A7B73]">
              Showing {filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length} leads
            </span>
            <div className="flex items-center gap-1">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                className="px-2 py-1.5 border border-[#D9CFC8] rounded-lg text-xs text-[#5A4C45] hover:bg-[#F5F1EE] disabled:opacity-40 flex items-center gap-0.5 transition-colors"
              >
                <ChevronLeft size={13} /> Previous
              </button>
              {getPageNumbers().map((p, i) =>
                p === "..." ? (
                  <span key={i} className="px-2 py-1 text-xs text-[#A89A92]">…</span>
                ) : (
                  <button key={p} onClick={() => setPage(p)}
                    className={`px-3 py-1.5 border rounded-lg text-xs transition-colors ${page === p ? "bg-[#755949] border-[#755949] text-white font-semibold" : "border-[#D9CFC8] text-[#5A4C45] hover:bg-[#F5F1EE]"}`}
                  >
                    {p}
                  </button>
                )
              )}
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages || totalPages === 0}
                className="px-2 py-1.5 border border-[#D9CFC8] rounded-lg text-xs text-[#5A4C45] hover:bg-[#F5F1EE] disabled:opacity-40 flex items-center gap-0.5 transition-colors"
              >
                Next <ChevronRight size={13} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
