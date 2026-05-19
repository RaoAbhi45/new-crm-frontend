import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { createLeadFromInquiry } from "../../bde/services/leadApi";
import { getBdeUsers } from "../../services/userApi";

const EXEC_BG  = ["#DBEAFE","#FCE7F3","#EDE9FE","#D1FAE5","#FEF3C7","#DCFCE7","#FFE4E6"];
const EXEC_CLR = ["#1E3A8A","#831843","#4C1D95","#065F46","#92400E","#14532D","#9F1239"];

const CATEGORY_MAP = {
  "Training":            ["Walk-In / Direct", "College", "University", "Institution", "Organization"],
  "Partnership Program": ["Franchise", "Partnership"],
  "Services":            ["Product Sales", "IT", "Digital Marketing", "Turnkey Project"],
  "Consulting":          ["Internship", "Placement"],
};

// Category → default Business Vertical
const VERTICAL_MAP = {
  "Training":            "CEA",
  "Partnership Program": "CEPP",
  "Services":            "CES",
  "Consulting":          "CEC",
};

const ALL_VERTICALS = ["CEA", "CEPP", "CES", "CEC"];

const Icon = {
  ArrowLeft: () => (<svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M19 12H5M12 5l-7 7 7 7"/></svg>),
  Copy: () => (<svg width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>),
  Check: () => (<svg width="10" height="10" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>),
  CheckLg: () => (<svg width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>),
  X: () => (<svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>),
  XLg: () => (<svg width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>),
  User: () => (<svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>),
  Refresh: () => (<svg width="11" height="11" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M1 4v6h6M23 20v-6h-6"/><path d="M20.49 9A9 9 0 005.64 5.64L1 10M23 14l-4.64 4.36A9 9 0 013.51 15"/></svg>),
  Mail: () => (<svg width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>),
  Phone: () => (<svg width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 10.8a19.79 19.79 0 01-3.07-8.67A2 2 0 012 0h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.09 7.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 14.92v2z"/></svg>),
  Tag: () => (<svg width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>),
  Briefcase: () => (<svg width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v16"/></svg>),
  AlertTriangle: () => (<svg width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>),
  Building: () => (<svg width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>),
};

function Modal({ show, onClose, children }) {
  if (!show) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: "rgba(15,10,8,0.65)", backdropFilter: "blur(4px)" }} onClick={onClose}>
      <div className="relative w-full max-w-md" style={{ animation: "modalIn .22s cubic-bezier(.34,1.56,.64,1)" }} onClick={e => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

function ReassignModal({ show, currentOwner, onClose, onConfirm }) {
  const [selected, setSelected] = useState(null);
  const [executives, setExecutives] = useState([]);

  useEffect(() => {
    if (!show) return;
    getBdeUsers().then(users => setExecutives(
      users.map((u, i) => ({
        name:     u.name || '',
        initials: (u.name || '').trim().split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 2) || '??',
        bg:       EXEC_BG[i % EXEC_BG.length],
        color:    EXEC_CLR[i % EXEC_CLR.length],
        role:     u.designation || u.role || 'Sales Executive',
        email:    u.email || '',
        phone:    '',
      }))
    )).catch(() => {});
  }, [show]);

  return (
    <Modal show={show} onClose={onClose}>
      <div className="rounded-2xl overflow-hidden shadow-2xl" style={{ background: "#FDFAF8", border: "1px solid #E8DDD8" }}>
        <div className="flex items-center justify-between px-6 py-4" style={{ background: "linear-gradient(135deg,#5F473B 0%,#7A5C4F 100%)" }}>
          <div className="flex items-center gap-2 text-white"><Icon.Refresh /><span className="text-sm font-semibold tracking-wide">Reassign Inquiry</span></div>
          <button onClick={onClose} className="text-white/60 hover:text-white transition-colors"><Icon.X /></button>
        </div>
        {currentOwner && (
          <div className="mx-6 mt-5 flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: "#FEF7F0", border: "1px solid #F0D9C8" }}>
            <div className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0" style={{ background: currentOwner.bg || "#DBEAFE", color: currentOwner.color || "#1E3A8A" }}>{currentOwner.initials}</div>
            <div><p className="text-xs font-semibold" style={{ color: "#8B5E45" }}>Currently assigned to</p><p className="text-sm font-bold" style={{ color: "#5F473B" }}>{currentOwner.name}</p></div>
          </div>
        )}
        <div className="px-6 pt-5 pb-2">
          <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: "#A8887A" }}>Choose New Owner</p>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {executives.map(exec => {
              const isCur = currentOwner?.name === exec.name;
              const isSel = selected?.name === exec.name;
              return (
                <button key={exec.name} disabled={isCur} onClick={() => setSelected(exec)} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-150"
                  style={{ border: isSel ? "1.5px solid #5F473B" : "1px solid #EDE0DA", background: isCur ? "#F7F3F1" : isSel ? "#FEF7F0" : "#FFFFFF", opacity: isCur ? 0.5 : 1, cursor: isCur ? "not-allowed" : "pointer" }}>
                  <div className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0" style={{ background: exec.bg, color: exec.color }}>{exec.initials}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold" style={{ color: "#2D1F1A" }}>{exec.name}</span>
                      {isCur && <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: "#F0D9C8", color: "#8B5E45" }}>Current</span>}
                    </div>
                    <p className="text-xs mt-0.5" style={{ color: "#9C7A6B" }}>{exec.role}</p>
                  </div>
                  {isSel && <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 text-white" style={{ background: "#5F473B" }}><Icon.Check /></div>}
                </button>
              );
            })}
          </div>
        </div>
        <div className="px-6 py-4 flex justify-end gap-3" style={{ borderTop: "1px solid #EDE0DA" }}>
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-medium" style={{ border: "1px solid #D9C9C2", color: "#7A5C4F", background: "transparent" }}>Cancel</button>
          <button disabled={!selected} onClick={() => { if (selected) { onConfirm(selected); setSelected(null); } }} className="px-5 py-2 rounded-lg text-xs font-semibold text-white transition-all"
            style={{ background: selected ? "#5F473B" : "#C4B2AB", cursor: selected ? "pointer" : "not-allowed" }}>Confirm Reassign</button>
        </div>
      </div>
    </Modal>
  );
}

function ConvertLeadModal({ show, inquiryId, onClose, onConfirm }) {
  return (
    <Modal show={show} onClose={onClose}>
      <div className="rounded-2xl overflow-hidden shadow-2xl" style={{ background: "#FDFAF8", border: "1px solid #E8DDD8" }}>
        <div className="px-8 pt-8 pb-6 text-center">
          <div className="w-20 h-20 rounded-full mx-auto mb-5 flex items-center justify-center" style={{ background: "linear-gradient(135deg,#D4EDDA,#A8D5B5)", boxShadow: "0 0 0 8px #F0FAF3" }}>
            <span style={{ color: "#1A6B35" }}><Icon.CheckLg /></span>
          </div>
          <h3 className="text-lg font-bold mb-2" style={{ color: "#1A3D25", fontFamily: "'Georgia', serif" }}>Convert to Lead</h3>
          <p className="text-sm mb-5 leading-relaxed" style={{ color: "#5C7A65" }}>
            You're about to convert inquiry <span className="font-bold" style={{ color: "#2D5A3D" }}>{inquiryId}</span> into an active lead.
          </p>
          <div className="text-left rounded-xl p-4 mb-6" style={{ background: "#F0FAF4", border: "1px solid #C6E8D0" }}>
            <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: "#2D5A3D" }}>What happens next</p>
            {["Inquiry status changes to 'Converted to Lead'","A new Lead record is created in the pipeline","Assigned executive is notified automatically","Full activity history is carried over"].map((item, i) => (
              <div key={i} className="flex items-start gap-2 mb-1.5">
                <div className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 text-white" style={{ background: "#2D8A50", minWidth: 16 }}><Icon.Check /></div>
                <span className="text-xs" style={{ color: "#3D7A54" }}>{item}</span>
              </div>
            ))}
          </div>
          <div className="flex gap-3">
            <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm font-medium" style={{ border: "1px solid #D9C9C2", color: "#7A5C4F", background: "transparent" }}>Cancel</button>
            <button onClick={onConfirm} className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white" style={{ background: "linear-gradient(135deg,#1A6B35,#2D8A50)", boxShadow: "0 4px 12px rgba(26,107,53,0.3)" }}>✦ Yes, Convert to Lead</button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function MarkClosedModal({ show, inquiryId, onClose, onConfirm }) {
  return (
    <Modal show={show} onClose={onClose}>
      <div className="rounded-2xl overflow-hidden shadow-2xl" style={{ background: "#FDFAF8", border: "1px solid #E8DDD8" }}>
        <div className="px-8 pt-8 pb-6 text-center">
          <div className="w-20 h-20 rounded-full mx-auto mb-5 flex items-center justify-center" style={{ background: "linear-gradient(135deg,#FCDCDC,#F5AAAA)", boxShadow: "0 0 0 8px #FEF2F2" }}>
            <span style={{ color: "#991B1B" }}><Icon.AlertTriangle /></span>
          </div>
          <h3 className="text-lg font-bold mb-2" style={{ color: "#3D1515", fontFamily: "'Georgia', serif" }}>Mark as Closed</h3>
          <p className="text-sm mb-5 leading-relaxed" style={{ color: "#7A4040" }}>
            You're about to permanently close inquiry <span className="font-bold" style={{ color: "#991B1B" }}>{inquiryId}</span>. This action cannot be undone.
          </p>
          <div className="text-left rounded-xl p-4 mb-6" style={{ background: "#FEF2F2", border: "1px solid #FECACA" }}>
            <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: "#991B1B" }}>Important notice</p>
            {["Closed inquiries are removed from the active queue","This action cannot be reversed once confirmed","All activity history will be preserved in records","Assigned executive will receive a closure notification"].map((item, i) => (
              <div key={i} className="flex items-start gap-2 mb-1.5">
                <div className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 text-white" style={{ background: "#DC2626", minWidth: 16 }}><Icon.X /></div>
                <span className="text-xs" style={{ color: "#B91C1C" }}>{item}</span>
              </div>
            ))}
          </div>
          <div className="flex gap-3">
            <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm font-medium" style={{ border: "1px solid #D9C9C2", color: "#7A5C4F", background: "transparent" }}>Cancel</button>
            <button onClick={onConfirm} className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white" style={{ background: "linear-gradient(135deg,#991B1B,#DC2626)", boxShadow: "0 4px 12px rgba(153,27,27,0.3)" }}>✕ Yes, Close Inquiry</button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function Toast({ show, message, type }) {
  if (!show) return null;
  const isSuccess = type === "success";
  return (
    <div className="fixed top-5 right-5 z-[200] flex items-center gap-3 px-5 py-3 rounded-xl shadow-2xl"
      style={{ background: isSuccess ? "#1A6B35" : "#991B1B", color: "#fff", minWidth: 260, animation: "toastIn .3s cubic-bezier(.34,1.56,.64,1)" }}>
      <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "rgba(255,255,255,0.2)" }}>
        {isSuccess ? <Icon.Check /> : <Icon.X />}
      </div>
      <span className="text-sm font-medium">{message}</span>
    </div>
  );
}

function OwnedByCard({ owner, onReassign }) {
  return (
    <div className="rounded-2xl p-5" style={{ background: "#FDFAF8", border: "1px solid #EDE0DA" }}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2"><div style={{ color: "#5F473B" }}><Icon.User /></div><span className="text-sm font-semibold" style={{ color: "#2D1F1A" }}>Owned By</span></div>
        <button onClick={onReassign} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
          style={{ background: "rgba(95,71,59,0.08)", color: "#5F473B", border: "1px solid rgba(95,71,59,0.15)" }}>
          <Icon.Refresh /> Reassign
        </button>
      </div>
      {owner ? (
        <>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0" style={{ background: owner.bg || "#DBEAFE", color: owner.color || "#1E3A8A" }}>{owner.initials}</div>
            <div><p className="text-sm font-bold" style={{ color: "#2D1F1A" }}>{owner.name}</p><p className="text-xs mt-0.5" style={{ color: "#9C7A6B" }}>{owner.role || "Sales Executive"}</p></div>
          </div>
          <div className="space-y-2.5 pt-3" style={{ borderTop: "1px solid #EDE0DA" }}>
            {[
              { icon: <Icon.Mail />, label: "Email", value: owner.email || "—", href: owner.email ? `mailto:${owner.email}` : null },
              { icon: <Icon.Phone />, label: "Phone", value: owner.phone || "—", href: owner.phone ? `tel:${owner.phone}` : null },
              { icon: <Icon.Briefcase />, label: "Role", value: owner.role || "Sales Executive", href: null },
            ].map(row => (
              <div key={row.label} className="flex items-center gap-2">
                <span style={{ color: "#B89E95" }}>{row.icon}</span>
                <span className="text-xs w-12 flex-shrink-0 font-medium" style={{ color: "#A8887A" }}>{row.label}</span>
                {row.href ? <a href={row.href} className="text-xs font-medium truncate" style={{ color: "#5F473B" }}>{row.value}</a> : <span className="text-xs" style={{ color: "#6B5147" }}>{row.value}</span>}
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="text-center py-4">
          <div className="w-12 h-12 rounded-full mx-auto mb-2 flex items-center justify-center" style={{ background: "#F0E8E3" }}><Icon.User /></div>
          <p className="text-sm font-semibold" style={{ color: "#9C7A6B" }}>Unassigned</p>
          <p className="text-xs mt-1" style={{ color: "#B89E95" }}>Click Reassign to assign this inquiry</p>
        </div>
      )}
    </div>
  );
}

export default function InquiryDetail() {
  const navigate = useNavigate();
  const location = useLocation();
  const passedInquiry = location.state?.inquiry;
  const initialStatus = passedInquiry?.status || "New";

  const buildOwner = (ownedBy) => {
    if (!ownedBy) return null;
    const bgMap = { "bg-blue-100": "#DBEAFE", "bg-pink-100": "#FCE7F3", "bg-sky-100": "#E0F2FE", "bg-green-100": "#DCFCE7", "bg-yellow-100": "#FEF9C3", "bg-purple-100": "#EDE9FE" };
    const colorMap = { "text-blue-700": "#1D4ED8", "text-pink-800": "#9D174D", "text-sky-700": "#0369A1", "text-green-700": "#15803D", "text-yellow-700": "#A16207", "text-purple-700": "#7E22CE" };
    return { name: ownedBy.name, initials: ownedBy.initials, bg: bgMap[ownedBy.avatarBg] || "#DBEAFE", color: colorMap[ownedBy.avatarColor] || "#1D4ED8", role: ownedBy.role || "Sales Executive", email: ownedBy.email || "", phone: ownedBy.phone || "" };
  };

  const [status, setStatus]           = useState(initialStatus);
  const [owner, setOwner]             = useState(() => buildOwner(passedInquiry?.ownedBy));
  const [category, setCategory]       = useState("");
  const [subCategory, setSubCategory] = useState("");
  const [businessVertical, setBusinessVertical] = useState(""); // ← NEW
  const [callOutcome, setCallOutcome] = useState("");
  const [remarks, setRemarks]         = useState("");
  const [copied, setCopied]           = useState("");
  const [showReassign, setShowReassign] = useState(false);
  const [showConvert,  setShowConvert]  = useState(false);
  const [showClose,    setShowClose]    = useState(false);
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });
  const [activity, setActivity] = useState([
    { title: "Inquiry Submitted", sub: `${passedInquiry?.source || "Website"} • ${passedInquiry?.created || "Just now"}` },
  ]);

  const showToast = (message, type = "success") => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: "", type: "success" }), 3000);
  };
  const addActivity = (title, sub) => setActivity(prev => [{ title, sub }, ...prev]);
  const copyText = async (text, key) => {
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopied(key);
    setTimeout(() => setCopied(""), 1400);
  };

  // ── Category change → auto-set Business Vertical (overridable) ──
  const handleCategoryChange = (val) => {
    setCategory(val);
    setSubCategory("");
    setBusinessVertical(VERTICAL_MAP[val] || ""); // auto-set
  };

  const handleReassign = exec => {
    const prev = owner;
    setOwner(exec);
    setShowReassign(false);
    addActivity(`Reassigned to ${exec.name}`, `Prev: ${prev?.name || "Unassigned"} • ${new Date().toLocaleTimeString()}`);
    showToast(`Inquiry reassigned to ${exec.name}`);
  };
  const handleConvert = async () => {
    try {
      const res = await createLeadFromInquiry({
        inquiryId: Number(passedInquiry?.id || prospect.id),
        organizationId: Number(passedInquiry?.organizationId || passedInquiry?.orgId || 1),
        jobTitle: passedInquiry?.jobTitle || "Manager",
        department: passedInquiry?.department || "Sales",
        decisionAuthority: Boolean(passedInquiry?.decisionAuthority),
        budgetAuthority: Boolean(passedInquiry?.budgetAuthority),
      }, 1);
      if (res.status !== "SUCCESS") throw new Error(res.message || "Failed to convert inquiry");
      setStatus("Converted");
      setShowConvert(false);
      addActivity("Inquiry Converted to Lead", `System • ${new Date().toLocaleTimeString()}`);
      showToast("Inquiry successfully converted to a Lead!");
    } catch (err) {
      showToast(err.message || "Failed to convert inquiry", "error");
    }
  };
  const handleClose = () => {
    setStatus("Closed");
    setShowClose(false);
    addActivity("Inquiry Marked Closed", `System • ${new Date().toLocaleTimeString()}`);
    showToast("Inquiry has been marked as closed.", "error");
  };
  const saveUpdate = () => {
    if (!callOutcome && !remarks) return;
    const now = new Date().toLocaleTimeString();
    if (callOutcome) addActivity(`Call Outcome: ${callOutcome}`, `Executive • ${now}`);
    if (remarks) addActivity("Remarks Added", remarks.slice(0, 60) + (remarks.length > 60 ? "…" : ""));
    setCallOutcome(""); setRemarks("");
    showToast("Internal update saved successfully.");
  };

  const STATUS_STYLES = {
    "New":       { bg: "#FEF9C3", color: "#854D0E", label: "New" },
    "Open":      { bg: "#DBEAFE", color: "#1E3A8A", label: "Open" },
    "Closed":    { bg: "#F3F4F6", color: "#374151", label: "Closed" },
    "Converted": { bg: "#DCFCE7", color: "#166534", label: "Converted to Lead" },
  };
  const st = STATUS_STYLES[status] || STATUS_STYLES["New"];

  const inputStyle = { width: "100%", border: "1px solid #E0D0C8", borderRadius: 10, padding: "8px 12px", fontSize: 12, color: "#2D1F1A", background: "#FDFAF8", outline: "none", fontFamily: "inherit" };
  const labelStyle = { fontSize: 10, textTransform: "uppercase", letterSpacing: "0.07em", color: "#A8887A", fontWeight: 600, marginBottom: 5, display: "block" };

  const prospect = {
    firstName:  passedInquiry?.name?.split(" ")[0] || "—",
    lastName:   passedInquiry?.name?.split(" ").slice(1).join(" ") || "—",
    email:      passedInquiry?.email || "—",
    phone:      passedInquiry?.phone || "—",
    source:     passedInquiry?.source || "—",
    area:       passedInquiry?.area || "—",
    created:    passedInquiry?.created || "—",
    lastActivity: passedInquiry?.lastActivity || "—",
    id:         passedInquiry?.id || "—",
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Lora:wght@400;600;700&family=DM+Sans:wght@300;400;500;600&display=swap');
        * { box-sizing: border-box; }
        body { font-family: 'DM Sans', sans-serif; }
        @keyframes modalIn { from { opacity:0; transform:scale(.92) translateY(10px); } to { opacity:1; transform:scale(1) translateY(0); } }
        @keyframes toastIn { from { opacity:0; transform:translateX(20px); } to { opacity:1; transform:translateX(0); } }
        select:focus, textarea:focus, input:focus { border-color: #5F473B !important; box-shadow: 0 0 0 3px rgba(95,71,59,0.12) !important; }
        .activity-scroll::-webkit-scrollbar { width: 4px; }
        .activity-scroll::-webkit-scrollbar-track { background: transparent; }
        .activity-scroll::-webkit-scrollbar-thumb { background: #D9C9C2; border-radius: 4px; }
        .copy-btn { background:none; border:none; cursor:pointer; padding:2px; color:#B89E95; display:inline-flex; align-items:center; }
        .copy-btn:hover { color:#5F473B; }
        a { color:#5F473B; text-decoration:none; font-size:12px; }
        a:hover { text-decoration:underline; }
        @media (max-width: 768px) { .main-grid { grid-template-columns: 1fr !important; } }
      `}</style>

      <Toast show={toast.show} message={toast.message} type={toast.type} />
      <ReassignModal show={showReassign} currentOwner={owner} onClose={() => setShowReassign(false)} onConfirm={handleReassign} />
      <ConvertLeadModal show={showConvert} inquiryId={prospect.id} onClose={() => setShowConvert(false)} onConfirm={handleConvert} />
      <MarkClosedModal show={showClose} inquiryId={prospect.id} onClose={() => setShowClose(false)} onConfirm={handleClose} />

      <div style={{ minHeight: "100vh", background: "#F4EDE8", fontFamily: "'DM Sans', sans-serif", padding: "20px 16px" }}>

        {/* Back */}
        <div style={{ marginBottom: 14 }}>
          <button onClick={() => navigate(-1)} style={{ display: "flex", alignItems: "center", gap: 6, background: "none", border: "none", cursor: "pointer", fontSize: 13, color: "#9C7A6B", fontFamily: "inherit" }}>
            <Icon.ArrowLeft /> Back to Queue
          </button>
        </div>

        {/* Header */}
        <div style={{ background: "#FDFAF8", borderRadius: 16, border: "1px solid #EDE0DA", padding: "18px 22px", marginBottom: 18, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div>
            <p style={{ fontSize: 11, color: "#B89E95", marginBottom: 4 }}>CRM &nbsp;/&nbsp; Inquiry Queue &nbsp;/&nbsp;<span style={{ color: "#5F473B", fontWeight: 600 }}>{prospect.id}</span></p>
            <h2 style={{ fontSize: 22, fontWeight: 700, color: "#2D1F1A", fontFamily: "'Lora', serif", marginBottom: 6 }}>{passedInquiry?.name || prospect.id}</h2>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ padding: "4px 12px", borderRadius: 20, fontSize: 11, fontWeight: 600, background: st.bg, color: st.color }}>{st.label}</span>
              <span style={{ fontSize: 11, color: "#B89E95" }}>Inquiry Stage</span>
              <span style={{ fontSize: 11, color: "#B89E95" }}>•</span>
              <span style={{ fontSize: 11, color: "#9C7A6B", fontWeight: 500 }}>{prospect.id}</span>
              {/* Business Vertical badge in header if set */}
              {businessVertical && (
                <>
                  <span style={{ fontSize: 11, color: "#B89E95" }}>•</span>
                  <span style={{ padding: "4px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700, background: "#EDE9FE", color: "#4C1D95" }}>{businessVertical}</span>
                </>
              )}
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button onClick={() => setShowConvert(true)} disabled={status === "Converted" || status === "Closed"}
              style={{ background: status === "Converted" || status === "Closed" ? "#D9D9D9" : "linear-gradient(135deg,#1A6B35,#2D8A50)", color: "#fff", border: "none", padding: "9px 18px", borderRadius: 10, fontSize: 12, fontWeight: 600, cursor: status === "Converted" || status === "Closed" ? "not-allowed" : "pointer", boxShadow: status === "Converted" || status === "Closed" ? "none" : "0 4px 14px rgba(26,107,53,0.28)", fontFamily: "inherit" }}>
              ✦ Convert To Lead
            </button>
            <button onClick={() => setShowClose(true)} disabled={status === "Closed"}
              style={{ background: status === "Closed" ? "#D9D9D9" : "linear-gradient(135deg,#991B1B,#DC2626)", color: "#fff", border: "none", padding: "9px 18px", borderRadius: 10, fontSize: 12, fontWeight: 600, cursor: status === "Closed" ? "not-allowed" : "pointer", boxShadow: status === "Closed" ? "none" : "0 4px 14px rgba(153,27,27,0.28)", fontFamily: "inherit" }}>
              ✕ Mark Closed
            </button>
          </div>
        </div>

        {/* Main Grid */}
        <div className="main-grid" style={{ display: "grid", gridTemplateColumns: "minmax(0,2fr) minmax(0,1fr)", gap: 18, alignItems: "start" }}>

          {/* ── LEFT ── */}
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

            {/* Prospect Submission */}
            <div style={{ background: "#FDFAF8", borderRadius: 16, border: "1px solid #EDE0DA", padding: 22 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 18 }}>
                <div style={{ width: 3, height: 18, background: "linear-gradient(180deg,#5F473B,#9C7A6B)", borderRadius: 2 }} />
                <span style={{ fontSize: 13, fontWeight: 700, color: "#2D1F1A", fontFamily: "'Lora', serif" }}>Prospect Submission</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
                {[["First Name", prospect.firstName], ["Last Name", prospect.lastName]].map(([label, val]) => (
                  <div key={label}><label style={labelStyle}>{label}</label><p style={{ fontSize: 13, fontWeight: 600, color: "#2D1F1A" }}>{val}</p></div>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
                {[{ label: "Email", value: prospect.email, key: "email" }, { label: "Phone", value: prospect.phone, key: "phone" }].map(row => (
                  <div key={row.key}>
                    <label style={labelStyle}>{row.label}</label>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ fontSize: 13, color: "#2D1F1A" }}>{row.value}</span>
                      {row.value !== "—" && <button className="copy-btn" onClick={() => copyText(row.value, row.key)}><Icon.Copy /></button>}
                      {copied === row.key && <span style={{ fontSize: 10, color: "#1A6B35", fontWeight: 600 }}>Copied!</span>}
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
                <div><label style={labelStyle}>Source</label><p style={{ fontSize: 13, fontWeight: 600, color: "#2D1F1A" }}>{prospect.source}</p></div>
                <div><label style={labelStyle}>Area of Interest</label><p style={{ fontSize: 13, fontWeight: 600, color: "#2D1F1A" }}>{prospect.area}</p></div>
              </div>
              <div><label style={labelStyle}>Inquiry ID</label><p style={{ fontSize: 13, fontWeight: 600, color: "#5F473B" }}>{prospect.id}</p></div>
            </div>

            {/* ── Inquiry Classification ── */}
            <div style={{ background: "#FDFAF8", borderRadius: 16, border: "1px solid #EDE0DA", padding: 22 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 18 }}>
                <div style={{ width: 3, height: 18, background: "linear-gradient(180deg,#5F473B,#9C7A6B)", borderRadius: 2 }} />
                <span style={{ fontSize: 13, fontWeight: 700, color: "#2D1F1A", fontFamily: "'Lora', serif" }}>Inquiry Classification</span>
              </div>

              {/* Row 1: Category + Sub Category + Business Vertical */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14 }}>

                {/* Category */}
                <div>
                  <label style={labelStyle}>Category (Area of Interest)</label>
                  <select value={category} onChange={e => handleCategoryChange(e.target.value)} style={inputStyle}>
                    <option value="">Select Category</option>
                    {Object.keys(CATEGORY_MAP).map(c => <option key={c}>{c}</option>)}
                  </select>
                </div>

                {/* Sub Category */}
                <div>
                  <label style={labelStyle}>Sub Category</label>
                  <select value={subCategory} onChange={e => setSubCategory(e.target.value)} disabled={!category}
                    style={{ ...inputStyle, opacity: category ? 1 : 0.5, cursor: category ? "pointer" : "not-allowed" }}>
                    <option value="">Select Sub Category</option>
                    {category && CATEGORY_MAP[category].map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>

                {/* ── Business Vertical (NEW) ── */}
                <div>
                  <label style={labelStyle}>
                    Business Vertical
                    {/* Auto-set indicator */}
                    {category && businessVertical === VERTICAL_MAP[category] && (
                      <span style={{ marginLeft: 6, fontSize: 9, background: "#EDE9FE", color: "#4C1D95", padding: "1px 6px", borderRadius: 8, fontWeight: 700, letterSpacing: "0.05em" }}>AUTO</span>
                    )}
                  </label>
                  <select
                    value={businessVertical}
                    onChange={e => setBusinessVertical(e.target.value)}
                    style={inputStyle}
                  >
                    <option value="">Select Vertical</option>
                    {ALL_VERTICALS.map(v => (
                      <option key={v} value={v}>{v}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Info chip */}
              {(category || businessVertical) && (
                <div style={{ marginTop: 12, padding: "8px 14px", borderRadius: 8, background: "#F0E8E3", border: "1px solid #D9C9C2", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <div style={{ color: "#5F473B" }}><Icon.Tag /></div>
                  <span style={{ fontSize: 11, color: "#5F473B", fontWeight: 600 }}>
                    {category && <>Category: <strong>{category}</strong>{subCategory ? ` → ${subCategory}` : ""}</>}
                    {category && businessVertical && <span style={{ color: "#B89E95", margin: "0 6px" }}>|</span>}
                    {businessVertical && <>Business Vertical: <strong>{businessVertical}</strong></>}
                  </span>
                  {/* Show if vertical was manually changed from auto */}
                  {category && businessVertical && businessVertical !== VERTICAL_MAP[category] && (
                    <span style={{ fontSize: 9, background: "#FEF9C3", color: "#854D0E", padding: "1px 7px", borderRadius: 8, fontWeight: 700, letterSpacing: "0.05em", marginLeft: "auto" }}>MANUALLY CHANGED</span>
                  )}
                </div>
              )}
            </div>

            {/* Internal Working */}
            <div style={{ background: "#FDFAF8", borderRadius: 16, border: "1px solid #EDE0DA", padding: 22 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 18 }}>
                <div style={{ width: 3, height: 18, background: "linear-gradient(180deg,#5F473B,#9C7A6B)", borderRadius: 2 }} />
                <span style={{ fontSize: 13, fontWeight: 700, color: "#2D1F1A", fontFamily: "'Lora', serif" }}>Internal Working</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 }}>
                <div>
                  <label style={labelStyle}>Call Outcome</label>
                  <select value={callOutcome} onChange={e => setCallOutcome(e.target.value)} style={inputStyle}>
                    <option value="">Select Outcome</option>
                    <option>Interested</option><option>Not Interested</option><option>Call Back Later</option><option>No Response</option><option>Meeting Scheduled</option>
                  </select>
                </div>
                {/* <div>
                  <label style={labelStyle}>Follow-up Date</label>
                  <input type="date" style={inputStyle} />
                </div> */}
              </div>
              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>Executive Remarks</label>
                <textarea value={remarks} onChange={e => setRemarks(e.target.value)} placeholder="Add your remarks here…" rows={3} style={{ ...inputStyle, resize: "none", lineHeight: 1.6 }} />
              </div>
              <button onClick={saveUpdate} disabled={!callOutcome && !remarks}
                style={{ background: callOutcome || remarks ? "linear-gradient(135deg,#5F473B,#7A5C4F)" : "#D9C9C2", color: "#fff", border: "none", padding: "9px 20px", borderRadius: 10, fontSize: 12, fontWeight: 600, cursor: callOutcome || remarks ? "pointer" : "not-allowed", boxShadow: callOutcome || remarks ? "0 4px 12px rgba(95,71,59,0.25)" : "none", fontFamily: "inherit", transition: "all .2s" }}>
                Save Update
              </button>
            </div>
          </div>

          {/* ── RIGHT ── */}
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <OwnedByCard owner={owner} onReassign={() => setShowReassign(true)} />

            {/* Inquiry Meta */}
            <div style={{ background: "#FDFAF8", borderRadius: 16, border: "1px solid #EDE0DA", padding: 20 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
                <div style={{ width: 3, height: 18, background: "linear-gradient(180deg,#5F473B,#9C7A6B)", borderRadius: 2 }} />
                <span style={{ fontSize: 13, fontWeight: 700, color: "#2D1F1A", fontFamily: "'Lora', serif" }}>Inquiry Details</span>
              </div>
              {[
                { label: "Source",           value: prospect.source },
                { label: "Area",             value: prospect.area },
                { label: "Business Vertical",value: businessVertical || "—" },
                { label: "Created",          value: prospect.created },
                { label: "Last Activity",    value: prospect.lastActivity },
                { label: "Inquiry ID",       value: prospect.id },
              ].map(row => (
                <div key={row.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: "1px solid #EDE0DA" }}>
                  <span style={{ fontSize: 11, color: "#A8887A", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>{row.label}</span>
                  <span style={{ fontSize: 12, fontWeight: 600, color: row.label === "Business Vertical" && businessVertical ? "#4C1D95" : "#5F473B" }}>{row.value}</span>
                </div>
              ))}
            </div>

            {/* Activity History */}
            <div style={{ background: "#FDFAF8", borderRadius: 16, border: "1px solid #EDE0DA", padding: 20 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
                <div style={{ width: 3, height: 18, background: "linear-gradient(180deg,#5F473B,#9C7A6B)", borderRadius: 2 }} />
                <span style={{ fontSize: 13, fontWeight: 700, color: "#2D1F1A", fontFamily: "'Lora', serif" }}>Activity History</span>
              </div>
              <div className="activity-scroll" style={{ maxHeight: 320, overflowY: "auto", paddingRight: 4 }}>
                {activity.map((a, i) => (
                  <div key={i} style={{ display: "flex", gap: 10 }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                      <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#5F473B", flexShrink: 0, marginTop: 4 }} />
                      {i < activity.length - 1 && <div style={{ width: 1, flex: 1, background: "#EDE0DA", marginTop: 4 }} />}
                    </div>
                    <div style={{ paddingBottom: 14, flex: 1 }}>
                      <p style={{ fontSize: 12, fontWeight: 600, color: "#2D1F1A" }}>{a.title}</p>
                      <p style={{ fontSize: 10, color: "#B89E95", marginTop: 2 }}>{a.sub}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
