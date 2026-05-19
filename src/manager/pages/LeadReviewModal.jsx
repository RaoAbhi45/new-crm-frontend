import { useState, useRef, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getLeadDetails, submitApprovalDecision } from "../../bde/services/leadApi";
import { getBdeUsers } from "../../services/userApi";
import { getTimeline, addNote as apiAddNote } from "../../bde/services/communicationApi";
import {
  Check, X, ChevronLeft, Upload, Paperclip, User, Building2,
  Briefcase, Clock, FileText, AlertCircle,
  Search, CheckCircle, XCircle, Star, MessageSquare,
  Download, Eye, UserCheck, Edit3, Lock, Tag, ArrowRight,
  Phone, Mail, Globe, MapPin, ShieldCheck, TrendingUp, Award
} from "lucide-react";

/* ─── mapLead: normalize API response to component shape ────────────────── */
function mapLead(raw) {
  const d = raw?.data || raw || {};
  const org = d.organization || {};
  const poc = d.pointOfContact || {};
  const sig = d.authorizedSignatory || {};
  const submitter = d.submittedBy || d.assignedTo || {};
  return {
    id:                  d.id || d.leadId || "",
    reqNo:               d.reqNo || d.id || "",
    salesOwner:          d.salesOwner || submitter.name || "",
    firstName:           d.firstName || d.prospect?.firstName || "",
    lastName:            d.lastName  || d.prospect?.lastName  || "",
    email:               d.email     || d.prospect?.email     || "",
    phone:               d.phone     || d.prospect?.phone     || "",
    stage:               d.stage     || d.stageName           || "Lead Created",
    category:            d.category  || d.areaOfInterest      || "",
    businessvertical:    d.businessVertical || d.bv            || "",
    subCategory:         d.subCategory                        || "",
    leadSource:          d.leadSource || d.source             || "",
    businessUnit:        d.businessUnit                       || "",
    description:         d.description || d.remarks           || "",
    competitorInvolved:  !!d.competitorInvolved,
    competitorName:      d.competitorName                     || "",
    organizationName:    org.name     || d.organizationName   || "",
    organizationType:    org.type     || d.organizationType   || "",
    organizationAddress: org.address  || d.organizationAddress|| "",
    url:                 org.website  || d.url                || "",
    businessArea:        org.areaOfBusiness || d.areaOfBusiness || "",
    pocName:             poc.name     || d.pocName            || "",
    pocDesignation:      poc.designation || d.pocDesignation  || "",
    pocEmail:            poc.email    || d.pocEmail           || "",
    pocPhone:            poc.phone    || d.pocPhone           || "",
    cin:                 org.cin      || d.cin                || "",
    pan:                 org.panTan   || d.pan                || "",
    gst:                 org.gst      || d.gst                || "",
    organizationRating:  org.rating   || d.organizationRating || 0,
    competitorToCW:      d.competitorToCW || "",
    industry:            org.industry || d.industry           || "",
    authorizedName:      sig.name     || d.authorizedName     || "",
    authorizedDesignation: sig.designation || d.authorizedDesignation || "",
    authorizedPhone:     sig.phone    || d.authorizedPhone    || "",
    authorizedEmail:     sig.email    || d.authorizedEmail    || "",
    title:               d.title || `${d.firstName || ""} ${d.lastName || ""}`.trim() || d.reqNo || "",
    company:             org.name     || d.organizationName   || "",
    partner:             d.partner                            || "",
    submittedBy:         submitter.name || d.submittedByName  || "",
    submitterAvatar:     (submitter.name || "BDE").substring(0, 2).toUpperCase(),
    status:              d.status     || d.statusName         || "New",
  };
}

const BDE_COLORS = ["bg-blue-600","bg-violet-600","bg-teal-600","bg-rose-600","bg-amber-500","bg-emerald-600","bg-indigo-500","bg-pink-500"];

const avatarColors = {
  AM: "bg-blue-600",   PS: "bg-violet-600", RK: "bg-teal-600",
  AS: "bg-rose-600",   DM: "bg-blue-500",   EW: "bg-amber-500",
  JW: "bg-emerald-600", MG: "bg-slate-600",
};

const VERTICAL_CONFIG = {
  CEA:  { bg: "bg-blue-50",   border: "border-blue-200",   text: "text-blue-700",   dot: "bg-blue-500",   label: "Training" },
  CES:  { bg: "bg-purple-50", border: "border-purple-200", text: "text-purple-700", dot: "bg-purple-500", label: "Services" },
  CEC:  { bg: "bg-teal-50",   border: "border-teal-200",   text: "text-teal-700",   dot: "bg-teal-500",   label: "Consulting" },
  CEPP: { bg: "bg-orange-50", border: "border-orange-200", text: "text-orange-700", dot: "bg-orange-500", label: "Partnership" },
};

/* ─── FIELD DISPLAY ─────────────────────────────────────────────────────── */
const Field = ({ label, value, green, mono, icon: Icon, fullWidth }) => (
  <div className={fullWidth ? "col-span-2" : ""}>
    <p className="text-[10px] font-bold text-black uppercase tracking-widest mb-1.5 flex items-center gap-1">
      {Icon && <Icon size={10} className="text-black" />}{label}
    </p>
    <div className={`rounded-xl border px-3.5 py-2.5 text-sm transition-all ${
      value
        ? green
          ? "bg-emerald-50 border-emerald-200 text-emerald-700 font-bold"
          : mono
          ? "bg-slate-50 border-slate-200 font-mono text-slate-700"
          : "bg-white border-slate-200 text-slate-800"
        : "bg-slate-50 border-slate-100 text-slate-300 italic text-xs"
    }`}>
      {value || "Not provided"}
    </div>
  </div>
);

/* ─── SECTION CARD ──────────────────────────────────────────────────────── */
const SectionCard = ({ title, icon: Icon, children, badge }) => (
  <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
    <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
      <div className="flex items-center gap-2.5">
        {Icon && <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center shadow-sm">
          <Icon size={13} className="text-slate-500" />
        </div>}
        <span className="text-sm font-bold text-slate-700">{title}</span>
      </div>
      {badge}
    </div>
    <div className="p-5">{children}</div>
  </div>
);

/* ─── RATING STARS ──────────────────────────────────────────────────────── */
const RatingStars = ({ value }) => (
  <div className="flex items-center gap-1">
    {Array.from({ length: 10 }).map((_, i) => (
      <Star key={i} size={12} className={i < value ? "text-amber-400 fill-amber-400" : "text-slate-200 fill-slate-200"} />
    ))}
    <span className="text-xs font-bold text-slate-600 ml-1.5 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
      {value}/10
    </span>
  </div>
);

/* ─── VERTICAL BADGE ─────────────────────────────────────────────────────── */
const VerticalBadge = ({ code }) => {
  if (!code) return null;
  const c = VERTICAL_CONFIG[code] || { bg: "bg-gray-50", border: "border-gray-200", text: "text-gray-700", dot: "bg-gray-400", label: "" };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${c.bg} ${c.border} ${c.text}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${c.dot}`} />
      {code} · {c.label}
    </span>
  );
};

/* ─── APPROVE POPUP ─────────────────────────────────────────────────────── */
function ApprovePopup({ onConfirm, onCancel, lead = {} }) {
  const [note, setNote] = useState("");
  const [search, setSearch] = useState("");
  const [selectedBDE, setSelectedBDE] = useState(null);
  const [bdeList, setBdeList] = useState([]);

  useEffect(() => {
    getBdeUsers().then(users => setBdeList(
      users.map((u, i) => ({
        id:     u.id,
        name:   u.name || '',
        role:   u.designation || u.role || 'BDE',
        avatar: (u.name || '').trim().split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 2) || '??',
        color:  BDE_COLORS[i % BDE_COLORS.length],
        leads:  0,
      }))
    )).catch(() => {});
  }, []);

  const filtered = bdeList.filter(b =>
    b.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-[480px] overflow-hidden border border-slate-200">
        <div className="bg-gradient-to-r from-emerald-500 to-teal-500 px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center">
              <CheckCircle size={20} className="text-white" />
            </div>
            <div>
              <h3 className="font-bold text-white text-base">Approve Lead</h3>
              <p className="text-emerald-100 text-xs mt-0.5">{lead.organizationName}</p>
            </div>
          </div>
          <button onClick={onCancel} className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors">
            <X size={14} className="text-white" />
          </button>
        </div>
        <div className="p-5 max-h-[75vh] overflow-y-auto">
          <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-2xl p-4 mb-5">
            <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">AM</div>
            <div>
              <p className="font-bold text-slate-800 text-sm">{lead.organizationName}</p>
              <p className="text-xs text-black mt-0.5">{lead.pocName}, {lead.pocDesignation}</p>
              <span className="inline-block mt-1.5 bg-teal-100 text-teal-700 text-[10px] font-semibold px-2.5 py-0.5 rounded-full">{lead.category}</span>
            </div>
          </div>

          <div className="mb-5">
            <p className="text-[11px] font-bold text-black uppercase tracking-widest mb-3">
              REASSIGN TO <span className="text-slate-300 font-normal normal-case tracking-normal">(optional)</span>
            </p>
            <div className="relative mb-2.5">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-black" />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search executive..."
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-300 bg-slate-50" />
            </div>
            <div className="border border-slate-200 rounded-xl overflow-hidden max-h-[200px] overflow-y-auto">
              {filtered.map((bde, i) => (
                <button key={bde.id} onClick={() => setSelectedBDE(selectedBDE?.id === bde.id ? null : bde)}
                  className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${i < filtered.length - 1 ? "border-b border-slate-100" : ""} ${selectedBDE?.id === bde.id ? "bg-emerald-50" : "bg-white hover:bg-slate-50"}`}>
                  <div className={`w-9 h-9 rounded-full ${bde.color || "bg-slate-400"} flex items-center justify-center text-white font-bold text-xs flex-shrink-0`}>{bde.avatar}</div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-slate-800">{bde.name}</p>
                    <p className="text-xs text-black mt-0.5">{bde.role}{bde.leads ? ` · ${bde.leads} leads` : ''}</p>
                  </div>
                  {selectedBDE?.id === bde.id && <CheckCircle size={16} className="text-emerald-600 flex-shrink-0" />}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-4">
            <p className="text-[11px] font-bold text-black uppercase tracking-widest mb-2">
              APPROVAL NOTE <span className="text-black font-normal normal-case tracking-normal">(optional)</span>
            </p>
            <textarea value={note} onChange={e => setNote(e.target.value)} rows={3}
              placeholder="Add comments for the sales executive..."
              className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-emerald-300 bg-white" />
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2.5 mb-5">
            <AlertCircle size={14} className="text-amber-500 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-amber-800 leading-relaxed">Once approved, this lead moves to active pipeline and the executive is notified immediately.</p>
          </div>

          <div className="flex gap-3">
            <button onClick={onCancel} className="flex-1 py-3 text-sm font-semibold border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-50 transition-colors">Cancel</button>
            <button onClick={() => onConfirm(note, selectedBDE)}
              className="flex-1 py-3 text-sm font-bold bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2">
              <CheckCircle size={15} /> Approve Lead
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── DROP POPUP ────────────────────────────────────────────────────────── */
function DropPopup({ onConfirm, onCancel }) {
  const [reason, setReason] = useState("");
  const [selected, setSelected] = useState("");
  const reasons = ["Duplicate lead", "Client not interested", "Out of scope", "Budget constraints", "Other"];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
        <div className="bg-gradient-to-r from-rose-500 to-red-600 px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center"><XCircle size={20} className="text-white" /></div>
            <div><h3 className="font-bold text-white text-base">Drop Lead</h3><p className="text-red-100 text-xs mt-0.5">This action cannot be undone</p></div>
          </div>
          <button onClick={onCancel} className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center hover:bg-white/30 transition-colors"><X size={14} className="text-white" /></button>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-bold text-black uppercase tracking-widest mb-3">Reason for dropping</p>
          <div className="flex flex-wrap gap-2 mb-4">
            {reasons.map(r => (
              <button key={r} onClick={() => setSelected(r)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${selected === r ? "border-rose-400 bg-rose-50 text-rose-700" : "border-slate-200 text-slate-600 hover:border-slate-300"}`}>{r}</button>
            ))}
          </div>
          <textarea value={reason} onChange={e => setReason(e.target.value)} rows={3}
            placeholder="Additional comments (optional)..."
            className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-rose-300 bg-white mb-4" />
          <div className="flex gap-3">
            <button onClick={onCancel} className="flex-1 py-3 text-sm font-semibold border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-50">Cancel</button>
            <button onClick={() => onConfirm(selected || reason)}
              className="flex-1 py-3 text-sm font-bold bg-rose-600 text-white rounded-xl hover:bg-rose-700 flex items-center justify-center gap-2">
              <XCircle size={15} /> Confirm Drop
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── TOAST ─────────────────────────────────────────────────────────────── */
function Toast({ message, type, onClose }) {
  const config = {
    success: { bg: "bg-emerald-600", Icon: CheckCircle },
    error:   { bg: "bg-rose-600",    Icon: XCircle },
    info:    { bg: "bg-blue-600",    Icon: UserCheck },
  };
  const { bg, Icon } = config[type] || config.info;
  return (
    <div className={`fixed top-6 right-6 z-[60] flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-xl text-sm font-semibold text-white ${bg} animate-pulse`}>
      <Icon size={15} />{message}
      <button onClick={onClose} className="ml-1 opacity-70 hover:opacity-100"><X size={13} /></button>
    </div>
  );
}

/* ─── SEND BACK POPUP ────────────────────────────────────────────────────── */
function SendBackPopup({ onConfirm, onCancel }) {
  const [reason, setReason] = useState("");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
        <div className="bg-gradient-to-r from-amber-400 to-orange-500 px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center"><ArrowRight size={20} className="text-white" /></div>
            <div><h3 className="font-bold text-white text-base">Send Back to BDE</h3><p className="text-amber-100 text-xs mt-0.5">Request more information</p></div>
          </div>
          <button onClick={onCancel} className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center"><X size={14} className="text-white" /></button>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-bold text-black uppercase tracking-widest mb-2">Reason / Instructions *</p>
          <textarea value={reason} onChange={e => setReason(e.target.value)} rows={4}
            placeholder="Explain what needs to be corrected or added..."
            className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-amber-300 bg-white mb-4" />
          <div className="flex gap-3">
            <button onClick={onCancel} className="flex-1 py-3 text-sm font-semibold border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-50">Cancel</button>
            <button onClick={() => { if (!reason.trim()) return alert("Please provide a reason."); onConfirm(reason); }}
              className="flex-1 py-3 text-sm font-bold bg-amber-500 text-white rounded-xl hover:bg-amber-600 flex items-center justify-center gap-2">
              <ArrowRight size={15} /> Send Back
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── MAIN COMPONENT ────────────────────────────────────────────────────── */
export default function LeadReviewPage() {
  const { id }                        = useParams();
  const navigate                      = useNavigate();
  const [leadData, setLeadData]       = useState(null);
  const [loading, setLoading]         = useState(true);
  const [fetchError, setFetchError]   = useState("");
  const [status, setStatus]           = useState("pending");
  const [managerNote, setManagerNote] = useState("");
  const [showApprove, setShowApprove] = useState(false);
  const [showDrop, setShowDrop]       = useState(false);
  const [showSendBack, setShowSendBack] = useState(false);
  const [reassignedTo, setReassignedTo] = useState(null);
  const [toast, setToast]             = useState(null);
  const [stage, setStage]             = useState("Lead Created");
  const [activeTab, setActiveTab]     = useState("overview");
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!id) { setLoading(false); return; }
    getLeadDetails(id)
      .then(raw => {
        const mapped = mapLead(raw);
        setLeadData(mapped);
        if (mapped.stage) setStage(mapped.stage);
        // Load communication timeline
        const leadId = mapped.id || id;
        return getTimeline(leadId);
      })
      .then(res => {
        const activities = res?.activities || [];
        const fmtTime = (iso) => iso ? new Date(iso).toLocaleString("en-IN") : "—";
        setNotes(activities.map(a => ({
          id:     a.id,
          author: a.createdByUserId || "Team Member",
          avatar: String(a.createdByUserId || "TM").slice(0, 2).toUpperCase(),
          time:   fmtTime(a.createdAt),
          text:   a.content || a.summary || "",
        })));
      })
      .catch(err => {
        if (err.message?.includes("Failed to load")) setFetchError(err.message);
      })
      .finally(() => setLoading(false));
  }, [id]);

  // shorthand so all template references stay the same
  const lead = leadData || {};

  const [uploadedFiles, setUploadedFiles] = useState([
    { id: 1, name: "TechNova_RFP_2024.pdf",    size: "2.3 MB",  uploadedBy: "Alex Mercer",   type: "PDF" },
    { id: 2, name: "Org_Structure_Chart.docx",  size: "890 KB",  uploadedBy: "Alex Mercer",   type: "DOCX" },
    { id: 3, name: "Budget_Proposal_Q4.xlsx",   size: "1.1 MB",  uploadedBy: "Alex Mercer",   type: "XLSX" },
  ]);

  const [notes, setNotes] = useState([]);
  const [newNote, setNewNote] = useState("");

  const STAGES = ["At Risk", "Commit", "Won", "Lost"];
  const stageColors = {
    "Lead Created": "bg-sky-100 text-sky-700 border-sky-300",
    "At Risk":  "bg-amber-100 text-amber-700 border-amber-300",
    "Commit":   "bg-violet-100 text-violet-700 border-violet-300",
    "Won":      "bg-emerald-100 text-emerald-700 border-emerald-300",
    "Lost":     "bg-red-100 text-red-600 border-red-300",
    "Dropped":  "bg-slate-100 text-slate-600 border-slate-300",
  };

  const showToast = (msg, type) => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files);
    const newFiles = files.map((f, i) => ({
      id: Date.now() + i, name: f.name,
      size: (f.size / 1024 / 1024).toFixed(1) + " MB",
      uploadedBy: "Manager (You)", type: f.name.split(".").pop().toUpperCase(),
    }));
    setUploadedFiles(prev => [...prev, ...newFiles]);
    showToast("File uploaded successfully", "success");
  };

  const addNote = () => {
    if (!newNote.trim()) return;
    const text = newNote.trim();
    setNotes(prev => [...prev, { id: Date.now(), author: "Manager (You)", avatar: "MG", time: "Just now", text }]);
    setNewNote("");
    const leadId = lead.id || id;
    if (leadId) apiAddNote(leadId, text).catch(() => {});
  };

  const handleApprove = async (note, bde) => {
    try {
      await submitApprovalDecision(lead.id || id, "APPROVED", note || "");
      setStatus("approved");
      setShowApprove(false);
      if (note) setManagerNote(note);
      if (bde) setReassignedTo(bde);
      showToast(bde ? `Lead approved & assigned to ${bde.name}` : "Lead approved successfully!", "success");
    } catch (err) {
      showToast(err.message || "Approval failed", "error");
      setShowApprove(false);
    }
  };

  const handleDrop = async (reason) => {
    try {
      await submitApprovalDecision(lead.id || id, "DROPPED", reason || "");
      setStatus("dropped");
      setShowDrop(false);
      showToast("Lead dropped", "error");
    } catch (err) {
      showToast(err.message || "Drop failed", "error");
      setShowDrop(false);
    }
  };

  const handleSendBack = async (reason) => {
    try {
      await submitApprovalDecision(lead.id || id, "SENT_BACK", reason || "");
      setStatus("sent_back");
      setShowSendBack(false);
      showToast("Lead sent back to BDE", "info");
    } catch (err) {
      showToast(err.message || "Send back failed", "error");
      setShowSendBack(false);
    }
  };

  const extColors = {
    PDF: "bg-red-100 text-red-600 border-red-200",
    DOC: "bg-blue-100 text-blue-600 border-blue-200",
    DOCX: "bg-blue-100 text-blue-600 border-blue-200",
    XLS: "bg-emerald-100 text-emerald-600 border-emerald-200",
    XLSX: "bg-emerald-100 text-emerald-600 border-emerald-200",
  };

  const tabs = [
    { id: "overview",      label: "Lead Overview" },
    { id: "organization",  label: "Organization" },
    { id: "attachments",   label: "Attachments" },
    { id: "notes",         label: "Notes" },
  ];

  return (
    <>
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      {showApprove  && <ApprovePopup  onConfirm={handleApprove}  onCancel={() => setShowApprove(false)} lead={lead} />}
      {showDrop     && <DropPopup     onConfirm={handleDrop}     onCancel={() => setShowDrop(false)} />}
      {showSendBack && <SendBackPopup onConfirm={handleSendBack} onCancel={() => setShowSendBack(false)} />}

      <div className="bg-slate-50 min-h-screen" style={{ fontFamily: "'DM Sans', sans-serif" }}>
        <link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700;9..40,800&display=swap" rel="stylesheet" />
        {loading && (
          <div className="flex items-center justify-center min-h-screen">
            <div className="text-slate-500 text-sm animate-pulse">Loading lead...</div>
          </div>
        )}
        {!loading && fetchError && (
          <div className="flex flex-col items-center justify-center min-h-screen gap-3">
            <AlertCircle size={28} className="text-red-400" />
            <p className="text-red-600 font-semibold">{fetchError}</p>
            <button onClick={() => navigate(-1)} className="text-sm text-slate-500 underline">Go back</button>
          </div>
        )}
        {!loading && !fetchError && (<>

        {/* ── TOP BAR ── */}
        <div className="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between sticky top-0 z-30 shadow-sm">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate(-1)} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 transition-colors font-medium">
              <ChevronLeft size={16} /> Back to Leads
            </button>
            <span className="text-slate-300">|</span>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-800">{lead.title}</span>
              <span className="text-xs font-semibold bg-amber-100 text-amber-700 px-2.5 py-0.5 rounded-full border border-amber-200">{lead.status}</span>
              <span className="text-xs font-mono text-black bg-slate-100 px-2 py-0.5 rounded-full">{lead.reqNo}</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {status === "approved" && (
              <div className="flex items-center gap-1.5 text-emerald-700 font-semibold text-xs bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
                <CheckCircle size={13} /> Approved
              </div>
            )}
            {status === "dropped" && (
              <div className="flex items-center gap-1.5 text-rose-700 font-semibold text-xs bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-full">
                <XCircle size={13} /> Dropped
              </div>
            )}
            {status === "sent_back" && (
              <div className="flex items-center gap-1.5 text-amber-700 font-semibold text-xs bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-full">
                <ArrowRight size={13} /> Sent Back
              </div>
            )}
            {reassignedTo && (
              <div className="flex items-center gap-1.5 text-violet-700 text-xs bg-violet-50 border border-violet-200 px-3 py-1.5 rounded-full font-semibold">
                <UserCheck size={13} /> Assigned to {reassignedTo.name}
              </div>
            )}
          </div>
        </div>

        {/* ── HEADER ── */}
        <div className="px-6 py-5 bg-white border-b border-slate-100">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 mb-2 flex-wrap">
                <h1 className="text-xl font-bold text-slate-900">{lead.title}</h1>
                <VerticalBadge code={lead.businessvertical} />
                <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${stageColors[stage] || stageColors["Lead Created"]}`}>{stage}</span>
              </div>
              <div className="flex flex-wrap items-center gap-5 text-sm text-slate-500">
                <span className="flex items-center gap-1.5"><Building2 size={13} className="text-black" />{lead.company}</span>
                <span className="flex items-center gap-1.5"><Briefcase size={13} className="text-black" />{lead.partner}</span>
                <span className="flex items-center gap-1.5"><Clock size={13} className="text-black" />Submitted 2 hours ago</span>
                <span className="flex items-center gap-1.5 font-semibold text-emerald-600"><TrendingUp size={13} />{lead.estimatedValue}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2.5 flex-shrink-0">
              <div className={`w-10 h-10 rounded-full ${avatarColors[lead.submitterAvatar] || "bg-slate-400"} flex items-center justify-center text-white text-xs font-bold`}>
                {lead.submitterAvatar}
              </div>
              <div>
                <p className="text-xs text-black">Submitted by</p>
                <p className="text-sm font-bold text-black">{lead.submittedBy}</p>
                <p className="text-xs text-black">Sales Executive</p>
              </div>
            </div>
          </div>

          {/* Stats Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
            {[
              { label: "Category",    value: lead.category,       icon: Tag },
              { label: "Sub-Category", value: lead.subCategory,   icon: FileText },
              { label: "Lead Source",  value: lead.leadSource,    icon: Briefcase },
              // { label: "Close Date",   value: lead.expectedClose, icon: Clock },
            ].map(item => (
              <div key={item.label} className="bg-slate-50 border border-slate-100 rounded-xl px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 mb-1">
                  <item.icon size={10} className="text-black" />
                  <p className="text-[10px] font-bold text-black uppercase tracking-widest">{item.label}</p>
                </div>
                <p className="text-sm font-semibold text-black truncate">{item.value || "—"}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── TABS ── */}
        <div className="bg-white border-b border-slate-200 px-6">
          <div className="flex gap-1 overflow-x-auto">
            {tabs.map(tab => (
              <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-3 text-sm font-semibold border-b-2 whitespace-nowrap transition-colors ${
                  activeTab === tab.id
                    ? "border-slate-900 text-slate-900"
                    : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
                }`}>
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* ── BODY ── */}
        <div className="px-6 py-6 grid grid-cols-1 xl:grid-cols-3 gap-6">

          {/* ── LEFT / MAIN CONTENT ── */}
          <div className="xl:col-span-2 space-y-5">

            {/* ═══ TAB: LEAD OVERVIEW ═══ */}
            {activeTab === "overview" && (
              <>
                <SectionCard title="Lead / Inquiry Details" icon={FileText}>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Field label="Req. No"         value={lead.reqNo}          mono />
                    <Field label="Sales Owner"      value={lead.salesOwner} />
                    <Field label="First Name"       value={lead.firstName} />
                    <Field label="Last Name"        value={lead.lastName} />
                    <Field label="Email"            value={lead.email}          icon={Mail} />
                    <Field label="Phone No."        value={lead.phone}          icon={Phone} />
                    <Field label="Stage"            value={lead.stage} />
                    <Field label="Category"         value={lead.category} />
                    <div>
                      <p className="text-[10px] font-bold text-black uppercase tracking-widest mb-1.5">Business Vertical</p>
                      <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 flex items-center gap-2">
                        <VerticalBadge code={lead.businessvertical} />
                      </div>
                    </div>
                    <Field label="Sub-Category"     value={lead.subCategory} />
                    <Field label="Lead Source"      value={lead.leadSource} />
                    <Field label="Business Unit"    value={lead.businessUnit} />
                    {/* <Field label="Estimated Value"  value={lead.estimatedValue} green />
                    <Field label="Expected Close"   value={lead.expectedClose} /> */}
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100">
                    <p className="text-[10px] font-bold text-black uppercase tracking-widest mb-2">Requirements Description</p>
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm text-black leading-relaxed">
                      {lead.description}
                    </div>
                  </div>

                  {lead.competitorInvolved && (
                    <div className="mt-4 flex items-center gap-3 p-3 bg-red-50 border border-red-200 rounded-xl">
                      <AlertCircle size={15} className="text-red-500 flex-shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-red-700">Competitor Involvement</p>
                        <p className="text-xs text-red-600 mt-0.5">{lead.competitorName}</p>
                      </div>
                    </div>
                  )}
                </SectionCard>
              </>
            )}

            {/* ═══ TAB: ORGANIZATION ═══ */}
            {activeTab === "organization" && (
              <>
                <SectionCard title="Client Organization Details" icon={Building2}>
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Field label="Organization Name"    value={lead.organizationName}    icon={Building2} />
                      <Field label="Organization Type"    value={lead.organizationType} />
                      <Field label="Organization Address" value={lead.organizationAddress} icon={MapPin} fullWidth />
                      <Field label="Website URL"          value={lead.url}                 icon={Globe} />
                      <Field label="Area of Business"     value={lead.businessArea} />
                    </div>

                    <div className="pt-4 border-t border-slate-100">
                      <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                        <User size={11} /> POC Details
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Field label="POC Name"        value={lead.pocName} />
                        <Field label="POC Designation" value={lead.pocDesignation} />
                        <Field label="POC Email"        value={lead.pocEmail}       icon={Mail} />
                        <Field label="POC Phone No."    value={lead.pocPhone}       icon={Phone} />
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-100">
                      <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                        <ShieldCheck size={11} /> Compliance Information
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <Field label="CIN"      value={lead.cin}  mono />
                        <Field label="PAN / TAN" value={lead.pan}  mono />
                        <Field label="GST Number" value={lead.gst}  mono />
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-100">
                      <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                        <Award size={11} /> Authorized Signatory
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Field label="Auth. Sig. Name"        value={lead.authorizedName} />
                        <Field label="Designation"            value={lead.authorizedDesignation} />
                        <Field label="Phone"                  value={lead.authorizedPhone} icon={Phone} />
                        <Field label="Email"                  value={lead.authorizedEmail} icon={Mail} />
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-100 space-y-4">
                      <div>
                        <p className="text-[10px] font-bold text-black uppercase tracking-widest mb-2">Organization Rating</p>
                        <RatingStars value={lead.organizationRating} />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* <Field label="Annual Revenue Range" value={lead.revenue} /> */}
                        <Field label="Industry"             value={lead.industry} />
                        <Field label="Competitor to CW"     value={lead.competitorToCW} />
                        <Field label="Area of Business"     value={lead.businessArea} />
                      </div>
                    </div>
                  </div>
                </SectionCard>
              </>
            )}

            {/* ═══ TAB: ATTACHMENTS ═══ */}
            {activeTab === "attachments" && (
              <SectionCard title="Attachments & Documents" icon={Paperclip}>
                <div className="space-y-3 mb-4">
                  {uploadedFiles.map(file => (
                    <div key={file.id} className="flex items-center gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl hover:border-slate-300 transition-colors">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold border flex-shrink-0 ${extColors[file.type] || "bg-slate-100 text-slate-600 border-slate-200"}`}>
                        {file.type}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-black truncate">{file.name}</p>
                        <p className="text-xs text-black mt-0.5">{file.size} · Uploaded by {file.uploadedBy}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-200 text-black transition-colors"><Eye size={13} /></button>
                        <button className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-200 text-black transition-colors"><Download size={13} /></button>
                      </div>
                    </div>
                  ))}
                </div>
                <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFileUpload} />
                <button onClick={() => fileInputRef.current?.click()}
                  className="w-full border-2 border-dashed border-slate-200 rounded-xl py-4 text-sm text-black hover:border-slate-300 hover:text-slate-600 hover:bg-slate-50 transition-all flex items-center justify-center gap-2 font-medium">
                  <Upload size={14} /> Upload Manager Attachment
                </button>
              </SectionCard>
            )}

            {/* ═══ TAB: NOTES ═══ */}
            {activeTab === "notes" && (
              <SectionCard title="Notes & Activity Log" icon={MessageSquare}>
                <div className="space-y-4 mb-5">
                  {notes.map(note => (
                    <div key={note.id} className="flex gap-3">
                      <div className={`w-8 h-8 rounded-full flex-shrink-0 ${avatarColors[note.avatar] || "bg-slate-400"} flex items-center justify-center text-white text-xs font-bold`}>
                        {note.avatar}
                      </div>
                      <div className="flex-1 bg-slate-50 border border-slate-100 rounded-xl px-4 py-3">
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="text-xs font-bold text-slate-700">{note.author}</span>
                          <span className="text-xs text-black">{note.time}</span>
                        </div>
                        <p className="text-sm text-slate-700 leading-relaxed">{note.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex gap-3">
                  <div className={`w-9 h-9 rounded-full ${avatarColors.MG} flex-shrink-0 flex items-center justify-center text-white text-xs font-bold mt-0.5`}>MG</div>
                  <div className="flex-1">
                    <textarea value={newNote} onChange={e => setNewNote(e.target.value)} rows={3}
                      placeholder="Add a manager note..."
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-slate-300 bg-white" />
                    <button onClick={addNote}
                      className="mt-2 px-5 py-2 bg-slate-800 text-white text-xs font-bold rounded-xl hover:bg-slate-900 transition-colors">
                      Add Note
                    </button>
                  </div>
                </div>
              </SectionCard>
            )}
          </div>

          {/* ── RIGHT SIDEBAR ── */}
          <div className="space-y-5 xl:sticky xl:top-20 xl:self-start">

            {/* Update Stage */}
            <SectionCard title="Update Stage" icon={Edit3}>
              <div className="grid grid-cols-2 gap-2 mb-2">
                {STAGES.map(s => (
                  <button key={s} onClick={() => setStage(s)}
                    className={`py-2.5 text-xs font-bold rounded-xl border transition-all ${
                      stage === s ? stageColors[s] + " shadow-sm" : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}>{s}</button>
                ))}
              </div>
              <button onClick={() => { setStage("Dropped"); setShowDrop(true); }}
                className="w-full py-2.5 text-xs font-bold border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-50 flex items-center justify-center gap-2 transition-colors">
                <XCircle size={12} /> Mark Dropped
              </button>
              <button className="w-full mt-2 py-2.5 text-xs font-bold bg-slate-800 text-white rounded-xl hover:bg-slate-900 flex items-center justify-center gap-2 transition-colors">
                <Lock size={12} /> Mark Closed
              </button>
            </SectionCard>

            {/* Manager Review */}
            <SectionCard title="Manager Review" icon={User}
              badge={
                <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                  status === "approved" ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                  : status === "dropped" ? "bg-rose-100 text-rose-700 border-rose-200"
                  : status === "sent_back" ? "bg-amber-100 text-amber-700 border-amber-200"
                  : "bg-amber-50 text-amber-600 border-amber-200"
                }`}>
                  {status === "approved" ? "Approved" : status === "dropped" ? "Dropped" : status === "sent_back" ? "Sent Back" : "Pending"}
                </span>
              }>

              <div className="mb-4">
                <p className="text-[10px] font-bold text-black uppercase tracking-widest mb-1.5">
                  Review Note <span className="text-black font-normal normal-case tracking-normal">(for send back)</span>
                </p>
                <textarea placeholder="Add review comments..." value={managerNote}
                  onChange={e => setManagerNote(e.target.value)} rows={3}
                  className="w-full border border-slate-200 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 resize-none bg-white" />
              </div>

              {status === "pending" ? (
                <div className="space-y-2">
                  <button onClick={() => setShowApprove(true)}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl flex items-center justify-center gap-2 font-bold text-sm transition-colors">
                    <Check size={15} /> Approve Lead
                  </button>
                  <button onClick={() => setShowSendBack(true)}
                    className="w-full bg-amber-500 hover:bg-amber-600 text-white py-2.5 rounded-xl flex items-center justify-center gap-2 font-semibold text-sm transition-colors">
                    <ArrowRight size={13} /> Send Back to BDE
                  </button>
                  <button onClick={() => setShowDrop(true)}
                    className="w-full text-rose-500 hover:text-rose-700 py-2 text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors">
                    <X size={13} /> Drop Lead
                  </button>
                </div>
              ) : (
                <div className={`text-center py-3.5 rounded-xl font-bold text-sm ${
                  status === "approved" ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : status === "dropped" ? "bg-rose-50 text-rose-600 border border-rose-200"
                  : "bg-amber-50 text-amber-600 border border-amber-200"
                }`}>
                  {status === "approved" ? "✅ Lead Approved"
                   : status === "dropped" ? "❌ Lead Dropped"
                   : "↩️ Sent Back to BDE"}
                </div>
              )}
            </SectionCard>

            {/* Lead Summary */}
            <SectionCard title="Lead Summary" icon={FileText}>
              <div className="space-y-3">
                {[
                  // { label: "Est. Value",    value: lead.estimatedValue, green: true },
                  // { label: "Revenue Range", value: lead.revenue },
                  { label: "Industry",      value: lead.industry },
                  { label: "Org. Rating",   value: `${lead.organizationRating}/10` },
                  // { label: "Close Date",    value: lead.expectedClose },
                ].map(item => (
                  <div key={item.label} className="flex items-center justify-between py-1.5 border-b border-slate-50 last:border-0">
                    <span className="text-xs text-black font-medium">{item.label}</span>
                    <span className={`text-xs font-bold ${item.green ? "text-emerald-600" : "text-slate-700"}`}>{item.value || "—"}</span>
                  </div>
                ))}
              </div>
            </SectionCard>

            {/* Assigned To (shows after approve with BDE) */}
            {reassignedTo && (
              <SectionCard title="Lead Assignment" icon={UserCheck}>
                <div className="flex items-center gap-3 p-3 bg-violet-50 border border-violet-200 rounded-xl">
                  <div className={`w-9 h-9 rounded-full ${avatarColors[reassignedTo.avatar] || "bg-slate-400"} flex items-center justify-center text-white text-xs font-bold`}>
                    {reassignedTo.avatar}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-violet-800">{reassignedTo.name}</p>
                    <p className="text-xs text-violet-600">{reassignedTo.role} · {reassignedTo.region}</p>
                  </div>
                </div>
              </SectionCard>
            )}

            {/* Submission Activity */}
            <SectionCard title="Submission Activity" icon={Clock}>
              <div className="space-y-3">
                {[
                  { label: "Lead Submitted",  time: "2 hours ago",  color: "bg-blue-500", sub: "by Alex Mercer" },
                  { label: "Draft Created",   time: "3 hours ago",  color: "bg-slate-300", sub: "Auto" },
                  { label: "Review Started",  time: "1 hour ago",   color: "bg-amber-500", sub: "Manager View" },
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className={`w-2 h-2 rounded-full mt-2 flex-shrink-0 ${item.color}`} />
                    <div>
                      <p className="text-sm text-slate-700 font-semibold">{item.label}</p>
                      <p className="text-xs text-slate-400">{item.sub} · {item.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            </SectionCard>

      
          </div>
        </div>
        </>)}
      </div>
    </>
  );
}