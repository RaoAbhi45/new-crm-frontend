import { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { listOpportunities, opportunityTypeToLabel } from "../../bde/services/opportunityApi";
import { getDashboardAllLeads } from "../../bde/services/leadApi";
import { toArray } from "../../bde/services/apiNormalize";

const PAGE_SIZE = 6;
const VERTICALS = ["All Verticals", "CEA", "CES", "CEC", "CEPP"];
const TYPES = ["All Types", "New", "Add-on"];
const STAGES = ["All Stages", "Won", "Lead Qualified", "Commit", "Lost"];

const toNumber = (v) => { const n = Number(String(v || 0).replace(/[^\d.-]/g, "")); return isNaN(n) ? 0 : n; };


const stageLabel = (s) => ({
  WON: "Won",
  STAGE_1: "Lead Qualified",
  STAGE_2: "Commit",
  STAGE_3: "Commit",
  LOST: "Lost",
  LEAD_QUALIFIED: "Lead Qualified",
  AT_RISK: "At Risk",
  COMMIT: "Commit",
  CONVERTED_TO_OPPORTUNITY: "Lead Qualified",
}[s] || s || "");

const mapOpp = (o) => {
  const owner = o.ownerName || o.assignedToName || o.bdeEmail || o.assignedTo || "";
  const initials = owner.trim() ? owner.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2) : "??";
  return {
    id: o.oppNo || o.id,
    leadId: o.leadId || "-",
    org: o.orgName || o.orgId || "N/A",
    owner,
    init: initials,
    type: opportunityTypeToLabel(o.oppType) || o.oppType || "New",
    vertical: o.businessVert || o.vertical || "-",
    value: toNumber(o.tcv),
    prob: typeof o.winProb === "number" ? o.winProb : (o.stage === "WON" ? 100 : o.stage === "STAGE_2" ? 80 : 70),
    date: o.closureDate || o.updatedAt || o.createdAt || "",
    stage: stageLabel(o.stage),
    email: o.contactEmail || o.email || "",
    phone: o.contactPhone || o.phone || "",
    seats: o.seatCount || o.seats || 0,
  };
};

const QUALIFIED_LEAD_STATUSES = ["LEAD_QUALIFIED", "AT_RISK", "COMMIT", "WON", "CONVERTED_TO_OPPORTUNITY"];
const normalizeStatusKey = (status) => String(status || "").trim().toUpperCase().replace(/[\s-]+/g, "_");

const mapQualifiedLeadToOpp = (lead) => {
  const nameParts = (lead.customerName || "").trim().split(/\s+/);
  const owner = lead.assignedToName || lead.managerName || lead.bdeEmail || "";
  return {
    id: `lead-${lead.id}`,
    leadId: lead.leadNo || lead.id,
    org: lead.organizationName || `${nameParts[0] || ""} ${nameParts.slice(1).join(" ")}`.trim() || "N/A",
    owner,
    init: owner.trim() ? owner.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2) : "??",
    type: "New",
    vertical: lead.businessVertical || lead.businessVert || lead.areaOfInterest || "-",
    value: toNumber(lead.totalContractValue || lead.contractValue || 0),
    prob: 70,
    date: lead.updatedAt || lead.createdAt || "",
    stage: stageLabel(lead.leadStatus) || "Lead Qualified",
    email: lead.email || "",
    phone: lead.phone || "",
    seats: lead.seatCount || lead.seats || 0,
  };
};

const filterByTab = (rows, tab) => {
  const now = new Date();
  return rows.filter(r => {
    if (!r.date) return true;
    let d = new Date(r.date);
    if (isNaN(d)) d = new Date(r.date.replace(/(\d+)\s(\w+)\s(\d+)/, "$2 $1 $3"));
    if (isNaN(d)) return true;
    if (tab === "This Month") return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    if (tab === "This Quarter") {
      const q = Math.floor(now.getMonth() / 3);
      return Math.floor(d.getMonth() / 3) === q && d.getFullYear() === now.getFullYear();
    }
    return true;
  });
};

const StageBadge = ({ stage }) => {
  const cls = {
    Won: "bg-emerald-100 text-emerald-800 border border-emerald-200",
    "Lead Qualified": "bg-teal-100 text-teal-800 border border-teal-200",
    Commit: "bg-blue-100 text-blue-800 border border-blue-200",
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${cls[stage]}`}>
      {stage}
    </span>
  );
};

const TypeBadge = ({ type }) => (
  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${
    type === "Add-on"
      ? "bg-violet-100 text-violet-800 border border-violet-200"
      : "bg-indigo-100 text-indigo-800 border border-indigo-200"
  }`}>
    {type}
  </span>
);

const VerticalBadge = ({ vertical }) => (
  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap bg-sky-100 text-sky-700 border border-sky-200">
    {vertical}
  </span>
);

const Avatar = ({ init }) => (
  <div className="w-7 h-7 rounded-full bg-gray-700 text-white flex items-center justify-center text-xs font-semibold flex-shrink-0">
    {init}
  </div>
);

const SelectDropdown = ({ value, onChange, options }) => (
  <div className="relative">
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      className="appearance-none bg-white border border-gray-200 rounded-lg py-2 pl-3 pr-8 text-sm text-gray-700 cursor-pointer outline-none min-w-[140px] focus:border-amber-400"
    >
      {options.map(o => <option key={o} value={o}>{o}</option>)}
    </select>
    <svg className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
    </svg>
  </div>
);

export default function Opportunities() {
  const navigate = useNavigate();

  const [allData, setAllData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("All");
  const [vertical, setVertical] = useState("All Verticals");
  const [type, setType] = useState("All Types");
  const [owner, setOwner] = useState("All Owners");
  const [stage, setStage] = useState("All Stages");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const opportunitiesRes = await listOpportunities().catch(() => []);
        const leadsRes = await getDashboardAllLeads().catch(() => null);

        const list = Array.isArray(opportunitiesRes)
          ? opportunitiesRes
          : (opportunitiesRes.items || opportunitiesRes.data || opportunitiesRes.content || opportunitiesRes.opportunities || []);
        const opportunityRows = list.map(mapOpp);

        const existingLeadIds = new Set(opportunityRows.map(row => String(row.leadId)));
        const leadList = toArray(leadsRes?.data || leadsRes, ["leads", "items"]);
        const qualifiedLeadRows = leadList
          .filter(lead => QUALIFIED_LEAD_STATUSES.includes(normalizeStatusKey(lead.leadStatus || lead.stage)))
          .filter(lead => !existingLeadIds.has(String(lead.leadNo || lead.id)))
          .map(mapQualifiedLeadToOpp);

        setAllData([...opportunityRows, ...qualifiedLeadRows]);
      } catch (error) {
        console.error("Opportunities load failed", error);
        setAllData([]);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const owners = useMemo(() => {
    const names = [...new Set(allData.map(r => r.owner).filter(Boolean))];
    return ["All Owners", ...names];
  }, [allData]);

  const clearFilter = () => {
    setVertical("All Verticals"); setType("All Types");
    setOwner("All Owners"); setStage("All Stages");
    setSearch(""); setPage(1);
  };

  useEffect(() => {
    setPage(1);
  }, [search, vertical, type, owner, stage, tab]);

  const filtered = useMemo(() => {
    let rows = filterByTab(allData, tab);
    if (vertical !== "All Verticals") rows = rows.filter(r => r.vertical === vertical);
    if (type !== "All Types") rows = rows.filter(r => r.type === type);
    if (owner !== "All Owners") rows = rows.filter(r => r.owner === owner);
    if (stage !== "All Stages") rows = rows.filter(r => r.stage === stage);
    if (search.trim()) {
      const term = search.trim().toLowerCase();
      rows = rows.filter(r => [r.id, r.leadId, r.org, r.owner, r.type, r.vertical, r.stage, r.email, r.phone]
        .some(value => String(value || "").toLowerCase().includes(term)));
    }
    return rows;
  }, [allData, vertical, type, owner, stage, tab, search]);

  const total = filtered.reduce((a, b) => a + b.value, 0);
  const won = filtered.filter(x => x.stage === "Won").length;
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const exportCSV = () => {
    const headers = "id,leadId,org,owner,email,phone,type,vertical,value,prob,date,stage";
    const csv = filtered.map(r =>
      `${r.id},${r.leadId},${r.org},${r.owner},${r.email},${r.phone},${r.type},${r.vertical},${r.value},${r.prob},${r.date},${r.stage}`
    ).join("\n");
    const blob = new Blob([headers + "\n" + csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "opportunities.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#f7f6f3] px-6 py-7 font-sans">
      <div className="max-w-[1380px] mx-auto">

        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold text-gray-900 m-0">Sales Opportunities</h1>
            <span className="text-sm text-gray-500 bg-gray-100 rounded-full px-3 py-0.5 font-medium">
              {filtered.length} opportunities
            </span>
          </div>
        </div>

        <div className="flex gap-0 mb-5 border-b border-gray-200">
          {["All", "This Month", "This Quarter"].map(t => (
            <button
              key={t}
              onClick={() => { setTab(t); setPage(1); }}
              className={`px-4 py-2.5 text-sm border-b-2 -mb-px outline-none cursor-pointer bg-transparent ${
                tab === t
                  ? "font-semibold text-gray-900 border-gray-900"
                  : "font-normal text-gray-500 border-transparent hover:text-gray-700"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-5">
          <div className="flex flex-wrap gap-4 items-end">
            <div>
              <div className="text-[11px] text-gray-400 font-semibold mb-1.5 uppercase tracking-wide">Business Vertical</div>
              <SelectDropdown value={vertical} onChange={setVertical} options={VERTICALS} />
            </div>
            <div>
              <div className="text-[11px] text-gray-400 font-semibold mb-1.5 uppercase tracking-wide">Opportunity Type</div>
              <SelectDropdown value={type} onChange={setType} options={TYPES} />
            </div>
            <div>
              <div className="text-[11px] text-gray-400 font-semibold mb-1.5 uppercase tracking-wide">Opportunity Owner</div>
              <SelectDropdown value={owner} onChange={setOwner} options={owners} />
            </div>
            <div>
              <div className="text-[11px] text-gray-400 font-semibold mb-1.5 uppercase tracking-wide">Opportunity Stage</div>
              <SelectDropdown value={stage} onChange={setStage} options={STAGES} />
            </div>
            <div className="flex flex-col gap-2.5 pb-px min-w-[250px]">
              <label className="text-[11px] text-gray-400 font-semibold uppercase tracking-wide">Search</label>
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search opportunities..."
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 outline-none focus:border-amber-400"
              />
            </div>
            <div className="flex gap-2.5 pb-px">
              <button
                onClick={clearFilter}
                className="bg-transparent text-gray-500 border border-gray-200 rounded-lg px-4 py-2 text-sm font-medium cursor-pointer hover:bg-gray-50"
              >
                Clear
              </button>
            </div>
            <div className="ml-auto pb-px">
              <button
                onClick={exportCSV}
                className="flex items-center gap-1.5 bg-transparent border border-gray-200 rounded-lg px-4 py-2 text-sm text-gray-700 cursor-pointer font-medium hover:bg-gray-50"
              >
                <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                Export
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 mb-5">
          <div className="bg-white border border-gray-200 rounded-xl p-5 flex justify-between items-center">
            <div className="min-w-0">
              <div className="text-[11px] text-gray-400 font-medium mb-1.5">
                Total TCV ({tab === "All" ? "All" : tab})
              </div>
              <div className="text-xl font-bold text-gray-900 truncate">
                ₹ {total.toLocaleString("en-IN")}
              </div>
            </div>
            <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0 ml-3">
              <svg width="18" height="18" fill="none" stroke="#d97706" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5 flex justify-between items-center">
            <div>
              <div className="text-[11px] text-gray-400 font-medium mb-1.5">Opportunities</div>
              <div className="text-xl font-bold text-gray-900">{filtered.length}</div>
            </div>
            <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0">
              <svg width="18" height="18" fill="none" stroke="#4338ca" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5 flex justify-between items-center">
            <div>
              <div className="text-[11px] text-gray-400 font-medium mb-1.5">Won</div>
              <div className="text-xl font-bold text-gray-900">{won}</div>
            </div>
            <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0">
              <svg width="18" height="18" fill="none" stroke="#059669" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse" style={{ minWidth: 1100 }}>
              <thead>
                <tr className="bg-gray-50">
                  {[
                    { label: "Sales Opp No", cls: "w-28" },
                    { label: "Lead ID", cls: "w-28" },
                    { label: "Organization", cls: "w-44" },
                    { label: "Owner", cls: "w-40" },
                    { label: "Type", cls: "w-24" },
                    { label: "Vertical", cls: "w-24" },
                    { label: "TCV (₹)", cls: "w-36 text-right" },
                    { label: "Win %", cls: "w-16 text-center" },
                    { label: "Closure Date", cls: "w-28" },
                    { label: "Stage", cls: "w-36" },
                  ].map(({ label, cls }) => (
                    <th
                      key={label}
                      className={`px-3.5 py-2.5 text-left text-xs font-semibold text-gray-500 border-b border-gray-100 whitespace-nowrap ${cls}`}
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => navigate(`/manager/opportunities/${r.id}`, { state: { opportunity: r } })} // ✅ FIX 2: onClick working
                    className="cursor-pointer hover:bg-amber-50 transition-colors"
                  >
                    <td className="px-3.5 py-3 border-b border-gray-50">
                      <span className="text-amber-700 font-bold text-xs">{r.id}</span>
                    </td>
                    <td className="px-3.5 py-3 border-b border-gray-50">
                      <span className="text-gray-400 text-xs">{r.leadId}</span>
                    </td>
                    <td className="px-3.5 py-3 border-b border-gray-50">
                      <span className="text-gray-900 font-medium text-sm">{r.org}</span>
                    </td>
                    <td className="px-3.5 py-3 border-b border-gray-50">
                      <div className="flex items-center gap-2">
                        <Avatar init={r.init} />
                        <span className="text-gray-700 text-sm whitespace-nowrap">{r.owner}</span>
                      </div>
                    </td>
                    <td className="px-3.5 py-3 border-b border-gray-50">
                      <TypeBadge type={r.type} />
                    </td>
                    <td className="px-3.5 py-3 border-b border-gray-50">
                      <VerticalBadge vertical={r.vertical} />
                    </td>
                    <td className="px-3.5 py-3 border-b border-gray-50 text-right">
                      <span className="text-gray-900 font-bold text-sm whitespace-nowrap">
                        ₹ {r.value.toLocaleString("en-IN")}
                      </span>
                    </td>
                    <td className="px-3.5 py-3 border-b border-gray-50 text-center">
                      <span className="text-gray-600 text-sm">{r.prob}%</span>
                    </td>
                    <td className="px-3.5 py-3 border-b border-gray-50">
                      <span className="text-gray-600 text-sm whitespace-nowrap">{r.date}</span>
                    </td>
                    <td className="px-3.5 py-3 border-b border-gray-50">
                      <StageBadge stage={r.stage} />
                    </td>
                  </tr>
                ))}

                {loading && (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-gray-400 text-sm">
                      Loading opportunities…
                    </td>
                  </tr>
                )}
                {!loading && rows.length === 0 && (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-gray-400 text-sm">
                      No opportunities found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {pages > 1 && (
            <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100">
              <span className="text-sm text-gray-500">
                Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 disabled:opacity-40 hover:bg-gray-50 cursor-pointer bg-white"
                >
                  <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                {Array.from({ length: pages }, (_, i) => i + 1).map(p => (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    className={`w-8 h-8 flex items-center justify-center rounded-lg text-sm font-medium cursor-pointer ${
                      p === page
                        ? "bg-[#78432a] text-white border-none"
                        : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
                    }`}
                  >
                    {p}
                  </button>
                ))}
                <button
                  onClick={() => setPage(p => Math.min(pages, p + 1))}
                  disabled={page === pages}
                  className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 disabled:opacity-40 hover:bg-gray-50 cursor-pointer bg-white"
                >
                  <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
