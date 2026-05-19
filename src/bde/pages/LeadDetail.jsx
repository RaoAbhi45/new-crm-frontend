import { useContext, useEffect, useRef, useState } from "react";
import StageStepper from "../components/ui/StageStepper";
import Sidebar from '../components/ui/layout/Sidebar';
import TopBar from '../components/ui/layout/TopBar';
import { useNavigate, useParams } from "react-router-dom";
import {
  getLeadDetails,
  getLeadActivities,
  getApprovalHistory,
  getLeadDuplicates,
  updateLeadDetails,
  submitLeadForQualification,
  assignBDEToLead,
  markLeadLost,
} from '../services/leadApi';
import { uploadFile, listEntityFiles, deleteFile, getFileUrl } from '../services/fileApi';
import { AuthContext } from '../../context/AuthContext';
import { addNote as apiAddNote, logCall as apiLogCall, logWhatsApp as apiLogWhatsApp, logEmail as apiLogEmail } from '../services/communicationApi';
import { searchOrganizations, getOrganizationById } from '../services/organizationApi';

// ─── CONSTANTS ────────────────────────────────────────────────────────────────

const ALL_STAGES = [
  "Enquiry", "Lead Created", "Lead Assigned", "Lead Qualified",
  "At Risk", "Commit", "Won", "Lost", "Dropped", "Closed",
];

const STAGE_TO_API_STATUS = {
  "Enquiry":        "ENQUIRY",
  "Lead Created":   "LEAD_CREATED",
  "Lead Assigned":  "LEAD_ASSIGNED",
  "Lead Qualified": "LEAD_QUALIFIED",
  "At Risk":        "AT_RISK",
  "Commit":         "COMMIT",
  "Won":            "WON",
  "Lost":           "LOST",
  "Dropped":        "DROPPED",
  "Closed":         "CLOSED",
};

const API_STATUS_TO_STAGE = {
  ...Object.fromEntries(Object.entries(STAGE_TO_API_STATUS).map(([k, v]) => [v, k])),
  PENDING_APPROVAL: "Lead Assigned",
  CONVERTED_TO_OPPORTUNITY: "Won",
};

const TABS = ["Lead & Organization", "Activity Timeline", "Attachments"];

// ─── STYLES ───────────────────────────────────────────────────────────────────

const S = {
  section:  "overflow-hidden rounded-2xl border border-[#E8E2DD] bg-white shadow-[0_6px_20px_rgba(30,20,15,0.05)]",
  card:     "rounded-2xl border border-[#E8E2DD] bg-white shadow-[0_6px_20px_rgba(30,20,15,0.04)]",
  label:    "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.15em] text-[#7E7068]",
  input:    "h-11 w-full rounded-xl border border-[#D9CFC8] bg-white px-3.5 text-sm text-[#2F2723] outline-none transition placeholder:text-[#B6AAA2] hover:border-[#B39B8F] focus:border-[#755949] focus:ring-4 focus:ring-[#755949]/10 disabled:bg-[#F8F5F3] disabled:text-[#9D8D84]",
  textarea: "w-full rounded-xl border border-[#D9CFC8] bg-white px-3.5 py-3 text-sm text-[#2F2723] outline-none transition placeholder:text-[#B6AAA2] hover:border-[#B39B8F] focus:border-[#755949] focus:ring-4 focus:ring-[#755949]/10",
  select:   "h-11 w-full appearance-none rounded-xl border border-[#D9CFC8] bg-white px-3.5 pr-9 text-sm text-[#2F2723] outline-none transition hover:border-[#B39B8F] focus:border-[#755949] focus:ring-4 focus:ring-[#755949]/10",
};

function cn(...c) { return c.filter(Boolean).join(" "); }

const initLead = {
  reqNo: "", salesOwner: "",
  firstName: "", lastName: "",
  email: "", phone: "",
  stage: "", area: "", category: "", subCategory: "",
  organizationName: "", organizationType: "",
  organizationAddress: "",
  url: "", businessArea: "",
  pocName: "", pocDesignation: "",
  pocEmail: "", pocPhone: "",
  cin: "", pan: "", gst: "",
  organizationRating: "",
  authorizedName: "", authorizedDesignation: "",
  authorizedPhone: "", authorizedEmail: "",
  competition: "",
};

const formatBytes = (bytes) => {
  if (!bytes) return "—";
  const kb = Math.round(bytes / 1024);
  return kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
};

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

// ─── PRIMITIVES ───────────────────────────────────────────────────────────────

function Badge({ children, tone = "default" }) {
  const t = {
    default: "border-[#E5DFDA] bg-[#F5F1EE] text-[#5E5049]",
    success: "border-emerald-200 bg-emerald-50 text-emerald-700",
    info:    "border-sky-200 bg-sky-50 text-sky-700",
    warning: "border-amber-200 bg-amber-50 text-amber-700",
    danger:  "border-rose-200 bg-rose-50 text-rose-700",
    primary: "border-[#D9C8BE] bg-[#F5EFEB] text-[#755949]",
  };
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold", t[tone])}>
      {children}
    </span>
  );
}

function Btn({ children, onClick, disabled = false, full = false, v = "neutral", cls = "" }) {
  const vs = {
    neutral: "border-[#D8CEC7] bg-white text-[#4D403A] hover:border-[#B7A094] hover:bg-[#F8F4F1]",
    primary: "border-[#755949] bg-[#755949] text-white hover:bg-[#654C3F]",
    soft:    "border-[#E6DEDA] bg-[#F5F1EE] text-[#5A4C45] hover:bg-[#ECE4DF]",
    success: "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100",
    danger:  "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100",
    warning: "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100",
  };
  return (
    <button
      type="button" disabled={disabled} onClick={onClick}
      className={cn(
        "inline-flex h-10 items-center justify-center rounded-xl border px-4 text-sm font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed",
        full ? "w-full" : "", vs[v], cls
      )}
    >
      {children}
    </button>
  );
}

const ChevronDown = () => (
  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[#9D8D84]">
    <svg viewBox="0 0 20 20" className="h-4 w-4 fill-current"><path d="M5.25 7.5 10 12.25 14.75 7.5" /></svg>
  </span>
);

function F({ label, value, onChange, type = "text", placeholder = "", disabled = false }) {
  return (
    <label className="block">
      <span className={S.label}>{label}</span>
      <input className={S.input} value={value} type={type} onChange={onChange} placeholder={placeholder} disabled={disabled} />
    </label>
  );
}

function SF({ label, value, onChange, options, disabled = false }) {
  return (
    <label className="block">
      <span className={S.label}>{label}</span>
      <div className="relative">
        <select
          className={S.select}
          value={value}
          onChange={onChange}
          disabled={disabled}
        >
          <option value="">Select</option>
          {options.map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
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
      <textarea className={S.textarea} style={{ minHeight: minH }} value={value} onChange={onChange} placeholder={placeholder} />
    </label>
  );
}

function SecHead({ title, subtitle, action }) {
  return (
    <div className="flex flex-col gap-3 border-b border-[#EEE7E2] px-5 py-4 md:flex-row md:items-center md:justify-between">
      <div>
        <h2 className="text-[15px] font-semibold text-[#2F2723]">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-[#8A7B73]">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

function TabBtn({ active, onClick, children, count }) {
  return (
    <button
      type="button" onClick={onClick}
      className={cn(
        "relative inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-1 pb-3 pt-1 text-sm font-medium transition",
        active ? "border-[#755949] text-[#755949]" : "border-transparent text-[#7B6E67] hover:text-[#4E4039]"
      )}
    >
      {children}
      {typeof count === "number" && (
        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", active ? "bg-[#F1E9E4] text-[#755949]" : "bg-[#F4EFEC] text-[#7B6E67]")}>
          {count}
        </span>
      )}
    </button>
  );
}

// ─── MODAL SHELL ─────────────────────────────────────────────────────────────

function Modal({ title, onClose, children, onSubmit, submitLabel, submitting = false, error = "" }) {
  useEffect(() => {
    const h = (e) => { if (e.key === "Escape" && !submitting) onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose, submitting]);
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 px-0 sm:px-4"
      onClick={(e) => e.target === e.currentTarget && !submitting && onClose()}
    >
      <div className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-[#E8E2DD] shadow-[0_24px_60px_rgba(30,20,15,0.2)] max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-[#EEE7E2]">
          <h2 className="text-[15px] font-semibold text-[#2F2723]">{title}</h2>
          <button
            type="button" onClick={onClose} disabled={submitting}
            className="h-8 w-8 flex items-center justify-center rounded-lg border border-[#DED5CF] text-[#6C5B53] text-sm hover:border-[#755949] hover:bg-[#F7F2EF] transition disabled:opacity-40"
          >✕</button>
        </div>
        <div className="px-6 py-5 space-y-4">
          {children}
          {error && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>
          )}
        </div>
        <div className="flex gap-2 px-6 pb-6 pt-4 border-t border-[#EEE7E2]">
          <button
            type="button" onClick={onSubmit} disabled={submitting}
            className="flex-1 h-11 rounded-xl bg-[#755949] text-white text-sm font-semibold hover:bg-[#654C3F] transition disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {submitting && (
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"/>
              </svg>
            )}
            {submitting ? "Uploading…" : submitLabel}
          </button>
          <button
            type="button" onClick={onClose} disabled={submitting}
            className="h-11 px-5 rounded-xl border border-[#D8CEC7] text-sm font-medium text-[#4D403A] hover:bg-[#F8F4F1] transition disabled:opacity-40"
          >Cancel</button>
        </div>
      </div>
    </div>
  );
}

function RadioG({ options, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => (
        <label
          key={opt}
          className={cn(
            "flex items-center gap-2 px-3 py-2 rounded-xl border text-sm cursor-pointer transition select-none",
            value === opt
              ? "border-[#755949] bg-[#F5EFEB] text-[#755949] font-medium"
              : "border-[#D9CFC8] bg-white text-[#4D403A] hover:border-[#B39B8F]"
          )}
        >
          <input type="radio" className="accent-[#755949] h-3.5 w-3.5" checked={value === opt} onChange={() => onChange(opt)} />
          {opt}
        </label>
      ))}
    </div>
  );
}

// ─── MODALS ───────────────────────────────────────────────────────────────────

function NoteModal({ onClose, onSubmit }) {
  const [type, setType] = useState("General");
  const [text, setText] = useState("");
  const [vis, setVis]   = useState("All");
  const sub = () => {
    if (!text.trim()) return alert("Enter a note.");
    onSubmit({ type: "Note Added", message: `[${type}] ${text.trim()} (Visible: ${vis})`, tone: "info", content: text.trim() });
    onClose();
  };
  return (
    <Modal title="Add Note" onClose={onClose} onSubmit={sub} submitLabel="Save Note">
      <div><span className={S.label}>Note Type</span><RadioG options={["General","Follow-up","Internal","Reminder"]} value={type} onChange={setType} /></div>
      <label className="block">
        <span className={S.label}>Note <span className="normal-case font-normal tracking-normal text-[#A89A92]">({text.length}/500)</span></span>
        <textarea className={S.textarea} style={{ minHeight: 100 }} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write your note..." autoFocus />
      </label>
      <label className="block">
        <span className={S.label}>Visible To</span>
        <div className="relative">
          <select className={S.select} value={vis} onChange={(e) => setVis(e.target.value)}>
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

function CallModal({ onClose, onSubmit, contactName = "", contactPhone = "" }) {
  const today = new Date().toISOString().split("T")[0];
  const [date, setDate]       = useState(today);
  const [time, setTime]       = useState(new Date().toTimeString().slice(0, 5));
  const [dur, setDur]         = useState("");
  const [outcome, setOutcome] = useState("");
  const [contact, setContact] = useState(contactName);
  const [summary, setSummary] = useState("");
  const [next, setNext]       = useState("");
  const sub = () => {
    if (!outcome) return alert("Select call outcome.");
    if (!summary.trim()) return alert("Enter call summary.");
    onSubmit({
      type: "Call Logged",
      message: `Call with ${contact} — ${outcome}${dur ? ` (${dur} min)` : ""}. ${summary}${next ? ` | Next: ${next}` : ""}`,
      tone: "warning",
      summary: summary.trim(),
      durationSeconds: dur ? parseInt(dur) * 60 : undefined,
      outcome,
      nextAction: next.trim() || undefined,
    });
    onClose();
  };
  return (
    <Modal title="Log Call" onClose={onClose} onSubmit={sub} submitLabel="Save Call Log">
      <div className="grid grid-cols-2 gap-3">
        <label className="block"><span className={S.label}>Call Date</span><input className={S.input} type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="block"><span className={S.label}>Call Time</span><input className={S.input} type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block"><span className={S.label}>Duration (mins)</span><input className={S.input} type="number" min="1" max="300" placeholder="15" value={dur} onChange={(e) => setDur(e.target.value)} /></label>
        <label className="block">
          <span className={S.label}>Outcome *</span>
          <div className="relative">
            <select className={S.select} value={outcome} onChange={(e) => setOutcome(e.target.value)}>
              <option value="">Select</option>
              <option>Connected — Positive</option><option>Connected — Neutral</option><option>Connected — Negative</option>
              <option>No Answer</option><option>Busy / Call Back</option><option>Left Voicemail</option>
            </select>
            <ChevronDown />
          </div>
        </label>
      </div>
      <label className="block"><span className={S.label}>Contact Name</span><input className={S.input} type="text" value={contact} onChange={(e) => setContact(e.target.value)} /></label>
      <label className="block"><span className={S.label}>Call Summary *</span><textarea className={S.textarea} style={{ minHeight: 90 }} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="What was discussed?" /></label>
      <label className="block"><span className={S.label}>Next Action</span><input className={S.input} type="text" value={next} onChange={(e) => setNext(e.target.value)} placeholder="e.g. Send proposal by Friday" /></label>
    </Modal>
  );
}

function WAModal({ onClose, onSubmit, contactPhone = "" }) {
  const [dir, setDir]   = useState("Sent");
  const [dt, setDt]     = useState(new Date().toISOString().slice(0, 16));
  const [phone, setPhone] = useState(contactPhone);
  const [msg, setMsg]   = useState("");
  const [att, setAtt]   = useState("No");
  const sub = () => {
    if (!msg.trim()) return alert("Enter message summary.");
    onSubmit({
      type: "WhatsApp Logged",
      message: `WhatsApp ${dir} to ${phone}. ${msg}${att !== "No" ? ` [${att}]` : ""}`,
      tone: "success",
      summary: msg.trim(),
      nextAction: att !== "No" ? att : undefined,
    });
    onClose();
  };
  return (
    <Modal title="Log WhatsApp" onClose={onClose} onSubmit={sub} submitLabel="Save WhatsApp Log">
      <div><span className={S.label}>Direction</span><RadioG options={["Sent","Received"]} value={dir} onChange={setDir} /></div>
      <label className="block"><span className={S.label}>Date & Time</span><input className={S.input} type="datetime-local" value={dt} onChange={(e) => setDt(e.target.value)} /></label>
      <label className="block"><span className={S.label}>Phone Number</span><input className={S.input} type="text" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
      <label className="block"><span className={S.label}>Message Summary *</span><textarea className={S.textarea} style={{ minHeight: 90 }} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Summarise the conversation..." autoFocus /></label>
      <label className="block">
        <span className={S.label}>Attachment Shared?</span>
        <div className="relative">
          <select className={S.select} value={att} onChange={(e) => setAtt(e.target.value)}>
            <option value="No">No</option><option>Yes — Document</option><option>Yes — Image</option><option>Yes — Audio</option>
          </select>
          <ChevronDown />
        </div>
      </label>
    </Modal>
  );
}

function EmailModal({ onClose, onSubmit, fromEmail = "", toEmail = "" }) {
  const today = new Date().toISOString().split("T")[0];
  const [dir, setDir]       = useState("Sent");
  const [date, setDate]     = useState(today);
  const [from, setFrom]     = useState(fromEmail);
  const [to, setTo]         = useState(toEmail);
  const [subj, setSubj]     = useState("");
  const [body, setBody]     = useState("");
  const [status, setStatus] = useState("Sent — Awaiting Reply");
  const sub = () => {
    if (!subj.trim()) return alert("Enter email subject.");
    if (!body.trim()) return alert("Enter email summary.");
    onSubmit({
      type: "Email Logged",
      message: `Email ${dir} to ${to}. Subject: "${subj}". ${body} [${status}]`,
      tone: "info",
      subject: subj.trim(),
      summary: body.trim(),
      nextAction: status || undefined,
    });
    onClose();
  };
  return (
    <Modal title="Log Email" onClose={onClose} onSubmit={sub} submitLabel="Save Email Log">
      <div><span className={S.label}>Direction</span><RadioG options={["Sent","Received"]} value={dir} onChange={setDir} /></div>
      <label className="block"><span className={S.label}>Date</span><input className={S.input} type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block"><span className={S.label}>From</span><input className={S.input} type="email" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="block"><span className={S.label}>To</span><input className={S.input} type="email" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      <label className="block"><span className={S.label}>Subject *</span><input className={S.input} type="text" value={subj} onChange={(e) => setSubj(e.target.value)} placeholder="Email subject line" autoFocus /></label>
      <label className="block"><span className={S.label}>Email Summary *</span><textarea className={S.textarea} style={{ minHeight: 90 }} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Brief summary..." /></label>
      <label className="block">
        <span className={S.label}>Response Status</span>
        <div className="relative">
          <select className={S.select} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option>Sent — Awaiting Reply</option><option>Reply Received</option><option>No Response</option><option>Bounced</option>
          </select>
          <ChevronDown />
        </div>
      </label>
    </Modal>
  );
}

const FILE_TYPE_STYLES = {
  pdf:  { bg: "bg-rose-50",    border: "border-rose-200",    text: "text-rose-600",    label: "PDF"  },
  doc:  { bg: "bg-blue-50",    border: "border-blue-200",    text: "text-blue-600",    label: "DOC"  },
  docx: { bg: "bg-blue-50",    border: "border-blue-200",    text: "text-blue-600",    label: "DOCX" },
  xls:  { bg: "bg-emerald-50", border: "border-emerald-200", text: "text-emerald-700", label: "XLS"  },
  xlsx: { bg: "bg-emerald-50", border: "border-emerald-200", text: "text-emerald-700", label: "XLSX" },
  png:  { bg: "bg-violet-50",  border: "border-violet-200",  text: "text-violet-600",  label: "PNG"  },
  jpg:  { bg: "bg-violet-50",  border: "border-violet-200",  text: "text-violet-600",  label: "JPG"  },
  jpeg: { bg: "bg-violet-50",  border: "border-violet-200",  text: "text-violet-600",  label: "JPG"  },
};

function getFileStyle(fileName) {
  const ext = (fileName || "").split(".").pop().toLowerCase();
  return FILE_TYPE_STYLES[ext] || { bg: "bg-gray-50", border: "border-gray-200", text: "text-gray-500", label: (ext || "FILE").toUpperCase() };
}

function AttachModal({ onClose, onSubmit }) {
  const [fileObj, setFileObj]     = useState(null);
  const [name, setName]           = useState("");
  const [docType, setDocType]     = useState("");
  const [note, setNote]           = useState("");
  const [size, setSize]           = useState("");
  const [preview, setPreview]     = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError]         = useState("");
  const ref = useRef(null);

  useEffect(() => {
    return () => { if (preview) URL.revokeObjectURL(preview); };
  }, [preview]);

  const onChange = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (preview) URL.revokeObjectURL(preview);
    setFileObj(f);
    setName(f.name);
    setError("");
    const kb = Math.round(f.size / 1024);
    setSize(kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`);
    setPreview(f.type.startsWith("image/") ? URL.createObjectURL(f) : null);
  };

  const clearFile = () => {
    if (preview) URL.revokeObjectURL(preview);
    setFileObj(null); setName(""); setSize(""); setPreview(null); setError("");
    ref.current.value = "";
  };

  const sub = async () => {
    if (!fileObj) return setError("Please select a file.");
    if (!docType) return setError("Please select a document type.");
    setError("");
    setUploading(true);
    try {
      await onSubmit({ fileObj, docType, note, displayName: name, displaySize: size });
      onClose();
    } catch (err) {
      setError(err?.message || "Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const style = fileObj ? getFileStyle(name) : null;

  return (
    <Modal title="Upload Attachment" onClose={onClose} onSubmit={sub} submitLabel="Upload" submitting={uploading} error={error}>

      {/* ── File Drop Zone ── */}
      {!fileObj ? (
        <label className="block">
          <span className={S.label}>Choose File</span>
          <div
            className="mt-1 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#D9CFC8] bg-[#FBF8F6] px-6 py-8 cursor-pointer hover:border-[#755949] hover:bg-[#F7F0EC] transition"
          >
            <svg className="mb-2 h-8 w-8 text-[#B6AAA2]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
            </svg>
            <p className="text-sm font-medium text-[#4D403A]">Click to select a file</p>
            <p className="mt-1 text-xs text-[#A89A92]">PDF, DOCX, XLSX, PNG, JPG</p>
          </div>
          <input ref={ref} type="file" className="hidden" onChange={onChange} accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" />
        </label>
      ) : (
        /* ── File Preview Card ── */
        <div>
          <span className={S.label}>Selected File</span>
          <div className="mt-1 flex items-center gap-3 rounded-xl border border-[#E0D8D2] bg-[#FAF7F5] p-3">

            {/* Thumbnail (image) or type badge (other) */}
            {preview ? (
              <img src={preview} alt="preview" className="h-14 w-14 rounded-lg object-cover border border-[#E0D8D2] flex-shrink-0" />
            ) : (
              <div className={cn("flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-lg border text-[11px] font-bold", style.bg, style.border, style.text)}>
                {style.label}
              </div>
            )}

            {/* File info */}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[#2F2723]">{name}</p>
              <p className="mt-0.5 text-xs text-[#8A7B73]">{size}</p>
              {!uploading && (
                <button
                  type="button"
                  onClick={clearFile}
                  className="mt-1 text-[11px] font-semibold text-[#755949] hover:text-[#5F473C] transition"
                >
                  Change file
                </button>
              )}
            </div>

            {/* Remove button */}
            {!uploading && (
              <button type="button" onClick={clearFile} className="flex-shrink-0 rounded-lg border border-[#E0D8D2] p-1.5 text-[#8A7B73] hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 transition">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
          <input ref={ref} type="file" className="hidden" onChange={onChange} accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" disabled={uploading} />
        </div>
      )}

      <label className="block"><span className={S.label}>File Name *</span><input className={S.input} type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Proposal_v2.pdf" disabled={uploading} /></label>
      <label className="block">
        <span className={S.label}>Document Type *</span>
        <div className="relative">
          <select className={S.select} value={docType} onChange={(e) => setDocType(e.target.value)} disabled={uploading}>
            <option value="">Select type</option>
            <option>Proposal</option><option>Agreement / Contract</option><option>Company Profile</option>
            <option>Purchase Order</option><option>Invoice</option><option>Training Brief</option><option>NDA</option><option>Other</option>
          </select>
          <ChevronDown />
        </div>
      </label>
      <label className="block"><span className={S.label}>Notes (optional)</span><input className={S.input} type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Any notes about this file?" disabled={uploading} /></label>
    </Modal>
  );
}

// ─── MAIN PAGE ────────────────────────────────────────────────────────────────

export default function LeadDetail() {
  const { leadId }        = useParams();
  const { user }          = useContext(AuthContext);

  const [tab, setTab]     = useState(TABS[0]);
  const [lead, setLead]   = useState(initLead);
  const [acts, setActs]   = useState([]);
  const [atts, setAtts]   = useState([]);
  const [toast, setToast]           = useState("");
  const [successToast, setSuccessToast] = useState("");
  const [dirty, setDirty] = useState(false);
  const [modal, setModal] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState('my-leads');
  const [searchValue, setSearchValue] = useState('');

  const handleSearchChange = (e) => {
    setSearchValue(e.target.value);
  };

  const timer = useRef(null);
  const [approvalStatus, setApprovalStatus] = useState("draft");
  // draft | pending | approved

  const navigate = useNavigate();

  const [orgSearchText, setOrgSearchText] = useState("");
  const [showOrgSearch, setShowOrgSearch] = useState(false);
  const [filteredOrgs, setFilteredOrgs]   = useState([]);

  useEffect(() => {
    if (!orgSearchText.trim()) { setFilteredOrgs([]); return; }
    const t = setTimeout(() => {
      searchOrganizations(orgSearchText)
        .then(res => {
          const orgs = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : (res.organizations || []));
          setFilteredOrgs(orgs.map(o => ({
            organizationName:    o.organizationName || o.orgName || o.name || "",
            organizationType:    o.organizationType || o.type || "",
            organizationAddress: o.address || o.organizationAddress || "",
            url:                 o.website || o.url || "",
            businessArea:        o.areaOfBusiness || o.areaOfBiz || "",
            pocName:             o.pocName || o.poc?.name || "",
            pocDesignation:      o.pocDesignation || o.poc?.designation || "",
            pocEmail:            o.pocEmail || o.poc?.email || "",
            pocPhone:            o.pocPhoneNo || o.pocPhone || o.poc?.phone || "",
            cin:                 o.cin || "",
            pan:                 o.panTan || o.pan || "",
            gst:                 o.gst || "",
          })));
        })
        .catch(() => setFilteredOrgs([]));
    }, 500);
    return () => clearTimeout(t);
  }, [orgSearchText]);

  useEffect(() => () => timer.current && clearTimeout(timer.current), []);

  // Load lead details from API
  useEffect(() => {
    const loadLead = async () => {
      if (!leadId) return;
      try {
        const res = await getLeadDetails(leadId, user?.id ?? 1);
        const d = (res && res.status === 'SUCCESS' && res.data) ? res.data : (res && res.id ? res : null);
        if (!d) return;

        const nameParts = (d.customerName || '').trim().split(/\s+/);
        const baseUpdate = {
          reqNo:            d.leadNo || String(d.id),
          salesOwner:       d.assignedBdeName || d.assignedToName || d.bdeName || d.managerName || '',
          firstName:        d.firstName || nameParts[0] || '',
          lastName:         d.lastName  || nameParts.slice(1).join(' ') || '',
          email:            d.email     || '',
          phone:            d.phone     || '',
          stage:            API_STATUS_TO_STAGE[d.leadStatus] || '',
          area:             d.areaOfInterest  || '',
          subCategory:      d.subCategory     || '',
          organizationName: d.organizationName || '',
        };

        // Load organization details if organizationId is present
        if (d.organizationId) {
          try {
            const org = await getOrganizationById(d.organizationId);
            if (org) {
              baseUpdate.organizationType    = org.organizationType    || org.type          || '';
              baseUpdate.organizationAddress = org.address             || org.organizationAddress || '';
              baseUpdate.url                 = org.website             || org.url           || '';
              baseUpdate.businessArea        = org.areaOfBusiness      || org.businessArea  || '';
              baseUpdate.pocName             = org.pocName             || org.poc?.name     || '';
              baseUpdate.pocDesignation      = org.pocDesignation      || org.poc?.designation || '';
              baseUpdate.pocEmail            = org.pocEmail            || org.poc?.email    || '';
              baseUpdate.pocPhone            = org.pocPhoneNo          || org.pocPhone      || org.poc?.phone || '';
              baseUpdate.cin                 = org.cin                 || '';
              baseUpdate.pan                 = org.panTan              || org.pan           || '';
              baseUpdate.gst                 = org.gst                 || '';
              baseUpdate.organizationRating  = org.organizationRating  || org.rating        || '';
              baseUpdate.authorizedName      = org.authorizedSignatoryName || org.authorizedName || '';
              baseUpdate.authorizedDesignation = org.authorizedSignatoryDesignation || org.authorizedDesignation || '';
              baseUpdate.authorizedPhone     = org.authorizedSignatoryPhone || org.authorizedPhone || '';
              baseUpdate.authorizedEmail     = org.authorizedSignatoryEmail || org.authorizedEmail || '';
            }
          } catch { /* org load failed silently — lead fields still shown */ }
        }

        setLead(prev => ({ ...prev, ...baseUpdate }));

        if (['LEAD_QUALIFIED','AT_RISK','COMMIT','WON','LOST'].includes(d.leadStatus)) {
          setApprovalStatus('approved');
        } else if (d.leadStatus === 'PENDING_APPROVAL') {
          setApprovalStatus('pending');
        }
      } catch (err) {
        console.error('Failed to load lead:', err);
      }
    };
    loadLead();
  }, [leadId, user?.id]);

  const loadAttachments = async () => {
    if (!leadId || !user) return;
    try {
      const data = await listEntityFiles("lead", leadId, user.email, user.role);
      setAtts(data.files || []);
    } catch {
      // silently ignore — attachments tab will show empty
    }
  };

  useEffect(() => { loadAttachments(); }, [leadId, user]);

  // Load activity timeline from communication service
  useEffect(() => {
    if (!leadId) return;
    getLeadActivities(leadId)
      .then(res => {
        const activities = Array.isArray(res?.data) ? res.data : (res?.activities || []);
        const fmtTime = (iso) => iso
          ? new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
          : "—";
        const toneFor = { CALL: "warning", EMAIL: "info", WHATSAPP: "success", NOTE: "info" };
        setActs(activities.map(a => ({
          id:      a.id,
          type:    a.type || a.activityType || "Activity",
          message: a.summary || a.content || a.description || a.message || "",
          tone:    toneFor[a.type] || "info",
          time:    fmtTime(a.createdAt || a.timestamp),
        })));
      })
      .catch(() => {}); // silently keep empty
  }, [leadId]);

  useEffect(() => {
    if (!leadId) return;
    getApprovalHistory(leadId).catch(() => {});
    getLeadDuplicates(leadId).catch(() => {});
  }, [leadId]);

  const handleDeleteFile = async (fileId) => {
    if (!window.confirm("Delete this attachment?")) return;
    try {
      await deleteFile(fileId, user.email, user.role);
      setAtts((p) => p.filter((f) => f.fileId !== fileId));
      showToast("Attachment deleted");
    } catch {
      showToast("Delete failed");
    }
  };

  const showToast = (m) => {
    setToast(m);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 2400);
  };

  const successTimer = useRef(null);
  const showSuccessToast = (fileName) => {
    setSuccessToast(fileName);
    if (successTimer.current) clearTimeout(successTimer.current);
    successTimer.current = setTimeout(() => setSuccessToast(""), 3500);
  };

  const upd = (key) => (e) => { setDirty(true); setLead((p) => ({ ...p, [key]: e.target.value })); };
  const fmtNow = () =>
    new Date().toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

  const addAct = (type, message, tone = "info") =>
    setActs((p) => [{ id: Date.now(), type, message, tone, time: fmtNow() }, ...p]);

  const isFormComplete = () => {
    return !!(lead.firstName && lead.email && lead.phone && lead.organizationName);
  };

  // Called from sidebar buttons AND from StageStepper node clicks
  const setStage = async (next, tone = "info") => {
    const restrictedStages = ["At Risk", "Commit", "Won", "Lost"];
    if (approvalStatus !== "approved" && restrictedStages.includes(next)) {
      showToast("Only manager can update this stage");
      return;
    }
    const prev = lead.stage;
    try {
      if (next === "Lost") {
        await markLeadLost(leadId, "Marked lost by BDE");
      } else {
        await updateLeadDetails(leadId, { leadStatus: STAGE_TO_API_STATUS[next] });
      }
      setLead((p) => ({ ...p, stage: next }));
      setDirty(false);
      addAct("Stage Updated", `Stage changed from ${prev} to ${next}.`, tone);
      showToast(`Stage updated to ${next}`);
    } catch {
      showToast("Stage update failed");
    }
  };

  const save = async () => {
    try {
      await updateLeadDetails(leadId, {
        leadStatus:       STAGE_TO_API_STATUS[lead.stage],
        firstName:        lead.firstName,
        lastName:         lead.lastName,
        email:            lead.email,
        phone:            lead.phone,
        areaOfInterest:   lead.area,
        subCategory:      lead.subCategory,
        organizationName: lead.organizationName,
        pocName:          lead.pocName,
        pocDesignation:   lead.pocDesignation,
        pocEmail:         lead.pocEmail,
        pocPhone:         lead.pocPhone,
      });
      setDirty(false);
      addAct("Saved", "Lead details saved successfully.", "success");
      showToast("Changes saved");
    } catch {
      showToast("Save failed — please try again");
    }
  };

  const discard = () => {
    setLead(initLead);
    setDirty(false);
    showToast("Changes discarded");
  };

  const LOGS = { "Add Note": "note", "Log Call": "call", "Log WhatsApp": "wa", "Log Email": "email", "Upload Attachment": "attach" };

  // ── TAB: Lead ─────────────────────────────────────────────────────────────

  const LeadTab = () => (
    <div className="space-y-5">
      <section className={S.section}>
        <SecHead title="Lead / Inquiry Details" />
        <div className="grid gap-4 p-5 md:grid-cols-2">
          <F label="REQ. NO"            value={lead.reqNo}       onChange={upd("reqNo")}       />
          <F label="Sales Owner"        value={lead.salesOwner}  onChange={upd("salesOwner")}  />
          <F label="First Name"         value={lead.firstName}   onChange={upd("firstName")}   />
          <F label="Last Name"          value={lead.lastName}    onChange={upd("lastName")}    />
          <F label="Email"              value={lead.email}       onChange={upd("email")}        type="email" />
          <F label="Phone No"           value={lead.phone}       onChange={upd("phone")}        />
          <SF label="Stage"             value={lead.stage}       onChange={upd("stage")}       options={ALL_STAGES} disabled={approvalStatus !== "approved"}/>
          <SF label="Area / Unit Category" value={lead.area}    onChange={upd("area")}         options={["Training","Consulting","Technology","Support"]} />
          <SF label="Category"          value={lead.category}    onChange={upd("category")}    options={["Services","Products","AMC","Subscription"]} />
          <F label="Sub-category"       value={lead.subCategory} onChange={upd("subCategory")} />
        </div>
      </section>

      <section className={S.section}>
        <SecHead
          title="Client Organization Details"
          subtitle="Organization and point-of-contact information."
          action={
            <button
              type="button"
              onClick={() => setShowOrgSearch(true)}
              className="text-sm font-semibold text-[#755949] hover:text-[#5F473C] transition"
            >
              Search Existing Org
            </button>
          }
        />
        <div className="grid gap-4 p-5 md:grid-cols-2">
          <F label="Organization Name"    value={lead.organizationName}    onChange={upd("organizationName")}    />
          <F label="Organization Type"    value={lead.organizationType}    onChange={upd("organizationType")}    />
          <div className="md:col-span-2">
            <F label="Organization Address" value={lead.organizationAddress} onChange={upd("organizationAddress")} />
          </div>
          <F label="Website URL"          value={lead.url}                 onChange={upd("url")}                 />
          <F label="Area of Business"     value={lead.businessArea}        onChange={upd("businessArea")}        />
        </div>

        <div className="border-t border-[#EEE7E2] px-5 py-3">
          <h3 className="text-[14px] font-semibold text-[#2F2723]">Point of Contact (POC)</h3>
        </div>
        <div className="grid gap-4 px-5 pb-5 md:grid-cols-2">
          <F label="POC Name"        value={lead.pocName}        onChange={upd("pocName")}        />
          <F label="POC Designation" value={lead.pocDesignation} onChange={upd("pocDesignation")} />
          <F label="POC Email"       value={lead.pocEmail}       onChange={upd("pocEmail")}       />
          <F label="POC Phone"       value={lead.pocPhone}       onChange={upd("pocPhone")}       />
          <F label="CIN"             value={lead.cin}            onChange={upd("cin")}            />
          <F label="PAN / TAN"       value={lead.pan}            onChange={upd("pan")}            />
          <F label="GST"             value={lead.gst}            onChange={upd("gst")}            />
          <F label="Organization Rating" value={lead.organizationRating} onChange={upd("organizationRating")} />
        </div>

        <div className="border-t border-[#EEE7E2] px-5 py-3">
          <h3 className="text-[14px] font-semibold text-[#2F2723]">Authorized Signatory</h3>
        </div>
        <div className="grid gap-4 px-5 pb-5 md:grid-cols-2">
          <F label="Authorized Name"        value={lead.authorizedName}        onChange={upd("authorizedName")}        />
          <F label="Authorized Designation" value={lead.authorizedDesignation} onChange={upd("authorizedDesignation")} />
          <F label="Phone"                  value={lead.authorizedPhone}       onChange={upd("authorizedPhone")}       />
          <F label="Email"                  value={lead.authorizedEmail}       onChange={upd("authorizedEmail")}       type="email" />
          <div className="md:col-span-2">
            <TA label="Competitor / Notes" value={lead.competition} onChange={upd("competition")} placeholder="Add competition or internal notes" />
          </div>
        </div>
      </section>
    </div>
  );

  // ── TAB: Timeline ─────────────────────────────────────────────────────────

  const toneMap = { success: "bg-emerald-500", info: "bg-sky-500", warning: "bg-amber-500", danger: "bg-rose-500" };

  const TimelineTab = () => (
    <section className={S.section}>
      <SecHead title="Activity Timeline" />
      <div className="p-5">
        {acts.length ? acts.map((item, i) => (
          <div key={item.id} className="relative flex gap-4 pl-1">
            <div className="flex flex-col items-center">
              <div className={cn("mt-1 h-3.5 w-3.5 rounded-full flex-shrink-0", toneMap[item.tone] || "bg-[#755949]")} />
              {i < acts.length - 1 && <div className="mt-2 w-px flex-1 bg-[#E7DFDA]" />}
            </div>
            <div className="flex-1 pb-6">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <h4 className="text-sm font-semibold text-[#2F2723]">{item.type}</h4>
                <span className="text-xs text-[#8B7D75]">{item.time}</span>
              </div>
              <p className="mt-1 text-sm leading-6 text-[#6A5D56]">{item.message}</p>
            </div>
          </div>
        )) : (
          <div className="rounded-2xl border border-dashed border-[#D9CFC8] bg-[#FBF8F6] px-6 py-10 text-center text-sm text-[#877972]">
            No activity available.
          </div>
        )}
      </div>
    </section>
  );

  // ── TAB: Attachments ──────────────────────────────────────────────────────

  const AttachmentsTab = () => (
    <section className={S.section}>
      <SecHead title="Attachments" action={<Btn v="primary" onClick={() => setModal("attach")}>Upload Attachment</Btn>} />
      <div className="divide-y divide-[#EEE7E2]">
        {atts.length === 0 && (
          <p className="px-5 py-6 text-sm text-[#A89A92]">No attachments yet.</p>
        )}
        {atts.map((file) => (
          <div key={file.fileId} className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-[#2F2723]">{file.fileName}</p>
              <p className="mt-0.5 text-xs text-[#8A7B73]">
                {formatBytes(file.fileSize)} · Added {formatDate(file.createdAt)}
              </p>
            </div>
            <div className="flex gap-2">
              <a href={getFileUrl(file.fileId)} target="_blank" rel="noreferrer">
                <Btn>Preview</Btn>
              </a>
              <a href={getFileUrl(file.fileId)} download={file.fileName}>
                <Btn v="soft">Download</Btn>
              </a>
              <Btn v="danger" onClick={() => handleDeleteFile(file.fileId)}>Delete</Btn>
            </div>
          </div>
        ))}
      </div>
    </section>
  );

  // ── RENDER ────────────────────────────────────────────────────────────────

  return (
    <div className="flex min-h-screen bg-[#f7f4f2]">

      {/* Sidebar */}
      <div className="sticky top-0 hidden h-screen lg:block">
        <Sidebar
          isOpen={sidebarOpen}
          toggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          activeMenu={activeMenu}
          setActiveMenu={setActiveMenu}
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <TopBar
          title="Inquiry Queue"
          showBreadcrumb={true}
          breadcrumbItems={[
            { label: 'CRM' },
            { label: 'My Leads', onClick: () => navigate('/my-leads') },
            { label: 'Lead Detail', active: true },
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

        <div className="flex-1 px-4 py-4 sm:px-6 lg:px-8">
          <div className="overflow-hidden rounded-[10px] border border-[#E7DFDA] bg-white shadow-[0_20px_60px_rgba(31,23,20,0.08)]">

            {/* ── Header ── */}
            <div className="border-b border-[#EEE7E2] px-4 py-4 md:px-6">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-xl font-semibold text-[#2F2723]">{lead.reqNo}</h1>
                    <Badge tone="primary">Open</Badge>
                    <Badge tone="default">Services</Badge>
                    <Badge
                      tone={
                        approvalStatus === "pending"
                          ? "warning"
                          : approvalStatus === "approved"
                          ? "success"
                          : "default"
                      }
                    >
                      {approvalStatus.toUpperCase()}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-[#6F625B]">{lead.firstName} {lead.lastName} — {lead.organizationName}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm text-[#6F625B]">Assigned to <strong className="text-[#2F2723] font-semibold">{lead.salesOwner || user?.name || "Unassigned"}</strong></span>
                  <Btn v="primary" onClick={save}>Save Changes</Btn>
                </div>
              </div>
            </div>

            {/* ── Branching Stage Stepper ── */}
            <StageStepper
              currentStage={lead.stage}
              onStageChange={(stageName) => {
                if (approvalStatus !== "approved") {
                  showToast("Stage change requires manager approval");
                  return;
                }

                const toneFor = {
                  Won: "success",
                  Lost: "danger",
                  Dropped: "danger",
                  Closed: "success",
                  "At Risk": "warning",
                };

                setStage(stageName, toneFor[stageName] || "info");
              }}
            />

            {/* ── Tabs ── */}
            <div className="border-b border-[#EEE7E2] bg-white px-4 md:px-6">
              <div className="flex gap-6 overflow-x-auto">
                {TABS.map((t, i) => (
                  <TabBtn key={t} active={tab === t} onClick={() => setTab(t)}
                    count={i === 2 ? acts.length : i === 3 ? atts.length : undefined}>
                    {t}
                  </TabBtn>
                ))}
              </div>
            </div>

            {/* ── Body ── */}
            <div className="grid gap-6 p-4 md:p-6 xl:grid-cols-[minmax(0,1fr)_320px]">
              <main className="min-w-0">
                {tab === TABS[0] && LeadTab()}
                {tab === TABS[1] && TimelineTab()}
                {tab === TABS[2] && AttachmentsTab()}
              </main>

              {/* ── Sidebar ── */}
              <aside className="space-y-5 xl:sticky xl:top-6 xl:self-start">

                

                {/* Actions */}
                <div className={S.card}>
                  <SecHead title="Lead Actions" />
                  <div className="space-y-5 p-4">

                    {/* Stage buttons */}
                    <div>
                      <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.15em] text-[#887A72]">Update Stage</p>
                      <div>
                        <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.15em] text-[#887A72]">
                          Approval
                        </p>

                        {approvalStatus === "draft" && (
                          <Btn
                            v="primary"
                            full
                            onClick={async () => {
                              if (!isFormComplete()) {
                                showToast("Please fill all required details before sending approval.");
                                return;
                              }
                              if (!leadId) { showToast("Lead ID not found"); return; }
                              try {
                                // ensure lead is LEAD_ASSIGNED before submission
                                await assignBDEToLead(leadId, user?.id ?? 1, 2).catch(() => {});
                                await submitLeadForQualification(leadId, user?.id ?? 1);
                                setApprovalStatus("pending");
                                addAct("Approval Sent", "Lead sent for manager approval.", "info");
                                showToast("Sent for manager approval");
                              } catch (err) {
                                showToast(err?.message || "Failed to send for approval");
                              }
                            }}
                          >
                            Send for Manager Approval
                          </Btn>
                        )}

                        {approvalStatus === "pending" && (
                          <Badge tone="warning">Pending Manager Approval</Badge>
                        )}

                        {approvalStatus === "approved" && (
                          <Badge tone="success">Approved by Manager</Badge>
                        )}

                        {/* Dropped still allowed */}
                        <div className="mt-3">
                          <Btn
                            full
                            v="soft"
                            onClick={() => setStage("Dropped", "danger")}
                          >
                            Dropped
                          </Btn>
                        </div>
                      </div>
                    </div>

                    {/* Quick Logs */}
                    <div className="border-t border-[#EEE7E2] pt-4">
                      <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.15em] text-[#887A72]">Quick Logs</p>
                      <div className="space-y-1.5">
                        {Object.keys(LOGS).map((item) => (
                          <button
                            key={item} type="button" onClick={() => setModal(LOGS[item])}
                            className="flex min-h-[42px] w-full items-center justify-between rounded-xl border border-[#E4DBD5] bg-white px-3 py-2 text-sm text-[#4C4039] transition hover:border-[#B39B8F] hover:bg-[#FAF6F3]"
                          >
                            <span>{item}</span>
                            <span className="text-lg leading-none text-[#B39B8F]">+</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Save status */}
                    <div className="rounded-xl border border-[#E8E2DD] bg-[#FCFAF8] p-3.5">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#887A72]">Unsaved Changes</p>
                        <Badge tone={dirty ? "danger" : "success"}>{dirty ? "Pending" : "Saved"}</Badge>
                      </div>
                      <p className="mt-2 text-sm text-[#6B5E57]">
                        {dirty ? "You have unsaved updates." : "All changes are saved."}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Btn v="primary" full onClick={save} cls="h-11 w-full">Save Changes</Btn>
                      <button
                        type="button" onClick={discard}
                        className="w-full rounded-xl px-3 py-2 text-sm font-medium text-[#7C6E67] hover:bg-[#F6F1EE] hover:text-[#4E4039] transition"
                      >
                        Discard
                      </button>
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </div>
      </div>

      {showOrgSearch && (
        <Modal
          title="Search Existing Organization"
          onClose={() => {
            setShowOrgSearch(false);
            setOrgSearchText("");
          }}
          submitLabel="Close"
          onSubmit={() => {
            setShowOrgSearch(false);
            setOrgSearchText("");
          }}
        >
          <input
            className={S.input}
            placeholder="Search by organization name..."
            value={orgSearchText}
            onChange={(e) => setOrgSearchText(e.target.value)}
            autoFocus
          />

          <div className="space-y-2">

            {/* Show matching orgs */}
            {filteredOrgs.length > 0 &&
              filteredOrgs.map((org) => (
                <button
                  key={org.organizationName}
                  type="button"
                  onClick={() => {
                    setLead((prev) => ({
                      ...prev,
                      ...org,
                    }));
                    setDirty(true);
                    setShowOrgSearch(false);
                    setOrgSearchText("");
                    showToast("Organization details added");
                  }}
                  className="w-full rounded-xl border border-[#E8E2DD] bg-[#FBF8F6] p-4 text-left hover:border-[#755949]"
                >
                  <p className="text-sm font-semibold text-[#2F2723]">
                    {org.organizationName}
                  </p>
                  <p className="text-xs text-[#7E7068]">
                    {org.organizationType} • {org.businessArea}
                  </p>
                </button>
              ))}

            {/* No result text */}
            {filteredOrgs.length === 0 && orgSearchText && (
              <p className="text-sm text-[#8A7B73] text-center py-4">
                No organization found
              </p>
            )}

            {/* 🔥 Always show Add Manually if user typed something */}
            {orgSearchText && (
              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setLead((prev) => ({
                      ...prev,
                      organizationName: orgSearchText,
                    }));
                    setShowOrgSearch(false);
                    setOrgSearchText("");
                    showToast("Fill remaining details manually");
                  }}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#755949] rounded-lg hover:bg-[#5F473C] transition"
                >
                  + Add "{orgSearchText}" Manually
                </button>
              </div>
            )}

          </div>
        </Modal>
      )}

      {/* Bottom-right toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-40 rounded-xl border border-[#E5DBD4] bg-white px-4 py-3 text-sm font-medium text-[#4E4039] shadow-[0_8px_24px_rgba(30,20,15,0.12)]">
          {toast}
        </div>
      )}

      {/* Top-center upload success toast */}
      {successToast && (
        <div className="fixed top-5 left-1/2 z-50 -translate-x-1/2 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 shadow-[0_8px_32px_rgba(16,185,129,0.18)] animate-[fadeInDown_0.25s_ease]">
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-emerald-100">
            <svg className="h-4 w-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <div>
            <p className="text-sm font-semibold text-emerald-800">Uploaded Successfully</p>
            <p className="text-xs text-emerald-600 truncate max-w-[220px]">{successToast}</p>
          </div>
          <button
            type="button"
            onClick={() => setSuccessToast("")}
            className="ml-1 flex-shrink-0 text-emerald-400 hover:text-emerald-700 transition"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      {/* Modals */}
      {modal === "note"  && <NoteModal  onClose={() => setModal(null)} onSubmit={({ type, message, tone, content }) => {
        addAct(type, message, tone); showToast("Note added");
        if (leadId && content) apiAddNote(leadId, content).catch(() => {});
      }} />}
      {modal === "call"  && <CallModal  onClose={() => setModal(null)}
        contactName={`${lead.firstName} ${lead.lastName}`.trim()}
        contactPhone={lead.pocPhone || lead.phone}
        onSubmit={({ type, message, tone, summary, durationSeconds, outcome, nextAction }) => {
          addAct(type, message, tone); showToast("Call logged");
          if (leadId && summary) apiLogCall(leadId, { summary, durationSeconds, outcome, nextAction }).catch(() => {});
        }} />}
      {modal === "wa"    && <WAModal    onClose={() => setModal(null)}
        contactPhone={lead.pocPhone || lead.phone}
        onSubmit={({ type, message, tone, summary, nextAction }) => {
          addAct(type, message, tone); showToast("WhatsApp logged");
          if (leadId && summary) apiLogWhatsApp(leadId, { summary, nextAction }).catch(() => {});
        }} />}
      {modal === "email" && <EmailModal onClose={() => setModal(null)}
        fromEmail={user?.email || ""}
        toEmail={lead.pocEmail || lead.email}
        onSubmit={({ type, message, tone, subject, summary, nextAction }) => {
          addAct(type, message, tone); showToast("Email logged");
          if (leadId && subject && summary) apiLogEmail(leadId, { subject, summary, nextAction }).catch(() => {});
        }} />}
      {modal === "attach" && <AttachModal onClose={() => setModal(null)} onSubmit={async ({ fileObj, docType, note }) => {
        const result = await uploadFile(fileObj, "lead", leadId, user?.email, user?.role);
        setAtts((p) => [{
          fileId:    result.file_id,
          fileName:  result.file_name,
          fileSize:  result.file_size,
          createdAt: new Date().toISOString(),
        }, ...p]);
        addAct("Attachment Uploaded", `${result.file_name} uploaded as ${docType}.${note ? ` Note: ${note}` : ""}`, "success");
        showSuccessToast(result.file_name);
      }} />}
    </div>
  );
}
