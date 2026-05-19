import { useEffect, useMemo, useRef, useState, useContext } from "react";
import { useLocation, useParams, useNavigate } from "react-router-dom";
import StageStepper from "./StageStepper";
import {
  assignBDEToLead,
  getLeadDetails,
  updateLeadDetails,
  submitApprovalDecision,
  markLeadLost,
  convertLeadToOpportunity,
} from "../../bde/services/leadApi";
import { searchOrganizations } from "../../bde/services/organizationApi";
import { getBdeUsers } from "../../services/userApi";
import { AuthContext } from "../../context/AuthContext";

// ─── Constants ────────────────────────────────────────────────────────────────

const ALL_STAGES = [
  "Enquiry","Lead Created","Lead Assigned","Lead Qualified",
  "At Risk","Commit","Won","Lost","Dropped","Closed",
];

const STAGE_TO_API = {
  "Enquiry":"ENQUIRY", "Lead Created":"LEAD_CREATED", "Lead Assigned":"LEAD_ASSIGNED",
  "Lead Qualified":"LEAD_QUALIFIED", "At Risk":"AT_RISK", "Commit":"COMMIT",
  "Won":"WON", "Lost":"LOST", "Dropped":"DROPPED", "Closed":"CLOSED",
};
const API_TO_STAGE = Object.fromEntries(Object.entries(STAGE_TO_API).map(([k,v])=>[v,k]));

const APPROVED_STATUSES = new Set(["APPROVED", "LEAD_QUALIFIED", "AT_RISK", "COMMIT", "WON", "LOST"]);
const REJECTED_STATUSES = new Set(["REJECTED", "DROPPED"]);
const PENDING_STATUSES = new Set(["PENDING", "PENDING_APPROVAL", "LEAD_CREATED", "LEAD_ASSIGNED"]);

const getApiLeadStatus = (lead = {}) => lead.leadStatus || lead.status || lead.stage || "";

const getApprovalState = (lead = {}, fallback = "pending") => {
  const explicit = String(lead.approvalStatus || lead.approvalDecision || lead.approvalState || "").toUpperCase();
  const status = String(getApiLeadStatus(lead)).toUpperCase();

  if (APPROVED_STATUSES.has(explicit) || APPROVED_STATUSES.has(status) || lead.approved === true || lead.isApproved === true) return "approved";
  if (REJECTED_STATUSES.has(explicit) || REJECTED_STATUSES.has(status)) return "rejected";
  if (PENDING_STATUSES.has(explicit) || PENDING_STATUSES.has(status)) return "pending";

  return fallback;
};

// Category → Business Vertical Code mapping
const CATEGORY_TO_CODE = {
  "Training": "CEA",
  "Services": "CES",
  "Consulting": "CEC",
  "Partnership Program": "CEPP",
};

// ── Category → Sub-Category (matches image table exactly) ──
const CATEGORY_SUBCATEGORIES = {
  "Training": [
    "Walk-In / Direct",
    "College",
    "University",
    "Institution",
    "Organization",
  ],
  "Partnership Program": [
    "Franchise",
    "Partnership",
  ],
  "Services": [
    "Product Sales",
    "IT",
    "Digital Marketing",
    "Turnkey Project",
  ],
  "Consulting": [
    "Internship",
    "Placement",
  ],
};

// Sub-Category → Order/Flow mapping
const SUBCATEGORY_ORDER = {
  "Walk-In / Direct": "A",
  "College": "B",
  "University": "B",
  "Institution": "B",
  "Organization": "B",
  "Franchise": "C",
  "Partnership": "C",
  "Internship": "D",
  "Placement": "D",
  "Product Sales": "E",
  "IT": "F",
  "Digital Marketing": "G",
  "Turnkey Project": "H",
};

const CATEGORIES = Object.keys(CATEGORY_TO_CODE);

const TABS = ["Lead & Organization","Activity Timeline","Attachments"];

// ─── Style tokens ─────────────────────────────────────────────────────────────

const S = {
  section:  "overflow-hidden rounded-2xl border border-[#E8E2DD] bg-white shadow-[0_2px_12px_rgba(30,20,15,0.04)]",
  card:     "rounded-2xl border border-[#E8E2DD] bg-white shadow-[0_2px_12px_rgba(30,20,15,0.04)]",
  label:    "mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7E7068]",
  input:    "h-10 w-full rounded-xl border border-[#D9CFC8] bg-white px-3.5 text-sm text-[#2F2723] outline-none transition placeholder:text-[#B6AAA2] hover:border-[#B39B8F] focus:border-[#755949] focus:ring-4 focus:ring-[#755949]/10 disabled:bg-[#F8F5F3] disabled:text-[#9D8D84]",
  textarea: "w-full rounded-xl border border-[#D9CFC8] bg-white px-3.5 py-3 text-sm text-[#2F2723] outline-none transition placeholder:text-[#B6AAA2] hover:border-[#B39B8F] focus:border-[#755949] focus:ring-4 focus:ring-[#755949]/10",
  select:   "h-10 w-full appearance-none rounded-xl border border-[#D9CFC8] bg-white px-3.5 pr-9 text-sm text-[#2F2723] outline-none transition hover:border-[#B39B8F] focus:border-[#755949] focus:ring-4 focus:ring-[#755949]/10",
};

function cn(...c) { return c.filter(Boolean).join(" "); }

// ─── Data ─────────────────────────────────────────────────────────────────────


const blankLead = {
  reqNo:"",salesOwner:"UNASSIGNED",firstName:"",lastName:"",email:"",phone:"",
  stage:"Lead Assigned",
  areaOfInterest:"",category:"",subCategory:"",orderFlow:"",
  organizationName:"",organizationType:"",organizationAddress:"",
  url:"",businessArea:"",pocName:"",pocDesignation:"",
  pocEmail:"",pocPhone:"",cin:"",pan:"",gst:"",
  organizationRating:"",authorizedName:"",authorizedDesignation:"",
  authorizedPhone:"",authorizedEmail:"",competition:"",
  approvalStatus: "pending",
  leadTypeCode: "",
};

// ─── SVG Icons ────────────────────────────────────────────────────────────────

const Ic = {
  Check:      () => <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 10l5 5 7-7"/></svg>,
  X:          () => <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M5 5l10 10M15 5L5 15"/></svg>,
  Alert:      () => <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3L2 17h16L10 3z"/><path d="M10 9v4M10 14.5h.01"/></svg>,
  Trophy:     () => <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h8M7 3v5a3 3 0 006 0V3M5 5H3a2 2 0 000 4h2M15 5h2a2 2 0 010 4h-2M10 11v5M8 16h4"/></svg>,
  ThumbDown:  () => <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 10V3H6v7l3 6a1 1 0 001.9-.4V13h4a1 1 0 001-1.1l-.6-4A1 1 0 0014 7"/></svg>,
  Trash:      () => <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 5h14M8 5V3h4v2M6 5l1 12h6l1-12"/></svg>,
  Lock:       () => <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="9" width="12" height="9" rx="2"/><path d="M7 9V6a3 3 0 016 0v3"/></svg>,
  UserSwitch: () => <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="7" r="3"/><path d="M2 17c0-3.3 2.7-6 6-6"/><path d="M14 13l2 2 2-2M16 15v-4"/></svg>,
  Search:     () => <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="9" cy="9" r="5"/><path d="M16 16l-3-3"/></svg>,
  Back:       () => <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12.5 15 7.5 10l5-5"/></svg>,
  Commit:     () => <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="10" cy="10" r="3"/><path d="M10 1v6M10 13v6M1 10h6M13 10h6"/></svg>,
  Approve:    () => <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 12l2 2 4-4"/><path d="M5 7H3a1 1 0 00-1 1v8a1 1 0 001 1h14a1 1 0 001-1V8a1 1 0 00-1-1h-2"/><path d="M7 7V5a3 3 0 016 0v2"/></svg>,
  Eye:        () => <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 10s4-7 9-7 9 7 9 7-4 7-9 7-9-7-9-7z"/><circle cx="10" cy="10" r="3"/></svg>,
  ClipCheck:  () => <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h6a2 2 0 002-2V7a2 2 0 00-2-2h-2"/><rect x="9" y="3" width="2" height="4" rx="1"/><path d="M7 12l2 2 4-4"/></svg>,
  Reject:     () => <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h6a2 2 0 002-2V7a2 2 0 00-2-2h-2"/><rect x="9" y="3" width="2" height="4" rx="1"/><path d="M8 12l4 4M12 12l-4 4"/></svg>,
  Tag:        () => <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7l1-4h5l6 6-6 6-6-6V7z"/><circle cx="7" cy="7" r="1" fill="currentColor"/></svg>,
};

// ─── Primitives ───────────────────────────────────────────────────────────────

function Badge({ children, tone = "default" }) {
  const t = {
    default:  "border-[#E5DFDA] bg-[#F5F1EE] text-[#5E5049]",
    success:  "border-emerald-200 bg-emerald-50 text-emerald-700",
    info:     "border-sky-200 bg-sky-50 text-sky-700",
    warning:  "border-amber-200 bg-amber-50 text-amber-700",
    danger:   "border-rose-200 bg-rose-50 text-rose-700",
    primary:  "border-[#D9C8BE] bg-[#F5EFEB] text-[#755949]",
    approved: "border-emerald-300 bg-emerald-100 text-emerald-800",
    rejected: "border-rose-300 bg-rose-100 text-rose-800",
    pending:  "border-amber-200 bg-amber-50 text-amber-700",
    cea:      "border-blue-300 bg-blue-100 text-blue-800",
    ces:      "border-purple-300 bg-purple-100 text-purple-800",
    cec:      "border-teal-300 bg-teal-100 text-teal-800",
    cepp:     "border-orange-300 bg-orange-100 text-orange-800",
  };
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold", t[tone] || t.default)}>
      {children}
    </span>
  );
}

function Btn({ children, onClick, disabled = false, full = false, v = "neutral", cls = "" }) {
  const vs = {
    neutral: "border-[#D8CEC7] bg-white text-[#4D403A] hover:border-[#B7A094] hover:bg-[#F8F4F1]",
    primary: "border-[#755949] bg-[#755949] text-white hover:bg-[#654C3F]",
    soft:    "border-[#E6DEDA] bg-[#F5F1EE] text-[#5A4C45] hover:bg-[#ECE4DF]",
    success: "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100",
    danger:  "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100",
    warning: "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100",
    approve: "border-emerald-500 bg-emerald-600 text-white hover:bg-emerald-700",
    reject:  "border-rose-500 bg-rose-600 text-white hover:bg-rose-700",
  };
  return (
    <button type="button" disabled={disabled} onClick={onClick}
      className={cn("inline-flex h-10 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed",
        full ? "w-full" : "", vs[v] || vs.neutral, cls)}>
      {children}
    </button>
  );
}

const ChevronDown = () => (
  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[#9D8D84]">
    <svg viewBox="0 0 20 20" className="h-4 w-4 fill-current"><path d="M5.25 7.5 10 12.25 14.75 7.5"/></svg>
  </span>
);

function F({ label, value, onChange, type = "text", placeholder = "", disabled = false }) {
  return (
    <label className="block">
      <span className={S.label}>{label}</span>
      <input className={S.input} value={value || ""} type={type} onChange={onChange} placeholder={placeholder} disabled={disabled} />
    </label>
  );
}

function SF({ label, value, onChange, options }) {
  return (
    <label className="block">
      <span className={S.label}>{label}</span>
      <div className="relative">
        <select className={S.select} value={value || ""} onChange={onChange}>
          <option value="">Select</option>
          {options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
        <ChevronDown />
      </div>
    </label>
  );
}

function TA({ label, value, onChange, placeholder = "", minH = 96 }) {
  return (
    <label className="block">
      <span className={S.label}>{label}</span>
      <textarea className={S.textarea} style={{ minHeight: minH }} value={value || ""} onChange={onChange} placeholder={placeholder} />
    </label>
  );
}

function SecHead({ title, subtitle, action }) {
  return (
    <div className="flex flex-col gap-3 border-b border-[#EEE7E2] px-5 py-4 md:flex-row md:items-center md:justify-between">
      <div>
        <h2 className="text-[14px] font-semibold text-[#2F2723]">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-[#8A7B73]">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

function TabBtn({ active, onClick, children, count }) {
  return (
    <button type="button" onClick={onClick}
      className={cn("relative inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-1 pb-3 pt-1 text-sm font-medium transition",
        active ? "border-[#755949] text-[#755949]" : "border-transparent text-[#7B6E67] hover:text-[#4E4039]")}>
      {children}
      {typeof count === "number" && (
        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold",
          active ? "bg-[#F1E9E4] text-[#755949]" : "bg-[#F4EFEC] text-[#7B6E67]")}>{count}</span>
      )}
    </button>
  );
}

function StatCard({ title, value, sub, tone }) {
  const toneCls = tone === "success" ? "text-emerald-600" : tone === "danger" ? "text-rose-600" : tone === "warning" ? "text-amber-600" : "text-[#2F2723]";
  return (
    <div className="rounded-xl border border-[#ECE4DF] bg-[#FBF8F6] p-3">
      <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#8A7B73]">{title}</p>
      <p className={cn("mt-1 text-sm font-semibold leading-tight", toneCls)}>{value || "—"}</p>
      {sub && <p className="mt-0.5 text-[10px] text-[#8A7B73]">{sub}</p>}
    </div>
  );
}

// ─── Business Vertical Badge ──────────────────────────────────────────────────

function VerticalBadge({ code }) {
  if (!code) return null;
  const colorMap = {
    "CEA":  { bg: "bg-blue-50", border: "border-blue-200", text: "text-blue-700", dot: "bg-blue-500", label: "Training" },
    "CES":  { bg: "bg-purple-50", border: "border-purple-200", text: "text-purple-700", dot: "bg-purple-500", label: "Services" },
    "CEC":  { bg: "bg-teal-50", border: "border-teal-200", text: "text-teal-700", dot: "bg-teal-500", label: "Consulting" },
    "CEPP": { bg: "bg-orange-50", border: "border-orange-200", text: "text-orange-700", dot: "bg-orange-500", label: "Partnership" },
  };
  const c = colorMap[code] || { bg:"bg-gray-50", border:"border-gray-200", text:"text-gray-700", dot:"bg-gray-400", label:"" };
  return (
    <div className={cn("flex items-center gap-2 rounded-xl border px-3.5 py-2.5", c.bg, c.border)}>
      <span className={cn("h-2 w-2 rounded-full flex-shrink-0", c.dot)} />
      <div>
        <span className={cn("text-sm font-bold tracking-wide", c.text)}>{code}</span>
        <span className={cn("ml-2 text-xs", c.text, "opacity-70")}>{c.label} Vertical</span>
      </div>
    </div>
  );
}

// ─── Modal Shell ──────────────────────────────────────────────────────────────

function Modal({ title, onClose, children, footer }) {
  useEffect(() => {
    const h = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 px-0 sm:px-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-[#E8E2DD] shadow-[0_24px_60px_rgba(30,20,15,0.2)] max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-[#EEE7E2]">
          <h2 className="text-[15px] font-semibold text-[#2F2723]">{title}</h2>
          <button type="button" onClick={onClose}
            className="h-8 w-8 flex items-center justify-center rounded-lg border border-[#DED5CF] text-[#6C5B53] hover:border-[#755949] hover:bg-[#F7F2EF] transition">
            <Ic.X />
          </button>
        </div>
        <div className="px-6 py-5 space-y-4">{children}</div>
        {footer && <div className="px-6 pb-6 pt-4 border-t border-[#EEE7E2]">{footer}</div>}
      </div>
    </div>
  );
}

function RadioG({ options, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => (
        <label key={opt} className={cn("flex items-center gap-2 px-3 py-2 rounded-xl border text-sm cursor-pointer transition select-none",
          value === opt ? "border-[#755949] bg-[#F5EFEB] text-[#755949] font-medium" : "border-[#D9CFC8] bg-white text-[#4D403A] hover:border-[#B39B8F]")}>
          <input type="radio" className="accent-[#755949] h-3.5 w-3.5" checked={value === opt} onChange={() => onChange(opt)} />
          {opt}
        </label>
      ))}
    </div>
  );
}

// ─── Confirm Action Modal ─────────────────────────────────────────────────────

const ACTION_CONFIG = {
  Won:      { title:"Mark as Won",     icon:<Ic.Trophy />,    bg:"bg-emerald-100 text-emerald-700", desc:"This deal has been successfully closed. Marking as Won updates the pipeline and notifies the team.", submitLabel:"Confirm — Mark Won",     submitCls:"bg-emerald-600 hover:bg-emerald-700 text-white" },
  Lost:     { title:"Mark as Lost",    icon:<Ic.ThumbDown />, bg:"bg-rose-100 text-rose-700",       desc:"The deal did not go through. Ensure all activities and notes have been logged before confirming.", submitLabel:"Confirm — Mark Lost",    submitCls:"bg-rose-600 hover:bg-rose-700 text-white" },
  Dropped:  { title:"Drop this Lead",  icon:<Ic.Trash />,     bg:"bg-rose-100 text-rose-700",       desc:"Dropped leads are marked inactive and removed from the active pipeline. This can be reversed by updating the stage.", submitLabel:"Confirm — Drop Lead",   submitCls:"bg-rose-600 hover:bg-rose-700 text-white" },
  Closed:   { title:"Mark as Closed",  icon:<Ic.Lock />,      bg:"bg-[#F5EFEB] text-[#755949]",    desc:"Closing marks the end of the full sales cycle. Ensure all agreements, invoices, and documents are uploaded.", submitLabel:"Confirm — Close Lead",  submitCls:"bg-[#755949] hover:bg-[#654C3F] text-white" },
  "At Risk":{ title:"Flag as At Risk", icon:<Ic.Alert />,     bg:"bg-amber-100 text-amber-700",     desc:"Flagging as At Risk signals the deal may be in jeopardy. The team will be notified.", submitLabel:"Confirm — Flag At Risk", submitCls:"bg-amber-500 hover:bg-amber-600 text-white" },
  Commit:   { title:"Mark as Commit",  icon:<Ic.Commit />,    bg:"bg-sky-100 text-sky-700",         desc:"Commit indicates a strong likelihood of closing. This updates the forecast and pipeline status.", submitLabel:"Confirm — Mark Commit",  submitCls:"bg-sky-600 hover:bg-sky-700 text-white" },
};

function ConfirmActionModal({ action, leadReqNo, onClose, onConfirm }) {
  const c = ACTION_CONFIG[action];
  if (!c) return null;
  return (
    <Modal title={c.title} onClose={onClose}
      footer={
        <div className="flex gap-2">
          <button type="button" onClick={onConfirm}
            className={cn("flex-1 h-11 rounded-xl text-sm font-semibold transition", c.submitCls)}>
            {c.submitLabel}
          </button>
          <button type="button" onClick={onClose}
            className="h-11 px-5 rounded-xl border border-[#D8CEC7] text-sm font-medium text-[#4D403A] hover:bg-[#F8F4F1] transition">
            Cancel
          </button>
        </div>
      }>
      <div className="flex items-start gap-4">
        <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0", c.bg)}>{c.icon}</div>
        <div>
          <p className="text-sm text-[#2F2723] font-medium leading-relaxed">{c.desc}</p>
        </div>
      </div>
      <div className="rounded-xl border border-[#EEE7E2] bg-[#FCFAF8] px-4 py-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#887A72] mb-1">Updating lead</p>
        <p className="text-sm text-[#4D403A]">
          <span className="font-semibold text-[#2F2723]">{leadReqNo || "This lead"}</span>
          {" "}will be set to stage{" "}
          <span className="font-semibold text-[#2F2723]">{action}</span>
        </p>
      </div>
    </Modal>
  );
}

// ─── Approve Modal ────────────────────────────────────────────────────────────

function ApproveModal({ lead, acts, onClose, onApprove, onReject }) {
  const [rejectReason, setRejectReason] = useState("");
  const [view, setView] = useState("review");

  const infoRow = (label, value) => (
    <div className="flex items-start gap-2 py-1.5 border-b border-[#F2EDE9] last:border-0">
      <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9D8D84] w-28 flex-shrink-0 pt-0.5">{label}</span>
      <span className="text-sm text-[#2F2723] flex-1">{value || <span className="text-[#B6AAA2]">Not filled</span>}</span>
    </div>
  );

  const handleReject = () => {
    if (!rejectReason.trim()) return alert("Please enter a reason for rejection.");
    onReject(rejectReason);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 px-0 sm:px-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-xl bg-white rounded-t-3xl sm:rounded-2xl border border-[#E8E2DD] shadow-[0_24px_60px_rgba(30,20,15,0.22)] max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-[#EEE7E2] flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#F5EFEB] flex items-center justify-center text-[#755949]"><Ic.ClipCheck /></div>
            <div>
              <h2 className="text-[15px] font-semibold text-[#2F2723]">Manager Approval</h2>
              <p className="text-xs text-[#8A7B73]">{lead.reqNo || "Lead Review"}</p>
            </div>
          </div>
          <button type="button" onClick={onClose}
            className="h-8 w-8 flex items-center justify-center rounded-lg border border-[#DED5CF] text-[#6C5B53] hover:border-[#755949] hover:bg-[#F7F2EF] transition">
            <Ic.X />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {view === "review" ? (
            <div className="px-6 py-5 space-y-4">
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-[#ECE4DF] bg-[#FBF8F6] p-3">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#8A7B73]">Stage</p>
                  <p className="mt-1 text-sm font-semibold text-[#2F2723]">{lead.stage || "—"}</p>
                </div>
                <div className="rounded-xl border border-[#ECE4DF] bg-[#FBF8F6] p-3">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#8A7B73]">Owner</p>
                  <p className="mt-1 text-sm font-semibold text-[#2F2723] truncate">{lead.salesOwner || "—"}</p>
                </div>
                <div className="rounded-xl border border-[#ECE4DF] bg-[#FBF8F6] p-3">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#8A7B73]">Activities</p>
                  <p className="mt-1 text-sm font-semibold text-[#2F2723]">{acts.length}</p>
                </div>
              </div>
              <div className="rounded-xl border border-[#E8E2DD] overflow-hidden">
                <div className="bg-[#F8F5F3] px-4 py-2.5 border-b border-[#E8E2DD]">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6B5B53]">Lead Details</p>
                </div>
                <div className="px-4 py-1">
                  {infoRow("Name", `${lead.firstName} ${lead.lastName}`.trim())}
                  {infoRow("Email", lead.email)}
                  {infoRow("Phone", lead.phone)}
                  {infoRow("Vertical", lead.areaOfInterest ? `${lead.areaOfInterest} — ${lead.category}` : lead.category)}
                  {infoRow("Sub-Category", lead.subCategory)}
                  {lead.orderFlow && infoRow("Order Flow", lead.orderFlow)}
                </div>
              </div>
              <div className="rounded-xl border border-[#E8E2DD] overflow-hidden">
                <div className="bg-[#F8F5F3] px-4 py-2.5 border-b border-[#E8E2DD]">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6B5B53]">Organisation</p>
                </div>
                <div className="px-4 py-1">
                  {infoRow("Name", lead.organizationName)}
                  {infoRow("Type", lead.organizationType)}
                  {infoRow("Address", lead.organizationAddress)}
                  {infoRow("Business Area", lead.businessArea)}
                  {infoRow("Rating", lead.organizationRating ? `${lead.organizationRating}/10` : null)}
                  {infoRow("CIN", lead.cin)}
                  {infoRow("PAN", lead.pan)}
                  {infoRow("GST", lead.gst)}
                </div>
              </div>
              <div className="rounded-xl border border-[#E8E2DD] overflow-hidden">
                <div className="bg-[#F8F5F3] px-4 py-2.5 border-b border-[#E8E2DD]">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6B5B53]">Point of Contact</p>
                </div>
                <div className="px-4 py-1">
                  {infoRow("POC Name", lead.pocName)}
                  {infoRow("Designation", lead.pocDesignation)}
                  {infoRow("Email", lead.pocEmail)}
                  {infoRow("Phone", lead.pocPhone)}
                </div>
              </div>
              <div className="rounded-xl border border-[#E8E2DD] overflow-hidden">
                <div className="bg-[#F8F5F3] px-4 py-2.5 border-b border-[#E8E2DD]">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6B5B53]">Authorised Signatory</p>
                </div>
                <div className="px-4 py-1">
                  {infoRow("Name", lead.authorizedName)}
                  {infoRow("Designation", lead.authorizedDesignation)}
                  {infoRow("Phone", lead.authorizedPhone)}
                  {infoRow("Email", lead.authorizedEmail)}
                </div>
              </div>
              {lead.competition && (
                <div className="rounded-xl border border-[#E8E2DD] bg-[#FCFAF8] px-4 py-3">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8A7B73] mb-1">Competitor / Notes</p>
                  <p className="text-sm text-[#4D403A]">{lead.competition}</p>
                </div>
              )}
              {acts.length > 0 && (
                <div className="rounded-xl border border-[#E8E2DD] overflow-hidden">
                  <div className="bg-[#F8F5F3] px-4 py-2.5 border-b border-[#E8E2DD]">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6B5B53]">Recent Activity ({acts.length})</p>
                  </div>
                  <div className="divide-y divide-[#F2EDE9]">
                    {acts.slice(0, 4).map(a => (
                      <div key={a.id} className="px-4 py-2.5 flex items-start gap-3">
                        <div className={cn("mt-1.5 h-2 w-2 rounded-full flex-shrink-0",
                          a.tone==="success"?"bg-emerald-500":a.tone==="danger"?"bg-rose-500":a.tone==="warning"?"bg-amber-500":"bg-sky-500")} />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-[#2F2723]">{a.type}</p>
                          <p className="text-xs text-[#8A7B73] mt-0.5 truncate">{a.message}</p>
                        </div>
                        <span className="text-[10px] text-[#A89A92] flex-shrink-0">{a.time}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="px-6 py-5 space-y-4">
              <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
                <span className="text-rose-500 mt-0.5"><Ic.Reject /></span>
                <p className="text-sm text-rose-700">You are rejecting this lead. The sales owner will be notified with your reason.</p>
              </div>
              <label className="block">
                <span className={S.label}>Rejection Reason *</span>
                <textarea className={S.textarea} style={{ minHeight: 100 }} value={rejectReason}
                  onChange={e => setRejectReason(e.target.value)}
                  placeholder="Explain why this lead is being rejected..." />
              </label>
            </div>
          )}
        </div>
        <div className="flex-shrink-0 px-6 pb-6 pt-4 border-t border-[#EEE7E2]">
          {view === "review" ? (
            <div className="flex gap-2">
              <button type="button" onClick={onApprove}
                className="flex-1 h-11 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition flex items-center justify-center gap-2">
                <Ic.Approve /> Approve Lead
              </button>
              <button type="button" onClick={() => setView("reject")}
                className="flex-1 h-11 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition flex items-center justify-center gap-2">
                <Ic.Reject /> Reject Lead
              </button>
              <button type="button" onClick={onClose}
                className="h-11 px-4 rounded-xl border border-[#D8CEC7] text-sm font-medium text-[#4D403A] hover:bg-[#F8F4F1] transition">
                Cancel
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <button type="button" onClick={handleReject}
                className="flex-1 h-11 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition">
                Confirm Rejection
              </button>
              <button type="button" onClick={() => setView("review")}
                className="h-11 px-5 rounded-xl border border-[#D8CEC7] text-sm font-medium text-[#4D403A] hover:bg-[#F8F4F1] transition">
                Back
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Reassign Modal ───────────────────────────────────────────────────────────

function ReassignModal({ currentOwner, onClose, onConfirm }) {
  const [selected, setSelected] = useState(null);
  const [query, setQuery] = useState("");
  const [salesTeam, setSalesTeam] = useState([]);

  useEffect(() => {
    getBdeUsers().then(users => setSalesTeam(
      users.map(u => ({
        id:          u.id,
        name:        u.name || '',
        designation: u.designation || u.role || 'Sales Executive',
        email:       u.email || '',
        phone:       '',
        region:      '',
        activeLeads: 0,
      }))
    )).catch(() => {});
  }, []);

  const filtered = useMemo(() => {
    if (!query.trim()) return salesTeam;
    const q = query.toLowerCase();
    return salesTeam.filter(m =>
      m.name.toLowerCase().includes(q) ||
      m.designation.toLowerCase().includes(q)
    );
  }, [salesTeam, query]);

  const sub = () => {
    if (!selected) return alert("Please select a sales person.");
    onConfirm(selected);
  };

  return (
    <Modal title="Reassign Lead" onClose={onClose}
      footer={
        <div className="flex gap-2">
          <button type="button" onClick={sub}
            className="flex-1 h-11 rounded-xl bg-[#755949] text-white text-sm font-semibold hover:bg-[#654C3F] transition">
            Confirm Reassignment
          </button>
          <button type="button" onClick={onClose}
            className="h-11 px-5 rounded-xl border border-[#D8CEC7] text-sm font-medium text-[#4D403A] hover:bg-[#F8F4F1] transition">
            Cancel
          </button>
        </div>
      }>
      <div className="rounded-xl border border-[#EEE7E2] bg-[#FCFAF8] px-4 py-3 flex items-center justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#887A72]">Current Owner</p>
          <p className="text-sm font-semibold text-[#2F2723] mt-0.5">{currentOwner || "Unassigned"}</p>
        </div>
        <div className="text-[#C4B8B0]">
          <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M5 10h10M12 7l3 3-3 3"/></svg>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#887A72]">Assign To</p>
          <p className="text-sm font-semibold text-[#755949] mt-0.5">{selected ? selected.name : "—"}</p>
        </div>
      </div>
      <div>
        <label className="block mb-2">
          <span className={S.label}>Search Sales Team</span>
          <div className="relative">
            <span className="absolute inset-y-0 left-3 flex items-center text-[#9D8D84]"><Ic.Search /></span>
            <input className={cn(S.input, "pl-9")} placeholder="Search by name, region..." value={query}
              onChange={e => setQuery(e.target.value)} />
          </div>
        </label>
        <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
          {filtered.map(member => (
            <button key={member.id} type="button" onClick={() => setSelected(member)}
              className={cn("w-full text-left rounded-xl border p-3.5 transition",
                selected?.id === member.id ? "border-[#755949] bg-[#FBF5F2]" : "border-[#E8E2DD] bg-white hover:border-[#B39B8F] hover:bg-[#FDFBFA]")}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className={cn("w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0",
                    selected?.id === member.id ? "bg-[#755949] text-white" : "bg-[#F5EFEB] text-[#755949]")}>
                    {member.name.split(" ").map(n => n[0]).join("").slice(0, 2)}
                  </div>
                  <div>
                    <p className={cn("text-sm font-semibold", selected?.id === member.id ? "text-[#755949]" : "text-[#2F2723]")}>{member.name}</p>
                    <p className="text-xs text-[#8A7B73]">{member.designation}{member.region ? ` · ${member.region}` : ''}</p>
                  </div>
                </div>
                {selected?.id === member.id && (
                  <div className="h-5 w-5 rounded-full bg-[#755949] flex items-center justify-center flex-shrink-0">
                    <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="white" strokeWidth="2.5"><path d="M2 6l3 3 5-5"/></svg>
                  </div>
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-[#8A7B73]">
                {member.email && <span>{member.email}</span>}
                {member.phone && <span>{member.phone}</span>}
              </div>
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="rounded-xl border border-dashed border-[#D9CFC8] bg-[#FBF8F6] py-6 text-center">
              <p className="text-sm text-[#8A7B73]">No results found</p>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

// ─── Org Search Modal ─────────────────────────────────────────────────────────

function OrgSearchModal({ onClose, onSelect }) {
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState("search");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    if (mode !== "search") return;
    const term = query.trim();
    const timer = setTimeout(async () => {
      try {
        setSearching(true);
        setSearchError("");
        const orgs = term ? await searchOrganizations(term) : [];
        const list = Array.isArray(orgs) ? orgs : (Array.isArray(orgs?.data) ? orgs.data : []);
        setResults(list.map((org) => ({
          id: org.id,
          name: org.organizationName || org.name || org.orgName || "",
          type: org.organizationType || org.type || "",
          address: org.address || org.organizationAddress || "",
          url: org.website || org.url || "",
          businessArea: org.areaOfBusiness || org.businessArea || org.industry || "",
          pocName: org.pocName || "",
          pocDesignation: org.pocDesignation || "",
          pocEmail: org.pocEmail || "",
          pocPhone: org.pocPhoneNo || org.pocPhone || "",
          cin: org.cin || "",
          pan: org.panTan || org.pan || "",
          gst: org.gst || "",
          rating: org.organizationRating || org.rating || "",
          authName: org.authorizedSignatoryName || org.authName || "",
          authDesig: org.authorizedSignatoryDesignation || org.authDesig || "",
          authPhone: org.authorizedSignatoryPhone || org.authPhone || "",
          authEmail: org.authorizedSignatoryEmail || org.authEmail || "",
        })));
      } catch (err) {
        setResults([]);
        setSearchError(err.message || "Unable to search organisations");
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [mode, query]);

  const handleSelect = (org) => {
    onSelect({
      organizationName: org.name, organizationType: org.type,
      organizationAddress: org.address, url: org.url, businessArea: org.businessArea,
      pocName: org.pocName, pocDesignation: org.pocDesignation,
      pocEmail: org.pocEmail, pocPhone: org.pocPhone,
      cin: org.cin, pan: org.pan, gst: org.gst,
      organizationRating: org.rating, authorizedName: org.authName,
      authorizedDesignation: org.authDesig, authorizedPhone: org.authPhone, authorizedEmail: org.authEmail,
    });
    onClose();
  };

  useEffect(() => {
    const h = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 px-0 sm:px-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-xl bg-white rounded-t-3xl sm:rounded-2xl border border-[#E8E2DD] shadow-[0_24px_60px_rgba(30,20,15,0.22)] max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-[#EEE7E2] flex-shrink-0">
          <div>
            <h2 className="text-[15px] font-semibold text-[#2F2723]">Search Organisation</h2>
            <p className="text-xs text-[#8A7B73] mt-0.5">Find existing or add manually</p>
          </div>
          <button type="button" onClick={onClose}
            className="h-8 w-8 flex items-center justify-center rounded-lg border border-[#DED5CF] text-[#6C5B53] hover:border-[#755949] hover:bg-[#F7F2EF] transition">
            <Ic.X />
          </button>
        </div>
        <div className="px-6 pt-4 flex-shrink-0">
          <div className="flex rounded-xl border border-[#D9CFC8] overflow-hidden">
            <button type="button" onClick={() => setMode("search")}
              className={cn("flex-1 py-2 text-sm font-semibold transition", mode === "search" ? "bg-[#755949] text-white" : "bg-white text-[#5A4C45] hover:bg-[#F5F1EE]")}>
              Search Existing
            </button>
            <button type="button" onClick={() => setMode("manual")}
              className={cn("flex-1 py-2 text-sm font-semibold transition", mode === "manual" ? "bg-[#755949] text-white" : "bg-white text-[#5A4C45] hover:bg-[#F5F1EE]")}>
              Add Manually
            </button>
          </div>
        </div>
        {mode === "search" ? (
          <>
            <div className="px-6 py-3 flex-shrink-0">
              <input className="h-10 w-full rounded-xl border border-[#D9CFC8] bg-[#FAF8F6] px-4 text-sm outline-none focus:border-[#755949] focus:ring-4 focus:ring-[#755949]/10 transition"
                placeholder="Search by name, business area, type..." value={query}
                onChange={e => setQuery(e.target.value)} />
            </div>
            <div className="flex-1 overflow-y-auto px-6 pb-6 space-y-2">
              {searching ? (
                <div className="rounded-xl border border-[#E8E2DD] bg-[#FBF8F6] px-6 py-8 text-center">
                  <p className="text-sm text-[#8A7B73] font-medium">Searching organisations...</p>
                </div>
              ) : searchError ? (
                <div className="rounded-xl border border-red-200 bg-red-50 px-6 py-8 text-center">
                  <p className="text-sm text-red-700 font-medium">{searchError}</p>
                </div>
              ) : !query.trim() ? (
                <div className="rounded-xl border border-dashed border-[#D9CFC8] bg-[#FBF8F6] px-6 py-8 text-center">
                  <p className="text-sm text-[#8A7B73] font-medium">Start typing to search organisations</p>
                </div>
              ) : results.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D9CFC8] bg-[#FBF8F6] px-6 py-8 text-center">
                  <p className="text-sm text-[#8A7B73] font-medium">No organisations found</p>
                </div>
              ) : results.map(org => (
                <button key={org.id} type="button" onClick={() => handleSelect(org)}
                  className="w-full text-left rounded-xl border border-[#E8E2DD] bg-[#FDFBFA] hover:border-[#755949] hover:bg-[#FBF5F2] transition p-4 group">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-semibold text-[#2F2723] group-hover:text-[#755949]">{org.name}</p>
                      <p className="text-xs text-[#8A7B73] mt-0.5">{org.type} · {org.businessArea}</p>
                      <p className="text-xs text-[#A89A92] mt-0.5 truncate max-w-[280px]">{org.address}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-[#F5EFEB] text-[#755949] text-[10px] font-semibold border border-[#D9C8BE] ml-2 flex-shrink-0">★ {org.rating}/10</span>
                  </div>
                  <div className="mt-2 text-xs text-[#8A7B73]">{org.pocName} · {org.pocDesignation}</div>
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center px-6 pb-6 text-center">
            <div className="w-16 h-16 rounded-full bg-[#F5EFEB] flex items-center justify-center text-[#755949] mb-3">
              <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M12 20h9M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
            </div>
            <p className="text-sm font-semibold text-[#2F2723]">Fill in Manually</p>
            <p className="text-xs text-[#8A7B73] mt-1 max-w-[260px]">Close this and fill in the Organisation Details in the form below.</p>
            <button type="button" onClick={onClose}
              className="mt-4 px-6 py-2.5 bg-[#755949] text-white text-sm font-semibold rounded-xl hover:bg-[#654C3F] transition">
              Close &amp; Fill Manually
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Activity Log Modals ──────────────────────────────────────────────────────

function NoteModal({ onClose, onSubmit }) {
  const [type, setType] = useState("General");
  const [text, setText] = useState("");
  const [vis, setVis] = useState("All");
  const sub = () => {
    if (!text.trim()) return alert("Enter a note.");
    onSubmit({ type: "Note Added", message: `[${type}] ${text.trim()} (Visible: ${vis})`, tone: "info" });
    onClose();
  };
  return (
    <Modal title="Add Note" onClose={onClose}
      footer={<div className="flex gap-2"><button type="button" onClick={sub} className="flex-1 h-11 rounded-xl bg-[#755949] text-white text-sm font-semibold hover:bg-[#654C3F] transition">Save Note</button><button type="button" onClick={onClose} className="h-11 px-5 rounded-xl border border-[#D8CEC7] text-sm font-medium text-[#4D403A] hover:bg-[#F8F4F1] transition">Cancel</button></div>}>
      <div><span className={S.label}>Note Type</span><RadioG options={["General","Follow-up","Internal","Reminder"]} value={type} onChange={setType} /></div>
      <label className="block">
        <span className={S.label}>Note <span className="normal-case font-normal tracking-normal text-[#A89A92]">({text.length}/500)</span></span>
        <textarea className={S.textarea} style={{ minHeight: 100 }} maxLength={500} value={text} onChange={e => setText(e.target.value)} placeholder="Write your note..." />
      </label>
      <label className="block">
        <span className={S.label}>Visible To</span>
        <div className="relative">
          <select className={S.select} value={vis} onChange={e => setVis(e.target.value)}>
            <option value="All">All Team Members</option>
            <option value="Owner">Sales Owner Only</option>
            <option value="Management">Management</option>
          </select>
          <ChevronDown />
        </div>
      </label>
    </Modal>
  );
}

function CallModal({ onClose, onSubmit, contactName }) {
  const today = new Date().toISOString().split("T")[0];
  const [date, setDate] = useState(today);
  const [time, setTime] = useState(new Date().toTimeString().slice(0, 5));
  const [dur, setDur] = useState("");
  const [outcome, setOutcome] = useState("");
  const [contact, setContact] = useState(contactName || "");
  const [summary, setSummary] = useState("");
  const [next, setNext] = useState("");
  const sub = () => {
    if (!outcome) return alert("Select call outcome.");
    if (!summary.trim()) return alert("Enter call summary.");
    onSubmit({ type: "Call Logged", message: `Call with ${contact} — ${outcome}${dur ? ` (${dur} min)` : ""}. ${summary}${next ? ` | Next: ${next}` : ""}`, tone: "warning" });
    onClose();
  };
  return (
    <Modal title="Log Call" onClose={onClose}
      footer={<div className="flex gap-2"><button type="button" onClick={sub} className="flex-1 h-11 rounded-xl bg-[#755949] text-white text-sm font-semibold hover:bg-[#654C3F] transition">Save Call Log</button><button type="button" onClick={onClose} className="h-11 px-5 rounded-xl border border-[#D8CEC7] text-sm font-medium text-[#4D403A] hover:bg-[#F8F4F1] transition">Cancel</button></div>}>
      <div className="grid grid-cols-2 gap-3">
        <label className="block"><span className={S.label}>Call Date</span><input className={S.input} type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
        <label className="block"><span className={S.label}>Call Time</span><input className={S.input} type="time" value={time} onChange={e => setTime(e.target.value)} /></label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block"><span className={S.label}>Duration (mins)</span><input className={S.input} type="number" min="1" max="300" placeholder="15" value={dur} onChange={e => setDur(e.target.value)} /></label>
        <label className="block">
          <span className={S.label}>Outcome *</span>
          <div className="relative">
            <select className={S.select} value={outcome} onChange={e => setOutcome(e.target.value)}>
              <option value="">Select</option>
              <option>Connected — Positive</option><option>Connected — Neutral</option><option>Connected — Negative</option>
              <option>No Answer</option><option>Busy / Call Back</option><option>Left Voicemail</option>
            </select><ChevronDown />
          </div>
        </label>
      </div>
      <label className="block"><span className={S.label}>Contact Name</span><input className={S.input} type="text" value={contact} onChange={e => setContact(e.target.value)} /></label>
      <label className="block"><span className={S.label}>Call Summary *</span><textarea className={S.textarea} style={{ minHeight: 90 }} value={summary} onChange={e => setSummary(e.target.value)} placeholder="What was discussed?" /></label>
      <label className="block"><span className={S.label}>Next Action</span><input className={S.input} type="text" value={next} onChange={e => setNext(e.target.value)} placeholder="e.g. Send proposal by Friday" /></label>
    </Modal>
  );
}

function WAModal({ onClose, onSubmit, phone }) {
  const [dir, setDir] = useState("Sent");
  const [dt, setDt] = useState(new Date().toISOString().slice(0, 16));
  const [ph, setPh] = useState(phone || "");
  const [msg, setMsg] = useState("");
  const [att, setAtt] = useState("No");
  const sub = () => {
    if (!msg.trim()) return alert("Enter message summary.");
    onSubmit({ type: "WhatsApp Logged", message: `WhatsApp ${dir} to ${ph}. ${msg}${att !== "No" ? ` [${att}]` : ""}`, tone: "success" });
    onClose();
  };
  return (
    <Modal title="Log WhatsApp" onClose={onClose}
      footer={<div className="flex gap-2"><button type="button" onClick={sub} className="flex-1 h-11 rounded-xl bg-[#755949] text-white text-sm font-semibold hover:bg-[#654C3F] transition">Save WhatsApp Log</button><button type="button" onClick={onClose} className="h-11 px-5 rounded-xl border border-[#D8CEC7] text-sm font-medium text-[#4D403A] hover:bg-[#F8F4F1] transition">Cancel</button></div>}>
      <div><span className={S.label}>Direction</span><RadioG options={["Sent","Received"]} value={dir} onChange={setDir} /></div>
      <label className="block"><span className={S.label}>Date &amp; Time</span><input className={S.input} type="datetime-local" value={dt} onChange={e => setDt(e.target.value)} /></label>
      <label className="block"><span className={S.label}>Phone Number</span><input className={S.input} type="text" value={ph} onChange={e => setPh(e.target.value)} /></label>
      <label className="block"><span className={S.label}>Message Summary *</span><textarea className={S.textarea} style={{ minHeight: 90 }} value={msg} onChange={e => setMsg(e.target.value)} placeholder="Summarise the conversation..." /></label>
      <label className="block">
        <span className={S.label}>Attachment Shared?</span>
        <div className="relative">
          <select className={S.select} value={att} onChange={e => setAtt(e.target.value)}>
            <option value="No">No</option><option>Yes — Document</option><option>Yes — Image</option><option>Yes — Audio</option>
          </select><ChevronDown />
        </div>
      </label>
    </Modal>
  );
}

function EmailModal({ onClose, onSubmit, toEmail, fromEmail = "" }) {
  const today = new Date().toISOString().split("T")[0];
  const [dir, setDir] = useState("Sent");
  const [date, setDate] = useState(today);
  const [from, setFrom] = useState(fromEmail || "");
  const [to, setTo] = useState(toEmail || "");
  const [subj, setSubj] = useState("");
  const [body, setBody] = useState("");
  const [status, setStatus] = useState("Sent — Awaiting Reply");
  const sub = () => {
    if (!subj.trim()) return alert("Enter email subject.");
    if (!body.trim()) return alert("Enter email summary.");
    onSubmit({ type: "Email Logged", message: `Email ${dir} to ${to}. Subject: "${subj}". ${body} [${status}]`, tone: "info" });
    onClose();
  };
  return (
    <Modal title="Log Email" onClose={onClose}
      footer={<div className="flex gap-2"><button type="button" onClick={sub} className="flex-1 h-11 rounded-xl bg-[#755949] text-white text-sm font-semibold hover:bg-[#654C3F] transition">Save Email Log</button><button type="button" onClick={onClose} className="h-11 px-5 rounded-xl border border-[#D8CEC7] text-sm font-medium text-[#4D403A] hover:bg-[#F8F4F1] transition">Cancel</button></div>}>
      <div><span className={S.label}>Direction</span><RadioG options={["Sent","Received"]} value={dir} onChange={setDir} /></div>
      <label className="block"><span className={S.label}>Date</span><input className={S.input} type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block"><span className={S.label}>From</span><input className={S.input} type="email" value={from} onChange={e => setFrom(e.target.value)} /></label>
        <label className="block"><span className={S.label}>To</span><input className={S.input} type="email" value={to} onChange={e => setTo(e.target.value)} /></label>
      </div>
      <label className="block"><span className={S.label}>Subject *</span><input className={S.input} type="text" value={subj} onChange={e => setSubj(e.target.value)} placeholder="Email subject line" /></label>
      <label className="block"><span className={S.label}>Email Summary *</span><textarea className={S.textarea} style={{ minHeight: 90 }} value={body} onChange={e => setBody(e.target.value)} placeholder="Brief summary..." /></label>
      <label className="block">
        <span className={S.label}>Response Status</span>
        <div className="relative">
          <select className={S.select} value={status} onChange={e => setStatus(e.target.value)}>
            <option>Sent — Awaiting Reply</option><option>Reply Received</option><option>No Response</option><option>Bounced</option>
          </select><ChevronDown />
        </div>
      </label>
    </Modal>
  );
}

function AttachModal({ onClose, onSubmit }) {
  const [name, setName] = useState("");
  const [docType, setDocType] = useState("");
  const [note, setNote] = useState("");
  const [size, setSize] = useState("");
  const ref = useRef(null);
  const onChange = (e) => {
    const f = e.target.files[0];
    if (f) { setName(f.name); const kb = Math.round(f.size / 1024); setSize(kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`); }
  };
  const sub = () => {
    if (!name.trim()) return alert("Select or enter a file name.");
    if (!docType) return alert("Select document type.");
    onSubmit({
      activity: { type: "Attachment Uploaded", message: `${name} uploaded as ${docType}.${note ? ` Note: ${note}` : ""}`, tone: "success" },
      file: { name, size: size || "—" },
    });
    onClose();
  };
  return (
    <Modal title="Upload Attachment" onClose={onClose}
      footer={<div className="flex gap-2"><button type="button" onClick={sub} className="flex-1 h-11 rounded-xl bg-[#755949] text-white text-sm font-semibold hover:bg-[#654C3F] transition">Upload</button><button type="button" onClick={onClose} className="h-11 px-5 rounded-xl border border-[#D8CEC7] text-sm font-medium text-[#4D403A] hover:bg-[#F8F4F1] transition">Cancel</button></div>}>
      <label className="block">
        <span className={S.label}>Choose File</span>
        <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#D9CFC8] bg-[#FBF8F6] px-6 py-7 cursor-pointer hover:border-[#755949] hover:bg-[#F7F0EC] transition"
          onClick={() => ref.current?.click()}>
          <p className="text-sm font-medium text-[#4D403A]">{name || "Click to select a file"}</p>
          {size && <p className="text-xs text-[#8A7B73] mt-1">{size}</p>}
          {!name && <p className="text-xs text-[#A89A92] mt-1">PDF, DOCX, XLSX, PNG, JPG</p>}
        </div>
        <input ref={ref} type="file" className="hidden" onChange={onChange} />
      </label>
      <label className="block"><span className={S.label}>File Name *</span><input className={S.input} type="text" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Proposal_v2.pdf" /></label>
      <label className="block">
        <span className={S.label}>Document Type *</span>
        <div className="relative">
          <select className={S.select} value={docType} onChange={e => setDocType(e.target.value)}>
            <option value="">Select type</option>
            <option>Proposal</option><option>Agreement / Contract</option><option>Company Profile</option>
            <option>Purchase Order</option><option>Invoice</option><option>Training Brief</option><option>NDA</option><option>Other</option>
          </select><ChevronDown />
        </div>
      </label>
      <label className="block"><span className={S.label}>Notes (optional)</span><input className={S.input} type="text" value={note} onChange={e => setNote(e.target.value)} placeholder="Any notes about this file?" /></label>
    </Modal>
  );
}

// ─── Sub-Category Preview Badge ───────────────────────────────────────────────

function SubCategoryInfo({ category, subCategory }) {
  if (!category || !subCategory) return null;
  const order = SUBCATEGORY_ORDER[subCategory];
  const codeMap = {
    "Training": { color: "bg-blue-50 border-blue-200 text-blue-700", dot: "bg-blue-500" },
    "Partnership Program": { color: "bg-orange-50 border-orange-200 text-orange-700", dot: "bg-orange-500" },
    "Services": { color: "bg-purple-50 border-purple-200 text-purple-700", dot: "bg-purple-500" },
    "Consulting": { color: "bg-teal-50 border-teal-200 text-teal-700", dot: "bg-teal-500" },
  };
  const style = codeMap[category] || { color: "bg-gray-50 border-gray-200 text-gray-700", dot: "bg-gray-400" };
  return (
    <div className={cn("flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 mt-2", style.color)}>
      <span className={cn("h-2 w-2 rounded-full flex-shrink-0", style.dot)} />
      <span className="text-sm font-semibold">{subCategory}</span>
      {order && (
        <>
          <span className="opacity-40">·</span>
          <span className="text-xs font-medium opacity-70">Order Flow: {order}</span>
        </>
      )}
      <span className="opacity-40">·</span>
      <span className="text-xs opacity-60 italic">Auto-filled</span>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function LeadCrmPage() {
  const location = useLocation();
  const { id }   = useParams();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);

  const buildInitLead = () => {
    const p = location.state?.leadData;
    if (!p) return { ...blankLead, reqNo: id || "" };
    const cat = p.category || "";
    return {
      reqNo: p.leadNo || p.id || "", salesOwner: p.ownedBy || "UNASSIGNED",
      firstName: p.first || "", lastName: p.last || "",
      email: p.email || "", phone: p.phone || "",
      stage: p.stage || "Lead Assigned",
      areaOfInterest: p.areaOfInterest || CATEGORY_TO_CODE[cat] || "",
      category: cat,
      subCategory: p.sub || "",
      orderFlow: p.orderFlow || SUBCATEGORY_ORDER[p.sub || ""] || "",
      organizationName: p.organizationName || "", organizationType: p.organizationType || "",
      organizationAddress: p.organizationAddress || "", url: p.url || "",
      businessArea: p.businessArea || "",
      pocName: p.pocName || `${p.first || ""} ${p.last || ""}`.trim() || "",
      pocDesignation: p.pocDesignation || "",
      pocEmail: p.pocEmail || p.email || "", pocPhone: p.pocPhone || p.phone || "",
      cin: p.cin || "", pan: p.pan || "", gst: p.gst || "",
      organizationRating: p.organizationRating || "",
      authorizedName: p.authorizedName || "", authorizedDesignation: p.authorizedDesignation || "",
      authorizedPhone: p.authorizedPhone || "", authorizedEmail: p.authorizedEmail || "",
      competition: p.competition || "",
      approvalStatus: p.approvalStatus || "pending",
    };
  };

  const buildInitActivities = () => {
    const p = location.state?.leadData;
    if (!p) return [];
    const acts = [];
    const t = p.date ? `${p.date}, 09:00 AM` : fmtNow();
    acts.push({ id: 1, type: "Lead Created", message: "Lead was created and added to pipeline.", time: t, tone: "success" });
    if (p.ownedBy && p.ownedBy !== "UNASSIGNED")
      acts.push({ id: 2, type: "Assigned", message: `Assigned to ${p.ownedBy} for qualification follow-up.`, time: t, tone: "info" });
    return acts;
  };

  function fmtNow() {
    return new Date().toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  const [tab, setTab]               = useState(TABS[0]);
  const [lead, setLead]             = useState(buildInitLead);
  const [acts, setActs]             = useState(buildInitActivities);
  const [atts, setAtts]             = useState([]);
  const [toast, setToast]           = useState("");
  const [dirty, setDirty]           = useState(false);
  const [modal, setModal]           = useState(null);
  const [confirmAction, setConfirm] = useState(null);
  const [showReassign, setReassign] = useState(false);
  const [showApprove, setApprove]   = useState(false);
  const [orgSearch, setOrgSearch]   = useState(false);
  const [qualifying, setQualifying]  = useState(false);
  const timer = useRef(null);

  useEffect(() => () => timer.current && clearTimeout(timer.current), []);

  // Load full lead from API
  useEffect(() => {
    if (!id) return;
    getLeadDetails(id, 2).then(res => {
      const d = (res && res.status === 'SUCCESS' && res.data) ? res.data : (res && res.id ? res : null);
      if (!d) return;
      const nameParts = (d.customerName || '').trim().split(/\s+/);
      const apiStatus = getApiLeadStatus(d);
      setLead(prev => ({
        ...prev,
        reqNo:            d.leadNo || String(d.id),
        salesOwner:       d.assignedToName || d.managerName || prev.salesOwner,
        firstName:        d.firstName || nameParts[0] || prev.firstName,
        lastName:         d.lastName  || nameParts.slice(1).join(' ') || prev.lastName,
        email:            d.email     || prev.email,
        phone:            d.phone     || prev.phone,
        stage:            API_TO_STAGE[apiStatus] || d.stageName || prev.stage,
        category:         d.areaOfInterest || prev.category,
        subCategory:      d.subCategory    || prev.subCategory,
        organizationName: d.organizationName || prev.organizationName,
        approvalStatus:   getApprovalState(d, prev.approvalStatus),
      }));
    }).catch(err => console.error('Failed to load lead:', err));
  }, [id]);

  const showToast = (m) => {
    setToast(m);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 2600);
  };

  const upd = (key) => (e) => { setDirty(true); setLead(p => ({ ...p, [key]: e.target.value })); };

  // ── When Category changes: reset subCategory + orderFlow, auto-fill vertical ──
  const handleCategoryChange = (e) => {
    const cat = e.target.value;
    setDirty(true);
    setLead(p => ({
      ...p,
      category: cat,
      areaOfInterest: CATEGORY_TO_CODE[cat] || "",
      subCategory: "",
      orderFlow: "",
    }));
  };

  // ── When Sub-Category changes: auto-fill orderFlow ──
  const handleSubCategoryChange = (e) => {
    const sub = e.target.value;
    setDirty(true);
    setLead(p => ({
      ...p,
      subCategory: sub,
      orderFlow: SUBCATEGORY_ORDER[sub] || "",
    }));
  };

  const stageIdx = useMemo(() => Math.max(ALL_STAGES.indexOf(lead.stage), 0), [lead.stage]);
  const progress = useMemo(() => `${Math.round((stageIdx / (ALL_STAGES.length - 1)) * 100)}%`, [stageIdx]);

  // ── Available sub-categories filtered by selected category ──
  const availableSubCats = useMemo(
    () => (lead.category ? (CATEGORY_SUBCATEGORIES[lead.category] || []) : []),
    [lead.category]
  );

  const addAct = (type, message, tone = "info") =>
    setActs(p => [{ id: Date.now(), type, message, tone, time: fmtNow() }, ...p]);

  const setStage = async (next, tone = "info") => {
    const prev = lead.stage;
    try {
      if (next === "Lost") {
        await markLeadLost(id, "Marked lost by manager", 2);
      } else {
        await updateLeadDetails(id, { leadStatus: STAGE_TO_API[next] }, 2);
      }
      setLead(p => ({ ...p, stage: next }));
      setDirty(false);
      addAct("Stage Updated", `Stage changed from "${prev}" to "${next}".`, tone);
      showToast(`Stage updated to ${next}`);
    } catch {
      showToast("Stage update failed");
    }
  };

  const requestAction = (action) => setConfirm(action);

  const handleConfirmAction = () => {
    const toneFor = { Won:"success", Lost:"danger", Dropped:"danger", Closed:"success", "At Risk":"warning", Commit:"info" };
    setStage(confirmAction, toneFor[confirmAction] || "info");
    setConfirm(null);
  };

  const handleStepperClick = (stageName) => {
    const needsConfirm = ["Won","Lost","Dropped","Closed","At Risk","Commit"];
    if (needsConfirm.includes(stageName)) {
      setConfirm(stageName);
    } else {
      const toneFor = { "Lead Assigned":"info", "Lead Qualified":"info" };
      setStage(stageName, toneFor[stageName] || "info");
    }
  };

  const handleReassignConfirm = async (member) => {
    const prev = lead.salesOwner;
    try {
      await assignBDEToLead(id, member.id, 2);
      setLead(p => ({ ...p, salesOwner: member.name, stage: p.stage === "Lead Created" ? "Lead Assigned" : p.stage }));
      setDirty(false);
      addAct("Reassigned", `Lead reassigned from "${prev}" to ${member.name} (${member.designation}, ${member.region}).`, "info");
      showToast(`Reassigned to ${member.name}`);
      setReassign(false);
    } catch (err) {
      showToast(err.message || "Reassignment failed");
    }
  };

  const handleApprove = async () => {
    try {
      const wasAlreadyApproved = lead.approvalStatus === "approved";
      if (!wasAlreadyApproved) {
        await submitApprovalDecision(id, "APPROVED", "", 2);
      } else if (lead.stage === "Pending Approval") {
        await updateLeadDetails(id, { leadStatus: "LEAD_QUALIFIED" }, 2);
      }
      setLead(p => ({ ...p, approvalStatus: "approved", stage: p.stage === "Pending Approval" ? "Lead Qualified" : p.stage }));
      setDirty(false);
      addAct("Lead Approved", "Lead was reviewed and approved by the manager.", "success");
      showToast(wasAlreadyApproved ? "Lead is already approved" : "Lead approved successfully");
      setApprove(false);
    } catch (err) {
      showToast(err.message || "Approval failed - please try again");
    }
  };

  const handleReject = async (reason) => {
    try {
      await submitApprovalDecision(id, "REJECTED", reason, 2);
      setLead(p => ({ ...p, approvalStatus: "rejected" }));
      setDirty(false);
      addAct("Lead Rejected", `Lead rejected by manager. Reason: ${reason}`, "danger");
      showToast("Lead marked as rejected");
      setApprove(false);
    } catch (err) {
      showToast(err.message || "Rejection failed - please try again");
    }
  };

  const handleQualify = async () => {
    try {
      setQualifying(true);
      await updateLeadDetails(id, {
        leadStatus: "LEAD_QUALIFIED",
        firstName: lead.firstName,
        lastName: lead.lastName,
        email: lead.email,
        phone: lead.phone,
        areaOfInterest: lead.category,
        subCategory: lead.subCategory,
      }, 2);
      await convertLeadToOpportunity(id, 2).catch(() => null);
      setLead(p => ({ ...p, stage: "Lead Qualified", approvalStatus: "approved" }));
      setDirty(false);
      addAct("Lead Qualified", "Lead qualified and added to opportunities.", "success");
      showToast("Lead qualified and added to Opportunities");
    } catch (err) {
      showToast(err.message || "Qualify failed - please try again");
    } finally {
      setQualifying(false);
    }
  };

  const save = async () => {
    try {
      await updateLeadDetails(id, {
        leadStatus:     STAGE_TO_API[lead.stage],
        firstName:      lead.firstName,
        lastName:       lead.lastName,
        email:          lead.email,
        phone:          lead.phone,
        areaOfInterest: lead.category,
        subCategory:    lead.subCategory,
      }, 2);
      setDirty(false);
      addAct("Saved", "Lead details saved successfully.", "success");
      showToast("Changes saved");
    } catch (err) {
      showToast(err.message || "Save failed - please try again");
    }
  };

  const discard = () => {
    setLead(buildInitLead());
    setDirty(false);
    showToast("Changes discarded");
  };

  const handleOrgSelect = (orgData) => {
    setLead(prev => ({ ...prev, ...orgData }));
    setDirty(true);
    addAct("Organisation Linked", `Organisation "${orgData.organizationName}" linked to this lead.`, "info");
    showToast("Organisation details filled");
  };

  const LOGS = { "Add Note":"note", "Log Call":"call", "Log WhatsApp":"wa", "Log Email":"email", "Upload Attachment":"attach" };
  const isAssigned = lead.salesOwner !== "UNASSIGNED" && lead.salesOwner !== "";

  const approvalBadgeTone = lead.approvalStatus === "approved" ? "approved" : lead.approvalStatus === "rejected" ? "rejected" : "pending";
  const approvalBadgeLabel = lead.approvalStatus === "approved" ? "Approved" : lead.approvalStatus === "rejected" ? "Rejected" : "Pending Approval";

  // ── Lead & Organization Tab ───────────────────────────────────────────────

  const LeadTab = () => (
    <div className="space-y-5">
      {!isAssigned && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 flex items-start gap-3">
          <span className="text-amber-500 mt-0.5 flex-shrink-0"><Ic.Alert /></span>
          <div>
            <p className="text-sm font-semibold text-amber-800">Unassigned Lead</p>
            <p className="text-xs text-amber-600 mt-0.5">This lead has not been assigned to a sales owner. Please assign it before proceeding.</p>
          </div>
        </div>
      )}

      {lead.approvalStatus === "rejected" && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 flex items-start gap-3">
          <span className="text-rose-500 mt-0.5 flex-shrink-0"><Ic.X /></span>
          <div>
            <p className="text-sm font-semibold text-rose-800">Lead Rejected</p>
            <p className="text-xs text-rose-600 mt-0.5">This lead was rejected by the manager. Please review the activities for the reason and update the details.</p>
          </div>
        </div>
      )}

      {lead.approvalStatus === "approved" && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 flex items-start gap-3">
          <span className="text-emerald-500 mt-0.5 flex-shrink-0"><Ic.Check /></span>
          <div>
            <p className="text-sm font-semibold text-emerald-800">Lead Approved</p>
            <p className="text-xs text-emerald-600 mt-0.5">This lead has been approved by the manager and is ready to proceed through the pipeline.</p>
          </div>
        </div>
      )}

      <section className={S.section}>
        <SecHead title="Lead / Inquiry Details" />
        <div className="grid gap-4 p-5 md:grid-cols-2">
          <F label="REQ. NO"    value={lead.reqNo}      onChange={upd("reqNo")}      disabled />
          <F label="Sales Owner" value={lead.salesOwner} onChange={upd("salesOwner")} />
          <F label="First Name"  value={lead.firstName}  onChange={upd("firstName")}  />
          <F label="Last Name"   value={lead.lastName}   onChange={upd("lastName")}   />
          <F label="Email"       value={lead.email}      onChange={upd("email")}      type="email" />
          <F label="Phone No"    value={lead.phone}      onChange={upd("phone")}      />
          <SF label="Stage"      value={lead.stage}      onChange={upd("stage")}      options={ALL_STAGES} />

          {/* ── Category Dropdown ── */}
          <label className="block">
            <span className={S.label}>Category</span>
            <div className="relative">
              <select className={S.select} value={lead.category || ""} onChange={handleCategoryChange}>
                <option value="">Select Category</option>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <ChevronDown />
            </div>
          </label>

          {/* ── Area of Interest (auto-filled) ── */}
          <label className="block md:col-span-2">
            <span className={S.label}>Area of Interest (Business Vertical)</span>
            {lead.areaOfInterest ? (
              <div className="flex items-center gap-3">
                <VerticalBadge code={lead.areaOfInterest} />
                <div className="flex-1 h-10 rounded-xl border border-[#D9CFC8] bg-[#F8F5F3] px-3.5 flex items-center">
                  <span className="text-sm font-bold text-[#755949] tracking-wide">{lead.areaOfInterest}</span>
                  <span className="mx-2 text-[#C4B8B0]">·</span>
                  <span className="text-sm text-[#6F625B]">{lead.category}</span>
                  <span className="ml-auto text-xs text-[#9D8D84] italic">Auto-filled from Category</span>
                </div>
              </div>
            ) : (
              <div className="h-10 w-full rounded-xl border border-dashed border-[#D9CFC8] bg-[#F8F5F3] px-3.5 flex items-center">
                <span className="text-sm text-[#B6AAA2]">Select a Category above to auto-fill the business vertical</span>
              </div>
            )}
          </label>

          {/* ── Sub-Category Dropdown (filtered by Category) ── */}
          <label className="block md:col-span-2">
            <span className={S.label}>
              Sub-Category
              {lead.category && (
                <span className="ml-2 normal-case font-normal tracking-normal text-[#A89A92]">
                  — {availableSubCats.length} options for {lead.category}
                </span>
              )}
            </span>
            <div className="relative">
              <select
                className={cn(
                  S.select,
                  !lead.category && "opacity-60 cursor-not-allowed"
                )}
                value={lead.subCategory || ""}
                onChange={handleSubCategoryChange}
                disabled={!lead.category}
              >
                <option value="">
                  {lead.category ? `Select Sub-Category for ${lead.category}` : "Select Category first"}
                </option>
                {availableSubCats.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <ChevronDown />
            </div>
            {/* ── Sub-category preview badge ── */}
            <SubCategoryInfo category={lead.category} subCategory={lead.subCategory} />
          </label>

          {/* ── Order Flow (auto-filled, read-only) ── */}
          {/* {lead.orderFlow && (
            <label className="block md:col-span-2">
              <span className={S.label}>Order Flow</span>
              <div className="h-10 w-full rounded-xl border border-[#D9CFC8] bg-[#F8F5F3] px-3.5 flex items-center gap-2">
                <span className="text-sm font-bold text-[#755949]">{lead.orderFlow}</span>
                <span className="text-[#C4B8B0] mx-1">·</span>
                <span className="text-sm text-[#6F625B]">{lead.subCategory}</span>
                <span className="ml-auto text-xs text-[#9D8D84] italic">Auto-filled from Sub-Category</span>
              </div>
            </label>
          )} */}
        </div>
      </section>

      <section className={S.section}>
        <SecHead
          title="Client Organization Details"
          subtitle={isAssigned ? "Pre-filled from lead — edit as needed." : "Fill manually or search from database."}
          action={
            <button type="button" onClick={() => setOrgSearch(true)}
              className="flex items-center gap-2 px-4 py-2 bg-[#755949] text-white text-xs font-semibold rounded-xl hover:bg-[#5F473B] transition">
              <Ic.Search /> Search Organisation
            </button>
          }
        />
        {!isAssigned && !lead.organizationName && (
          <div className="mx-5 mt-4 rounded-xl border border-dashed border-[#D9CFC8] bg-[#FBF8F6] px-4 py-4 text-center">
            <p className="text-sm text-[#8A7B73]">No organisation linked yet.</p>
          </div>
        )}
        <div className="grid gap-4 p-5 md:grid-cols-2">
          <F label="Organisation Name"    value={lead.organizationName}    onChange={upd("organizationName")}    placeholder="Enter org name" />
          <F label="Organisation Type"    value={lead.organizationType}    onChange={upd("organizationType")}    placeholder="e.g. Private Limited" />
          <div className="md:col-span-2"><F label="Organisation Address" value={lead.organizationAddress} onChange={upd("organizationAddress")} placeholder="Full address" /></div>
          <F label="Website URL"          value={lead.url}                 onChange={upd("url")}                 placeholder="www.example.com" />
          <F label="Area of Business"     value={lead.businessArea}        onChange={upd("businessArea")}        placeholder="e.g. IT Services" />
        </div>
        <div className="border-t border-[#EEE7E2] px-5 py-3">
          <h3 className="text-[13px] font-semibold text-[#2F2723]">Point of Contact (POC)</h3>
        </div>
        <div className="grid gap-4 px-5 pb-5 md:grid-cols-2">
          <F label="POC Name"        value={lead.pocName}        onChange={upd("pocName")}        />
          <F label="POC Designation" value={lead.pocDesignation} onChange={upd("pocDesignation")} />
          <F label="POC Email"       value={lead.pocEmail}       onChange={upd("pocEmail")}       type="email" />
          <F label="POC Phone"       value={lead.pocPhone}       onChange={upd("pocPhone")}       />
          <F label="CIN"             value={lead.cin}            onChange={upd("cin")}            placeholder="e.g. U72200HR2015PTC058890" />
          <F label="PAN / TAN"       value={lead.pan}            onChange={upd("pan")}            placeholder="e.g. AABCT5678F" />
          <F label="GST"             value={lead.gst}            onChange={upd("gst")}            placeholder="e.g. 06AABCT5678F1ZQ" />
          <label className="block">
            <span className={S.label}>Organisation Rating (1–10)</span>
            <div className="relative">
              <input className={S.input} value={lead.organizationRating} onChange={upd("organizationRating")} type="number" min="1" max="10" placeholder="Rate 1–10" />
              {lead.organizationRating && <span className="absolute inset-y-0 right-3.5 flex items-center text-sm font-bold text-[#755949]">★</span>}
            </div>
          </label>
        </div>
        <div className="border-t border-[#EEE7E2] px-5 py-3">
          <h3 className="text-[13px] font-semibold text-[#2F2723]">Authorized Signatory</h3>
        </div>
        <div className="grid gap-4 px-5 pb-5 md:grid-cols-2">
          <F label="Authorised Sig. Name"        value={lead.authorizedName}        onChange={upd("authorizedName")}        />
          <F label="Authorised Sig. Designation" value={lead.authorizedDesignation} onChange={upd("authorizedDesignation")} />
          <F label="Phone"                       value={lead.authorizedPhone}       onChange={upd("authorizedPhone")}       />
          <F label="Email"                       value={lead.authorizedEmail}       onChange={upd("authorizedEmail")}       type="email" />
          <div className="md:col-span-2">
            <TA label="Competitor / Notes" value={lead.competition} onChange={upd("competition")} placeholder="Add competition or internal notes" />
          </div>
        </div>
      </section>
    </div>
  );

  // ── Activity Timeline Tab ─────────────────────────────────────────────────

  const toneMap = { success:"bg-emerald-500", info:"bg-sky-500", warning:"bg-amber-500", danger:"bg-rose-500" };

  const TimelineTab = () => (
    <section className={S.section}>
      <SecHead title="Activity Timeline" />
      <div className="p-5">
        {acts.length ? acts.map((item, i) => (
          <div key={item.id} className="relative flex gap-4 pl-1">
            <div className="flex flex-col items-center">
              <div className={cn("mt-1 h-3 w-3 rounded-full flex-shrink-0", toneMap[item.tone] || "bg-[#755949]")} />
              {i < acts.length - 1 && <div className="mt-2 w-px flex-1 bg-[#E7DFDA]" />}
            </div>
            <div className="flex-1 pb-5">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <h4 className="text-sm font-semibold text-[#2F2723]">{item.type}</h4>
                <span className="text-xs text-[#8B7D75]">{item.time}</span>
              </div>
              <p className="mt-1 text-sm leading-6 text-[#6A5D56]">{item.message}</p>
            </div>
          </div>
        )) : (
          <div className="rounded-2xl border border-dashed border-[#D9CFC8] bg-[#FBF8F6] px-6 py-10 text-center text-sm text-[#877972]">
            No activity yet. Use Quick Logs in the sidebar to record calls, emails &amp; notes.
          </div>
        )}
      </div>
    </section>
  );

  // ── Attachments Tab ───────────────────────────────────────────────────────

  const AttachmentsTab = () => (
    <section className={S.section}>
      <SecHead title="Attachments" action={<Btn v="primary" onClick={() => setModal("attach")}>Upload Attachment</Btn>} />
      {atts.length === 0 ? (
        <div className="p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-[#F5F1EE] flex items-center justify-center mx-auto mb-3 text-[#755949]">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48"/></svg>
          </div>
          <p className="text-sm text-[#8A7B73]">No attachments yet</p>
          <p className="text-xs text-[#A89A92] mt-0.5">Upload proposals, briefs, contracts and more</p>
        </div>
      ) : (
        <div className="divide-y divide-[#EEE7E2]">
          {atts.map(file => (
            <div key={file.id} className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-[#2F2723]">{file.name}</p>
                <p className="mt-0.5 text-xs text-[#8A7B73]">{file.size} · Added {file.addedOn}</p>
              </div>
              <div className="flex gap-2">
                <Btn>Preview</Btn><Btn v="soft">Download</Btn>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );

  // ── RENDER ────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-[#F4F1EE] text-[#2F2723]">
      <div className="mx-auto max-w-[1500px] p-4 md:p-6">
        <div className="overflow-hidden rounded-[24px] border border-[#E7DFDA] bg-white shadow-[0_16px_48px_rgba(31,23,20,0.08)]">

          {/* ── Header ── */}
          <div className="border-b border-[#EEE7E2] px-5 py-4 md:px-6">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => navigate(-1)}
                  className="h-9 w-9 flex items-center justify-center rounded-xl border border-[#D9CFC8] text-[#5A4C45] hover:border-[#755949] hover:bg-[#F7F2EF] transition flex-shrink-0">
                  <Ic.Back />
                </button>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-lg font-bold text-[#2F2723]">{lead.reqNo || "New Lead"}</h1>
                    <Badge tone="primary">{lead.stage || "Enquiry"}</Badge>
                    {lead.category && <Badge tone="default">{lead.category}</Badge>}
                    {lead.subCategory && <Badge tone="default">{lead.subCategory}</Badge>}
                    {lead.areaOfInterest && (
                      <span className={cn(
                        "inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold tracking-wide",
                        lead.areaOfInterest === "CEA"  ? "border-blue-300 bg-blue-100 text-blue-800" :
                        lead.areaOfInterest === "CES"  ? "border-purple-300 bg-purple-100 text-purple-800" :
                        lead.areaOfInterest === "CEC"  ? "border-teal-300 bg-teal-100 text-teal-800" :
                        lead.areaOfInterest === "CEPP" ? "border-orange-300 bg-orange-100 text-orange-800" :
                        "border-gray-300 bg-gray-100 text-gray-800"
                      )}>
                        {lead.areaOfInterest}
                      </span>
                    )}
                    <Badge tone={approvalBadgeTone}>{approvalBadgeLabel}</Badge>
                  </div>
                  <p className="mt-0.5 text-sm text-[#6F625B]">
                    {lead.firstName} {lead.lastName}
                    {lead.organizationName && ` — ${lead.organizationName}`}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {isAssigned
                  ? <span className="text-sm text-[#6F625B]">Owned by <strong className="text-[#2F2723] font-semibold">{lead.salesOwner}</strong></span>
                  : <span className="text-sm font-semibold text-rose-600 flex items-center gap-1"><Ic.Alert /> Unassigned</span>
                }
                <Btn v="primary" onClick={save} disabled={!dirty}>Save Changes</Btn>
              </div>
            </div>
          </div>

          {/* ── Stage Stepper ── */}
          <StageStepper currentStage={lead.stage} onStageChange={handleStepperClick} />

          {/* ── Tabs ── */}
          <div className="border-b border-[#EEE7E2] bg-white px-4 md:px-6">
            <div className="flex gap-6 overflow-x-auto">
              {TABS.map((t, i) => (
                <TabBtn key={t} active={tab === t} onClick={() => setTab(t)}
                  count={i === 1 ? acts.length : i === 2 ? atts.length : undefined}>
                  {t}
                </TabBtn>
              ))}
            </div>
          </div>

          {/* ── Body ── */}
          <div className="grid gap-6 p-4 md:p-6 xl:grid-cols-[minmax(0,1fr)_300px]">
            <main className="min-w-0">
              {tab === TABS[0] && LeadTab()}
              {tab === TABS[1] && TimelineTab()}
              {tab === TABS[2] && AttachmentsTab()}
            </main>

            {/* ── Sidebar ── */}
            <aside className="space-y-5 xl:sticky xl:top-6 xl:self-start">

              {/* Summary card */}
              <div className={S.card}>
                <SecHead title="Lead Summary" />
                <div className="flex flex-col gap-2.5 p-4">
                  <StatCard title="Current Stage"  value={lead.stage}  sub="Pipeline status" />
                  <StatCard title="Approval"       value={approvalBadgeLabel} sub="Manager review"
                    tone={lead.approvalStatus==="approved"?"success":lead.approvalStatus==="rejected"?"danger":"warning"} />
                  <StatCard title="Category"       value={lead.category} sub={lead.subCategory || "No sub-category"} />
                  {lead.areaOfInterest && (
                    <div className="rounded-xl border border-[#ECE4DF] bg-[#FBF8F6] p-3">
                      <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#8A7B73]">Business Vertical</p>
                      <div className="mt-1.5">
                        <VerticalBadge code={lead.areaOfInterest} />
                      </div>
                    </div>
                  )}
                  {/* {lead.orderFlow && (
                    <div className="rounded-xl border border-[#ECE4DF] bg-[#FBF8F6] p-3">
                      <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#8A7B73]">Order Flow</p>
                      <p className="mt-1 text-sm font-bold text-[#755949]">{lead.orderFlow}</p>
                      <p className="text-[10px] text-[#8A7B73]">{lead.subCategory}</p>
                    </div>
                  )} */}
                  <StatCard title="Org Rating" value={lead.organizationRating ? `${lead.organizationRating}/10` : "—"} sub="Organisation score" />
                </div>

                {/* Progress bar */}
                <div className="mx-4 mb-4 rounded-xl border border-[#E8E2DD] bg-[#FCFAF8] p-3.5">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <p className="text-sm font-semibold text-[#2F2723]">{lead.reqNo || "Draft"}</p>
                      <p className="mt-0.5 text-xs text-[#7D7069]">Stage: {lead.stage}</p>
                      <p className="text-xs text-[#7D7069]">Owner: {lead.salesOwner}</p>
                    </div>
                    <Badge tone={isAssigned ? "primary" : "warning"}>{isAssigned ? "Assigned" : "Unassigned"}</Badge>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#EAE1DC]">
                    <div className="h-1.5 rounded-full bg-[#755949] transition-all duration-500" style={{ width: progress }} />
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#8A7B73]">{progress} pipeline progress</p>
                </div>
              </div>

              {/* Actions card */}
              <div className={S.card}>
                <SecHead title="Lead Actions" />
                <div className="space-y-5 p-4">

                  {/* ── Approval section ── */}
                  <div>
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#887A72]">Approval</p>
                    <button
                      type="button"
                      onClick={() => setApprove(true)}
                      className="w-full rounded-xl border border-[#D9C8BE] bg-[#F9F5F2] px-4 py-3 hover:border-[#755949] hover:bg-[#F5EFEB] transition group"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-[#F5EFEB] flex items-center justify-center text-[#755949] flex-shrink-0 group-hover:bg-[#EDE4DF] transition">
                            <Ic.ClipCheck />
                          </div>
                          <div className="text-left">
                            <p className="text-sm font-semibold text-[#2F2723]">Manager Approval</p>
                            <p className="text-xs text-[#8A7B73]">Review &amp; approve / reject</p>
                          </div>
                        </div>
                        <svg viewBox="0 0 20 20" className="h-4 w-4 text-[#9D8D84] flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M7.5 5l5 5-5 5"/></svg>
                      </div>
                      <div className="mt-2.5 flex">
                        <Badge tone={approvalBadgeTone}>{approvalBadgeLabel}</Badge>
                      </div>
                    </button>
                  </div>

                  {/* ── Update Stage ── */}
                  <div className="border-t border-[#EEE7E2] pt-4">
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#887A72]">Update Stage</p>
                    <div className="flex flex-col gap-2">
                      <Btn full v="success" onClick={handleQualify} disabled={qualifying || lead.stage === "Lead Qualified"}>
                        <Ic.Trophy /> {qualifying ? "Qualifying..." : "Qualify Lead"}
                      </Btn>
                      <Btn full v="soft" onClick={() => requestAction("Dropped")}>
                        <Ic.Trash /> Dropped
                      </Btn>
                      <Btn full v="neutral" onClick={() => setReassign(true)}>
                        <Ic.UserSwitch /> Reassign Lead
                      </Btn>
                    </div>
                  </div>

                  {/* Quick Logs */}
                  <div className="border-t border-[#EEE7E2] pt-4">
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#887A72]">Quick Logs</p>
                    <div className="space-y-1.5">
                      {Object.keys(LOGS).map(item => (
                        <button key={item} type="button" onClick={() => setModal(LOGS[item])}
                          className="flex min-h-[40px] w-full items-center justify-between rounded-xl border border-[#E4DBD5] bg-white px-3 py-2 text-sm text-[#4C4039] transition hover:border-[#B39B8F] hover:bg-[#FAF6F3]">
                          <span>{item}</span>
                          <span className="text-base leading-none text-[#B39B8F]">+</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Save status */}
                  <div className="rounded-xl border border-[#E8E2DD] bg-[#FCFAF8] p-3">
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#887A72]">Unsaved Changes</p>
                      <Badge tone={dirty ? "danger" : "success"}>{dirty ? "Pending" : "Saved"}</Badge>
                    </div>
                    <p className="text-xs text-[#6B5E57]">{dirty ? "You have unsaved updates." : "All changes are saved."}</p>
                  </div>

                  <div className="space-y-2">
                    <Btn v="primary" full onClick={save} disabled={!dirty} cls="h-11 w-full">Save Changes</Btn>
                    <button type="button" onClick={discard}
                      className="w-full rounded-xl px-3 py-2 text-sm font-medium text-[#7C6E67] hover:bg-[#F6F1EE] hover:text-[#4E4039] transition">
                      Discard
                    </button>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>

      {/* ── Toast ── */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-40 rounded-xl border border-[#E5DBD4] bg-white px-4 py-3 text-sm font-semibold text-[#4E4039] shadow-[0_8px_24px_rgba(30,20,15,0.14)] flex items-center gap-2">
          <span className="text-emerald-500"><Ic.Check /></span> {toast}
        </div>
      )}

      {confirmAction && (
        <ConfirmActionModal action={confirmAction} leadReqNo={lead.reqNo}
          onClose={() => setConfirm(null)} onConfirm={handleConfirmAction} />
      )}

      {showApprove && (
        <ApproveModal lead={lead} acts={acts}
          onClose={() => setApprove(false)} onApprove={handleApprove} onReject={handleReject} />
      )}

      {showReassign && (
        <ReassignModal currentOwner={lead.salesOwner}
          onClose={() => setReassign(false)} onConfirm={handleReassignConfirm} />
      )}

      {orgSearch && <OrgSearchModal onClose={() => setOrgSearch(false)} onSelect={handleOrgSelect} />}

      {modal === "note"   && <NoteModal   onClose={() => setModal(null)} onSubmit={({ type, message, tone }) => { addAct(type, message, tone); showToast("Note added"); }} />}
      {modal === "call"   && <CallModal   onClose={() => setModal(null)} onSubmit={({ type, message, tone }) => { addAct(type, message, tone); showToast("Call logged"); }} contactName={`${lead.firstName} ${lead.lastName}`.trim()} />}
      {modal === "wa"     && <WAModal     onClose={() => setModal(null)} onSubmit={({ type, message, tone }) => { addAct(type, message, tone); showToast("WhatsApp logged"); }} phone={lead.phone} />}
      {modal === "email"  && <EmailModal  onClose={() => setModal(null)} onSubmit={({ type, message, tone }) => { addAct(type, message, tone); showToast("Email logged"); }} toEmail={lead.email} fromEmail={user?.email || ''} />}
      {modal === "attach" && <AttachModal onClose={() => setModal(null)} onSubmit={({ activity, file }) => {
        setAtts(p => [{ id: Date.now(), name: file.name, size: file.size, addedOn: new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) }, ...p]);
        addAct(activity.type, activity.message, activity.tone);
        showToast("Attachment uploaded");
      }} />}
    </div>
  );
}
