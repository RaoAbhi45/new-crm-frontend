import { useState, useEffect } from "react";
import { useAuth } from "../../hooks/UseAuth";
import { getTeamMembers, normalizeUser } from '../../services/userApi';

/* normalise backend user into the shape this page expects */
const toMember = (u) => {
  const n = normalizeUser(u);
  return {
    id:          n.id,
    name:        n.name,
    email:       n.email,
    designation: n.designation || "Sales Executive",
    desigType:   (n.designation || "").toLowerCase().includes("senior") ? "senior" : "standard",
    photo:       u.photoUrl || u.avatar || u.profilePic || null,
    totalLeads:  u.totalLeads  || 0,
    inquiries:   u.inquiries   || 0,
    won:         u.won         || 0,
    lost:        u.lost        || 0,
    dropped:     u.dropped     || 0,
    totalTCV:    u.totalTCV    || u.totalContractValue || 0,
  };
};

/* ── HELPERS ── */
const formatINR = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 })
    .format(n).replace("₹", "₹ ");

const now = new Date();
const timeStr = now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

/* ── STAT CARD ── */
/* ── METRIC PILL ── */
function MetricPill({ value, type }) {
  const map = {
    leads:     "bg-stone-100 text-stone-700",
    inquiries: "bg-amber-50 text-amber-700 border border-amber-100",
    won:       "bg-emerald-50 text-emerald-700 border border-emerald-100",
    lost:      "bg-red-50 text-red-600 border border-red-100",
    dropped:   "bg-stone-50 text-stone-500 border border-stone-200",
  };
  return (
    <span className={`inline-flex items-center justify-center w-9 h-9 rounded-lg text-sm font-semibold ${map[type]}`}>
      {value}
    </span>
  );
}

/* ── DESIGNATION BADGE ── */
function DesigBadge({ label, type }) {
  return type === "senior"
    ? <span className="text-xs px-3 py-1 rounded-full font-medium bg-[#755949]/10 text-[#755949] border border-[#755949]/20">{label}</span>
    : <span className="text-xs px-3 py-1 rounded-full font-medium bg-stone-100 text-stone-500 border border-stone-200">{label}</span>;
}

/* ── MODAL ── */
function Modal({ user, onClose }) {
  const winRate = user.totalLeads > 0 ? Math.round((user.won / user.totalLeads) * 100) : 0;
  return (
    <div
      className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-stone-100"
        onClick={e => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="relative px-6 pt-8 pb-6 text-center" style={{ background: "linear-gradient(135deg, #755949 0%, #5a3f34 100%)" }}>
          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-7 h-7 rounded-full bg-white/20 text-white hover:bg-white/30 transition flex items-center justify-center text-xs font-bold"
          >
            ✕
          </button>
          <div className="w-20 h-20 rounded-2xl border-2 border-white/30 mx-auto mb-3 overflow-hidden shadow-lg flex items-center justify-center bg-white/20">
            {user.photo
              ? <img src={user.photo} alt={user.name} className="w-full h-full object-cover" />
              : <span className="text-2xl font-bold text-white">{user.name.split(/\s+/).map(w=>w[0]).join('').slice(0,2)}</span>
            }
          </div>
          <h2 className="text-white text-lg font-bold">{user.name}</h2>
          <p className="text-white/60 text-sm mb-3">{user.email}</p>
          <span className="text-xs px-3 py-1 rounded-full bg-white/20 text-white border border-white/25 font-medium">{user.designation}</span>
        </div>

        {/* Modal Body */}
        <div className="p-6">
          <div className="grid grid-cols-2 gap-3 mb-4">
            {[
              { label: "Total Leads", val: user.totalLeads, bg: "bg-stone-50", txt: "text-stone-800" },
              { label: "Won",         val: user.won,        bg: "bg-emerald-50", txt: "text-emerald-700" },
              { label: "Lost",        val: user.lost,       bg: "bg-red-50",     txt: "text-red-600" },
              { label: "Inquiries",   val: user.inquiries,  bg: "bg-amber-50",   txt: "text-amber-700" },
            ].map(s => (
              <div key={s.label} className={`${s.bg} rounded-xl p-4 text-center border border-stone-100`}>
                <p className="text-xs text-stone-400 mb-1 font-medium">{s.label}</p>
                <p className={`text-2xl font-bold ${s.txt}`}>{s.val}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl p-4 mb-4 text-center border border-[#755949]/15" style={{ background: "rgba(117,89,73,0.06)" }}>
            <p className="text-xs text-stone-400 mb-1 font-medium">Total Contract Value</p>
            <p className="text-2xl font-bold text-[#755949]">{formatINR(user.totalTCV)}</p>
          </div>

          <div className="mb-5">
            <div className="flex justify-between text-xs mb-2">
              <span className="text-stone-400 font-semibold tracking-wide uppercase">Win Rate</span>
              <span className="font-bold text-stone-700">{winRate}%</span>
            </div>
            <div className="h-2 bg-stone-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{ width: `${winRate}%`, background: "#755949" }}
              />
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-full text-white py-3 rounded-xl font-semibold text-sm hover:opacity-90 transition-opacity"
            style={{ background: "#755949" }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── SORT ICON ── */
function SortIcon({ active, dir }) {
  if (!active) return <span className="text-stone-300 ml-1 text-xs">⇅</span>;
  return <span className="ml-1 text-xs font-bold" style={{ color: "#755949" }}>{dir === "asc" ? "↑" : "↓"}</span>;
}

/* ── ICONS (inline SVG, no emoji) ── */
const Icons = {
  members: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  ),
  leads: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
    </svg>
  ),
  won: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  tcv: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 8h6m-5 0a3 3 0 110 6H9l3 3m-3-6h6m6 1a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  download: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
    </svg>
  ),
  chart: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  ),
};

/* ── MAIN DASHBOARD ── */
export default function MyTeamDashboard() {
  const { user: currentUser } = useAuth();
  const [team, setTeam]  = useState([]);
  const [teamLoading, setTeamLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState(null);

  useEffect(() => {
    getTeamMembers(currentUser?.name || null)
      .then(list => setTeam(list.map(toMember)))
      .catch(() => setTeam([]))
      .finally(() => setTeamLoading(false));
  }, [currentUser?.name]);
  const [sortField, setSortField]       = useState(null);
  const [sortDir, setSortDir]           = useState("asc");

  const totalLeads = team.reduce((a, b) => a + b.totalLeads, 0);
  const totalWon   = team.reduce((a, b) => a + b.won, 0);
  const totalTCV   = team.reduce((a, b) => a + b.totalTCV, 0);

  const handleSort = (field) => {
    if (sortField === field) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortField(field); setSortDir("asc"); }
  };

  const sortedTeam = [...team].sort((a, b) => {
    if (!sortField) return 0;
    const va = a[sortField], vb = b[sortField];
    if (typeof va === "number") return sortDir === "asc" ? va - vb : vb - va;
    return sortDir === "asc" ? String(va).localeCompare(String(vb)) : String(vb).localeCompare(String(va));
  });

  const cols = [
    { label: "Team Member",   field: "name" },
    { label: "Designation",   field: "designation" },
    { label: "Total Leads",   field: "totalLeads" },
    { label: "Inquiries",     field: "inquiries" },
    { label: "Won",           field: "won" },
    { label: "Lost",          field: "lost" },
    { label: "Dropped",       field: "dropped" },
    { label: "Total TCV (₹)", field: "totalTCV" },
  ];

  return (
    <div className="min-h-screen bg-stone-50 p-6 font-sans">
      <div className="max-w-7xl mx-auto">

        {/* ── HEADER ── */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-start gap-3">
            <div className="w-1 h-10 rounded-full mt-0.5 flex-shrink-0" style={{ background: "#755949" }} />
            <div>
              <h1 className="text-2xl font-extrabold text-stone-900 tracking-tight leading-tight">My Team</h1>
              <p className="text-sm text-stone-400 mt-0.5">{teamLoading ? "Loading…" : `${team.length} team members`}</p>
            </div>
          </div>
          <div className="flex gap-2.5">
            <button className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-stone-200 bg-white text-sm font-medium text-stone-600 hover:bg-stone-50 hover:border-stone-300 transition-all shadow-sm">
              {Icons.download}
              Export Report
            </button>
            <button
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition-all shadow-sm hover:opacity-90"
              style={{ background: "#755949" }}
            >
              {Icons.chart}
              View Analytics
            </button>
          </div>
        </div>

        {/* ── STAT CARDS ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-2xl border border-stone-100 p-5 flex items-start justify-between gap-3 hover:shadow-md transition-shadow duration-200">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-stone-400 mb-1.5 tracking-widest uppercase">Total Team Members</p>
              <p className="text-2xl font-bold text-stone-800">{team.length}</p>
            </div>
            <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 bg-stone-100 text-stone-500">{Icons.members}</div>
          </div>
          <div className="bg-white rounded-2xl border border-stone-100 p-5 flex items-start justify-between gap-3 hover:shadow-md transition-shadow duration-200">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-stone-400 mb-1.5 tracking-widest uppercase">Total Team Leads</p>
              <p className="text-2xl font-bold text-stone-800">{totalLeads}</p>
            </div>
            <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 bg-stone-100 text-stone-500">{Icons.leads}</div>
          </div>
          <div className="bg-white rounded-2xl border border-stone-100 p-5 flex items-start justify-between gap-3 hover:shadow-md transition-shadow duration-200">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-stone-400 mb-1.5 tracking-widest uppercase">Total Team Won</p>
              <p className="text-2xl font-bold" style={{ color: "#755949" }}>{totalWon}</p>
            </div>
            <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "rgba(117,89,73,0.1)", color: "#755949" }}>{Icons.won}</div>
          </div>
          <div className="bg-white rounded-2xl border border-stone-100 p-5 flex items-start justify-between gap-3 hover:shadow-md transition-shadow duration-200">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-stone-400 mb-1.5 tracking-widest uppercase">Total Team TCV</p>
              <p className="text-2xl font-bold truncate" style={{ color: "#755949" }}>{formatINR(totalTCV)}</p>
            </div>
            <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "rgba(117,89,73,0.1)", color: "#755949" }}>{Icons.tcv}</div>
          </div>
        </div>

        {/* ── TABLE PANEL ── */}
        <div className="bg-white rounded-2xl border border-stone-100 shadow-sm overflow-hidden">

          {/* Panel Header */}
          <div className="px-6 py-4 border-b border-stone-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-stone-800">Team Performance Overview</h2>
              <p className="text-xs text-stone-400 mt-0.5">Click on any team member to view their leads</p>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs text-stone-400 font-medium">Live</span>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-stone-50/80 border-b border-stone-100">
                  {cols.map(({ label, field }) => (
                    <th
                      key={field}
                      className="text-left px-4 py-3 text-xs font-semibold text-stone-400 uppercase tracking-wider cursor-pointer select-none whitespace-nowrap transition-colors hover:text-stone-700"
                      onClick={() => handleSort(field)}
                    >
                      {label}
                      <SortIcon active={sortField === field} dir={sortDir} />
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-stone-50">
                {sortedTeam.map((m) => (
                  <tr
                    key={m.id}
                    className="cursor-pointer transition-colors group"
                    style={{ "--tw-bg-opacity": 1 }}
                    onClick={() => setSelectedUser(m)}
                    onMouseEnter={e => e.currentTarget.style.background = "rgba(117,89,73,0.04)"}
                    onMouseLeave={e => e.currentTarget.style.background = ""}
                  >
                    {/* Member */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="relative flex-shrink-0">
                          {m.photo
                            ? <img src={m.photo} alt={m.name} className="w-10 h-10 rounded-xl object-cover border-2 border-stone-100" />
                            : <div className="w-10 h-10 rounded-xl border-2 border-stone-100 bg-[#755949]/10 flex items-center justify-center text-[#755949] text-xs font-bold">{m.name.split(/\s+/).map(w=>w[0]).join('').slice(0,2)}</div>
                          }
                          <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-white" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-stone-800 leading-tight">{m.name}</p>
                          <p className="text-xs text-stone-400 mt-0.5">{m.email}</p>
                        </div>
                      </div>
                    </td>

                    {/* Designation */}
                    <td className="px-4 py-3.5">
                      <DesigBadge label={m.designation} type={m.desigType} />
                    </td>

                    <td className="px-4 py-3.5"><MetricPill value={m.totalLeads} type="leads" /></td>
                    <td className="px-4 py-3.5"><MetricPill value={m.inquiries}  type="inquiries" /></td>
                    <td className="px-4 py-3.5"><MetricPill value={m.won}        type="won" /></td>
                    <td className="px-4 py-3.5"><MetricPill value={m.lost}       type="lost" /></td>
                    <td className="px-4 py-3.5"><MetricPill value={m.dropped}    type="dropped" /></td>

                    {/* TCV */}
                    <td className="px-4 py-3.5">
                      <span className="text-sm font-bold" style={{ color: "#755949" }}>{formatINR(m.totalTCV)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Panel Footer */}
          <div className="px-6 py-3.5 border-t border-stone-100 bg-stone-50/40 flex items-center justify-between">
            <p className="text-xs text-stone-400">
              Showing all <span className="font-semibold text-stone-600">{team.length}</span> team members
            </p>
            <p className="text-xs text-stone-400">
              Last updated: <span className="font-semibold text-stone-600">Today, {timeStr}</span>
            </p>
          </div>
        </div>
      </div>

      {/* MODAL */}
      {selectedUser && <Modal user={selectedUser} onClose={() => setSelectedUser(null)} />}
    </div>
  );
}
