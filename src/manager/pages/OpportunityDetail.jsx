import { useEffect, useState, useRef } from "react";
import { useLocation, useParams } from "react-router-dom";
import { useAuth } from "../../hooks/UseAuth";
import { getOpportunityDetail, opportunityTypeToLabel, updateOpportunity } from "../../bde/services/opportunityApi";
import { updateLeadDetails } from "../../bde/services/leadApi";

const STAGE_TO_KEY = {
  "Enquiry": "STAGE_1",
  "Lead Qualified": "LEAD_QUALIFIED",
  "At Risk": "AT_RISK",
  "Commit": "COMMIT",
  "Won": "WON",
  "Lost": "LOST",
  "Dropped": "DROPPED",
};

const initials = (name = "") => name.trim().split(/\s+/).map(w => w[0]).join("").toUpperCase().slice(0, 2) || "??";
const OWNERS = []; // fetched from backend via userApi where needed

const unwrapApiData = (res) => res?.data || res?.item || res?.opportunity || res;

const initialsFromName = (name = "") =>
  name.trim() ? name.split(/\s+/).map(part => part[0]).join("").toUpperCase().slice(0, 2) : "";

const formatDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const toCurrencyValue = (...values) =>
  values.reduce((sum, value) => sum + (Number(value) || 0), 0);

const mapOpportunityToForm = (opp = {}) => {
  const owner = opp.ownerName || opp.assignedToName || opp.owner || opp.bdeEmail || "";
  const contactName = opp.contactName || opp.customerName || "";
  const [firstName = "", ...lastParts] = contactName.split(/\s+/).filter(Boolean);
  return {
    id: opp.leadNo || opp.leadId || opp.id || "",
    reqNo: opp.leadNo || opp.leadId || "",
    status: opp.status || opp.opportunityStatus || "",
    stage: opp.stageLabel || opp.stage || "",
    firstName: opp.firstName || firstName,
    lastName: opp.lastName || lastParts.join(" "),
    phoneNo: opp.contactPhone || opp.phone || "",
    email: opp.contactEmail || opp.email || "",
    areaOfInt: opp.areaOfInterest || opp.businessVert || opp.vertical || "",
    category: opp.category || opp.oppType || "",
    subCategory: opp.subCategory || "",
    orgName: opp.orgName || opp.organizationName || "",
    orgType: opp.orgType || opp.organizationType || "",
    orgAddress: opp.orgAddress || opp.organizationAddress || "",
    url: opp.url || opp.website || "",
    pocName: opp.pocName || contactName,
    pocDesig: opp.pocDesignation || "",
    pocEmail: opp.pocEmail || opp.contactEmail || opp.email || "",
    pocPhone: opp.pocPhone || opp.contactPhone || opp.phone || "",
    cin: opp.cin || "",
    panTan: opp.panTan || opp.pan || "",
    gst: opp.gst || "",
    authSigName: opp.authSigName || opp.authorizedName || "",
    authSigDesig: opp.authSigDesig || opp.authorizedDesignation || "",
    authSigPhone: opp.authSigPhone || opp.authorizedPhone || "",
    authSigEmail: opp.authSigEmail || opp.authorizedEmail || "",
    orgRating: Number(opp.orgRating || opp.organizationRating || 0),
    areaOfBusiness: opp.areaOfBusiness || opp.scope || "",
    competitorToCW: opp.competitorToCW || "",
    owner,
    ownerInit: initialsFromName(owner),
    businessVertical: opp.businessVert || opp.vertical || "",
    notes: opp.notes || opp.scope || "",
    linkedOppId: opp.oppNo || opp.id || "",
    createdDate: formatDate(opp.createdAt || opp.createDate),
  };
};

/* ─── STAGE CONFIG ───────────────────────────────────────────── */
const STAGE_FLOW = [
  { id: "Enquiry", label: "Enquiry", icon: "🔍", isFinal: false },
  { id: "Lead Qualified", label: "Lead Qualified", icon: "✅", isFinal: false },
  { id: "At Risk", label: "At Risk", icon: "⚠️", isFinal: false },
  { id: "Commit", label: "Commit", icon: "🤝", isFinal: false },
  { id: "Won", label: "Won", icon: "🏆", isFinal: true },
  { id: "Lost", label: "Lost", icon: "❌", isFinal: true },
  { id: "Dropped", label: "Dropped", icon: "🗑️", isFinal: true },
];

const REASON_OPTS = {
  Won: ["Best price offer", "Strong relationship", "Superior product fit", "Referral"],
  Lost: ["Budget constraints", "Competitor won", "Wrong fit", "No decision made"],
  Dropped: ["Unresponsive client", "Duplicate lead", "Not qualified", "Internal decision"],
  "At Risk": ["Budget under review", "Stakeholder change", "Competing vendor", "Delayed decision"],
  Commit: ["Verbal confirmation", "PO received", "Contract signed", "Formal agreement"],
};

// Tailwind class maps for stages
const STAGE_STYLES = {
  "Enquiry":        { pill: "bg-gray-100 text-gray-700 border-gray-300", dot: "bg-gray-400", card: "bg-gray-50 border-gray-200", text: "text-gray-700" },
  "Lead Qualified": { pill: "bg-amber-100 text-amber-800 border-amber-300", dot: "bg-amber-500", card: "bg-amber-50 border-amber-200", text: "text-amber-800" },
  "At Risk":        { pill: "bg-orange-100 text-orange-800 border-orange-300", dot: "bg-orange-500", card: "bg-orange-50 border-orange-200", text: "text-orange-800" },
  "Commit":         { pill: "bg-blue-100 text-blue-800 border-blue-300", dot: "bg-blue-500", card: "bg-blue-50 border-blue-200", text: "text-blue-800" },
  "Won":            { pill: "bg-green-100 text-green-800 border-green-300", dot: "bg-green-500", card: "bg-green-50 border-green-200", text: "text-green-800" },
  "Lost":           { pill: "bg-red-100 text-red-800 border-red-300", dot: "bg-red-500", card: "bg-red-50 border-red-200", text: "text-red-800" },
  "Dropped":        { pill: "bg-gray-100 text-gray-600 border-gray-300", dot: "bg-gray-400", card: "bg-gray-50 border-gray-200", text: "text-gray-600" },
  "Active":         { pill: "bg-green-100 text-green-800 border-green-300", dot: "bg-green-500", card: "bg-green-50 border-green-200", text: "text-green-800" },
  "Inactive":       { pill: "bg-red-100 text-red-800 border-red-300", dot: "bg-red-400", card: "bg-red-50 border-red-200", text: "text-red-800" },
};

/* ─── SMALL REUSABLES ────────────────────────────────────────── */
const AVATAR_COLORS = { MJ: "bg-amber-700", AV: "bg-blue-600", AM: "bg-purple-600", PS: "bg-emerald-600", SY: "bg-gray-500" };

function Avatar({ init, size = 28 }) {
  const cls = AVATAR_COLORS[init] || "bg-amber-700";
  const px = size <= 20 ? "text-xs" : size <= 28 ? "text-xs" : "text-sm";
  return (
    <div className={`${cls} ${px} rounded-full flex items-center justify-center flex-shrink-0 font-bold text-white`}
      style={{ width: size, height: size }}>
      {init}
    </div>
  );
}

function StageBadge({ stage }) {
  const s = STAGE_STYLES[stage] || STAGE_STYLES["Enquiry"];
  return (
    <span className={`${s.pill} border text-xs font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1.5 w-fit`}>
      <span className={`${s.dot} w-1.5 h-1.5 rounded-full inline-block`} />
      {stage}
    </span>
  );
}

function VerticalBadge({ vertical }) {
  const m = { CEA: "bg-violet-100 text-violet-800 border-violet-300", CES: "bg-pink-100 text-pink-800 border-pink-300", CEC: "bg-sky-100 text-sky-800 border-sky-300" };
  return <span className={`${m[vertical] || "bg-gray-100 text-gray-700 border-gray-300"} border text-xs font-bold px-2.5 py-0.5 rounded-full`}>{vertical}</span>;
}

// Read-only field
function F({ label, value, mono = false }) {
  return (
    <div>
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">{label}</p>
      <div className={`text-sm font-medium text-gray-900 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 min-h-9 ${mono ? "font-mono" : ""}`}>
        {value || <span className="text-gray-300">—</span>}
      </div>
    </div>
  );
}

// Editable input field
function EF({ label, value, onChange, type = "text", required = false }) {
  return (
    <div>
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
        {label}{required && <span className="text-red-400 ml-0.5">*</span>}
      </p>
      <input type={type} value={value ?? ""} onChange={e => onChange(e.target.value)}
        className="w-full text-sm font-medium text-gray-900 border border-gray-200 rounded-lg px-3 py-2 outline-none bg-white focus:border-amber-500 focus:ring-1 focus:ring-amber-200 transition-colors" />
    </div>
  );
}

// Select field
function SF({ label, value, onChange, options, editing }) {
  if (!editing) return <F label={label} value={value} />;
  return (
    <div>
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">{label}</p>
      <div className="relative">
        <select value={value ?? ""} onChange={e => onChange(e.target.value)}
          className="w-full text-sm font-medium text-gray-900 border border-gray-200 rounded-lg px-3 py-2 pr-8 outline-none bg-white appearance-none cursor-pointer focus:border-amber-500 focus:ring-1 focus:ring-amber-200 transition-colors">
          {options.map(o => <option key={o}>{o}</option>)}
        </select>
        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none">▾</span>
      </div>
    </div>
  );
}

// Section card
function Card({ icon, title, children, accent = false }) {
  return (
    <div className={`bg-white border border-gray-200 rounded-xl p-5 mb-4 shadow-sm ${accent ? "border-l-4 border-l-amber-500" : ""}`}>
      <div className="flex items-center gap-2 mb-4 pb-3 border-b border-gray-100">
        <div className="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center text-sm">{icon}</div>
        <h3 className="text-sm font-bold text-gray-900">{title}</h3>
      </div>
      {children}
    </div>
  );
}

// Toast notification
function Toast({ msg, type, onClose }) {
  const c = {
    success: "bg-green-50 border-green-300 text-green-800",
    error: "bg-red-50 border-red-300 text-red-800",
    info: "bg-blue-50 border-blue-300 text-blue-800",
  };
  return (
    <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-xl border text-sm font-semibold shadow-lg ${c[type] || c.info}`}
      style={{ animation: "slideUp 0.25s ease" }}>
      {msg}
      <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-base ml-1">✕</button>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   STAGE UPDATE MODAL — Single screen, 2 clicks max
═══════════════════════════════════════════════════════════════ */
function StageUpdateModal({ currentStage, onClose, onUpdate }) {
  const [selected, setSelected] = useState(null);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");

  const isFinal = STAGE_FLOW.find(s => s.id === selected)?.isFinal;
  const canConfirm = selected && selected !== currentStage && (!isFinal || reason);

  const handleUpdate = () => {
    if (!canConfirm) return;
    onUpdate({ stage: selected, reason, note });
    onClose();
  };

  const stageGroups = [
    { label: "Active Stages", stages: ["Enquiry", "Lead Qualified", "At Risk", "Commit"] },
    { label: "Final Stages", stages: ["Won", "Lost", "Dropped"], final: true },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg border border-gray-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-amber-900 text-white">
          <div>
            <h3 className="text-base font-bold">Update Stage</h3>
            <p className="text-xs text-amber-200 mt-0.5">
              Current: <span className="font-bold text-amber-100">{currentStage}</span>
            </p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white bg-opacity-20 flex items-center justify-center text-white hover:bg-opacity-30 transition-colors">✕</button>
        </div>

        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Stage Selection */}
          {stageGroups.map(group => (
            <div key={group.label}>
              <div className="flex items-center gap-2 mb-2">
                <p className="text-xs font-bold text-gray-700 uppercase tracking-wide">{group.label}</p>
                {group.final && (
                  <span className="text-xs bg-red-50 text-red-700 border border-red-200 px-2 py-0.5 rounded-full font-semibold">🔒 Irreversible</span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {group.stages.map(sid => {
                  const info = STAGE_FLOW.find(s => s.id === sid);
                  const st = STAGE_STYLES[sid] || STAGE_STYLES["Enquiry"];
                  const isSelected = selected === sid;
                  const isCurrent = currentStage === sid;
                  return (
                    <button key={sid} onClick={() => { if (!isCurrent) { setSelected(sid); setReason(""); } }}
                      disabled={isCurrent}
                      className={`flex items-center gap-2.5 p-3 rounded-xl border-2 text-left transition-all
                        ${isCurrent ? "opacity-50 cursor-not-allowed border-gray-200 bg-gray-50" : isSelected ? `${st.card} border-amber-500 shadow-sm` : "border-gray-200 bg-white hover:border-gray-300 cursor-pointer"}`}>
                      <span className="text-xl leading-none">{info?.icon}</span>
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-bold ${isCurrent ? "text-gray-400" : isSelected ? st.text : "text-gray-800"}`}>{sid}</p>
                        {isCurrent && <p className="text-xs text-gray-400 font-medium">Current</p>}
                        {info?.isFinal && !isCurrent && <p className="text-xs text-red-500 font-medium">Final stage</p>}
                      </div>
                      {isSelected && <div className="w-5 h-5 rounded-full bg-amber-900 flex items-center justify-center flex-shrink-0"><span className="text-xs text-white font-bold">✓</span></div>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Reason chips — only when a stage is selected */}
          {selected && selected !== currentStage && REASON_OPTS[selected] && (
            <div>
              <p className="text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">
                Reason {isFinal && <span className="text-red-400">*</span>}
              </p>
              <div className="flex flex-wrap gap-2">
                {REASON_OPTS[selected].map(r => (
                  <button key={r} onClick={() => setReason(r)}
                    className={`text-xs font-semibold px-3 py-1.5 rounded-lg border transition-colors
                      ${reason === r ? "bg-amber-900 text-white border-amber-900" : "bg-white text-gray-700 border-gray-300 hover:border-amber-400"}`}>
                    {reason === r && "✓ "}{r}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Note */}
          {selected && selected !== currentStage && (
            <div>
              <p className="text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">Note <span className="text-gray-400 font-normal normal-case">(optional)</span></p>
              <textarea value={note} onChange={e => setNote(e.target.value)} rows={3}
                placeholder={`Add context about moving to ${selected}…`}
                className="w-full text-sm text-gray-900 border border-gray-200 rounded-xl px-3 py-2.5 outline-none resize-none focus:border-amber-500 focus:ring-1 focus:ring-amber-200 transition-colors" />
            </div>
          )}

          {/* Final stage warning */}
          {isFinal && (
            <div className="flex gap-3 bg-red-50 border border-red-200 rounded-xl p-3">
              <span className="text-lg flex-shrink-0">⚠️</span>
              <div>
                <p className="text-sm font-bold text-red-800">Irreversible Action</p>
                <p className="text-xs text-red-700 mt-0.5 leading-relaxed">Moving to <strong>{selected}</strong> is permanent and cannot be changed once saved.</p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3 bg-gray-50 border-t border-gray-200">
          <button onClick={onClose} className="px-4 py-2 text-sm font-semibold text-gray-600 border border-gray-200 rounded-lg bg-white hover:bg-gray-50 transition-colors">Cancel</button>
          <button onClick={handleUpdate} disabled={!canConfirm}
            className={`px-5 py-2 text-sm font-bold text-white rounded-lg transition-colors
              ${canConfirm ? isFinal ? "bg-red-600 hover:bg-red-700" : "bg-amber-900 hover:bg-amber-800" : "bg-gray-300 cursor-not-allowed"}`}>
            {isFinal ? "⚠️ Confirm Final" : "✓ Update Stage"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── REASSIGN MODAL ─────────────────────────────────────────── */
function ReassignModal({ currentOwner, onClose, onReassign }) {
  const [selected, setSelected] = useState(currentOwner);
  const [note, setNote] = useState("");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm border border-gray-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h3 className="text-sm font-bold text-gray-900">🔄 Reassign Lead</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-lg">✕</button>
        </div>
        <div className="p-5 space-y-3">
          {OWNERS.map(o => (
            <button key={o} onClick={() => setSelected(o)}
              className={`w-full flex items-center gap-3 p-3 rounded-xl border-2 text-left transition-colors
                ${selected === o ? "border-amber-900 bg-amber-50" : "border-gray-200 hover:border-gray-300"}`}>
              <Avatar init={initials(o)} size={32} />
              <span className="text-sm font-semibold text-gray-900">{o}</span>
              {o === currentOwner && <span className="ml-auto text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full font-semibold">Current</span>}
              {selected === o && o !== currentOwner && <div className="ml-auto w-5 h-5 rounded-full bg-amber-900 flex items-center justify-center"><span className="text-xs text-white">✓</span></div>}
            </button>
          ))}
          <textarea value={note} onChange={e => setNote(e.target.value)} rows={2}
            placeholder="Reason for reassignment (optional)…"
            className="w-full text-sm text-gray-900 border border-gray-200 rounded-xl px-3 py-2 outline-none resize-none focus:border-amber-500 transition-colors mt-1" />
        </div>
        <div className="flex gap-2 px-5 pb-5">
          <button onClick={onClose} className="flex-1 py-2 text-sm font-semibold text-gray-600 border border-gray-200 rounded-lg bg-white hover:bg-gray-50 transition-colors">Cancel</button>
          <button onClick={() => { if (selected !== currentOwner) { onReassign({ newOwner: selected, note }); onClose(); } }}
            disabled={selected === currentOwner}
            className={`flex-1 py-2 text-sm font-bold text-white rounded-lg transition-colors ${selected !== currentOwner ? "bg-amber-900 hover:bg-amber-800" : "bg-gray-300 cursor-not-allowed"}`}>
            Reassign
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── UPLOAD MODAL ───────────────────────────────────────────── */
function UploadModal({ onClose, onUpload }) {
  const { user: uploadUser } = useAuth();
  const uploaderName = uploadUser?.name || "Manager";
  const [pending, setPending] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef();

  const addFiles = files => setPending(p => [...p, ...Array.from(files).map(f => ({
    id: `u-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    name: f.name, size: f.size, type: f.type,
    uploadedAt: new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
    uploadedBy: uploaderName,
  }))]);

  const handleUpload = async () => {
    if (!pending.length) return;
    setUploading(true);
    await new Promise(r => setTimeout(r, 700));
    onUpload(pending); onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-gray-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h3 className="text-sm font-bold text-gray-900">Upload Documents</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-lg">✕</button>
        </div>
        <div className="p-5">
          <div onDragOver={e => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={e => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files); }}
            onClick={() => inputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors mb-4
              ${dragging ? "border-amber-400 bg-amber-50" : "border-gray-200 bg-gray-50 hover:border-amber-300"}`}>
            <input ref={inputRef} type="file" multiple className="hidden" onChange={e => addFiles(e.target.files)} />
            <div className="text-3xl mb-2">📁</div>
            <p className="text-sm font-semibold text-gray-700">Drop files here or click to browse</p>
            <p className="text-xs text-gray-500 mt-1">PDF, images, docs up to 25 MB</p>
          </div>
          {pending.length > 0 && (
            <div className="space-y-2 max-h-40 overflow-y-auto mb-4">
              {pending.map(f => (
                <div key={f.id} className="flex items-center gap-3 p-3 bg-gray-50 border border-gray-200 rounded-xl">
                  <div className="w-9 h-9 bg-amber-100 rounded-lg flex items-center justify-center text-xs font-bold text-amber-800">
                    {f.name.split(".").pop().toUpperCase().slice(0, 3)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-gray-900 truncate">{f.name}</p>
                    <p className="text-xs text-gray-500">{(f.size / 1024).toFixed(1)} KB</p>
                  </div>
                  <button onClick={() => setPending(p => p.filter(x => x.id !== f.id))} className="text-gray-300 hover:text-gray-500 text-base">✕</button>
                </div>
              ))}
            </div>
          )}
          <div className="flex gap-3">
            <button onClick={onClose} className="flex-1 py-2.5 text-sm font-semibold text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors">Cancel</button>
            <button onClick={handleUpload} disabled={!pending.length || uploading}
              className={`flex-1 py-2.5 text-sm font-bold text-white rounded-xl transition-colors ${pending.length ? "bg-amber-900 hover:bg-amber-800" : "bg-gray-300 cursor-not-allowed"}`}>
              {uploading ? "Uploading…" : `Upload${pending.length > 0 ? ` (${pending.length})` : ""}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   MAIN LEAD DETAIL PAGE
═══════════════════════════════════════════════════════════════ */
export default function LeadDetail({ lead = null, onBack }) {
  const { id } = useParams();
  const location = useLocation();
  const { user: currentUser } = useAuth();
  const actorName = currentUser?.name || "Manager";
  const actorInit = initials(actorName);
  const seedOpportunity = location.state?.opportunity || lead || null;
  const [opportunity, setOpportunity] = useState(seedOpportunity);
  const [form, setForm] = useState(() => mapOpportunityToForm(seedOpportunity || {}));
  const [loading, setLoading] = useState(!seedOpportunity);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(false);
  const [activeTab, setActiveTab] = useState("details");
  const [activities, setActivities] = useState([]);
  const [attachments, setAttachments] = useState([]);
  const [showStageModal, setShowStageModal] = useState(false);
  const [showReassign, setShowReassign] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [toast, setToast] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const loadOpportunity = async () => {
      if (!id) return;
      setLoading(true);
      setError(null);
      try {
        const res = await getOpportunityDetail(id);
        const data = unwrapApiData(res);
        if (cancelled) return;
        setOpportunity(data || null);
        setForm(mapOpportunityToForm(data || {}));
      } catch (err) {
        if (cancelled) return;
        console.error("Error loading opportunity:", err);
        setError("Failed to load opportunity details. Please try again.");
        if (seedOpportunity) setForm(mapOpportunityToForm(seedOpportunity));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadOpportunity();
    return () => { cancelled = true; };
  }, [id]);

  const set = k => v => setForm(p => ({ ...p, [k]: v }));
  const showToast = (msg, type) => { setToast({ msg, type }); setTimeout(() => setToast(null), 3500); };
  const save = async () => {
    const stageKey = STAGE_TO_KEY[form.stage];
    if (id && stageKey) {
      try {
        if (String(id).startsWith("lead-")) {
          const leadId = String(id).replace("lead-", "");
          await updateLeadDetails(leadId, { leadStatus: stageKey });
        } else {
          await updateOpportunity(id, {
            stage: stageKey,
            ...(form.businessVertical ? { businessVert: form.businessVertical } : {}),
          });
        }
        setEditing(false);
        showToast("Changes saved successfully!", "success");
      } catch (err) {
        showToast(err.message || "Failed to save — please try again", "error");
      }
    } else {
      setEditing(false);
      showToast("Changes saved successfully!", "success");
    }
  };
  const discard = () => { setForm(mapOpportunityToForm(opportunity || {})); setEditing(false); showToast("Changes discarded.", "error"); };

  const handleStageUpdate = async ({ stage, reason, note }) => {
    const prev = form.stage;
    const prevStatus = form.status;
    const isFinal = STAGE_FLOW.find(s => s.id === stage)?.isFinal;

    // Optimistic update
    setForm(p => ({ ...p, stage, status: isFinal ? (stage === "Won" ? "Active" : "Inactive") : "Active" }));

    const stageKey = STAGE_TO_KEY[stage];
    if (stageKey && id) {
      if (String(id).startsWith("lead-")) {
        const leadId = String(id).replace("lead-", "");
        try {
          await updateLeadDetails(leadId, { leadStatus: stageKey });
          setActivities(p => [{
            id: Date.now(), type: "stage", user: actorName, init: actorInit, time: "Just now",
            text: `Stage updated: ${prev} → ${stage}.${reason ? " Reason: " + reason : ""}${note ? " " + note : ""}`
          }, ...p]);
          showToast(`Stage updated to ${stage}`, "success");
        } catch (err) {
          // Revert on failure
          setForm(p => ({ ...p, stage: prev, status: prevStatus }));
          showToast(err.message || `Failed to update stage`, "error");
        }
      } else {
        try {
          await updateOpportunity(id, { stage: stageKey });
          setActivities(p => [{
            id: Date.now(), type: "stage", user: actorName, init: actorInit, time: "Just now",
            text: `Stage updated: ${prev} → ${stage}.${reason ? " Reason: " + reason : ""}${note ? " " + note : ""}`
          }, ...p]);
          showToast(`Stage updated to ${stage}`, "success");
        } catch (err) {
          // Revert on failure
          setForm(p => ({ ...p, stage: prev, status: prevStatus }));
          showToast(err.message || `Failed to update stage`, "error");
        }
      }
    } else {
      showToast(`Stage updated to ${stage}`, "success");
    }
  };

  const handleReassign = ({ newOwner, note }) => {
    setForm(p => ({ ...p, owner: newOwner, ownerInit: initials(newOwner) }));
    setActivities(p => [{
      id: Date.now(), type: "edit", user: actorName, init: actorInit, time: "Just now",
      text: `Lead reassigned to ${newOwner}.${note ? " " + note : ""}`
    }, ...p]);
    showToast(`Reassigned to ${newOwner}`, "success");
  };

  const addNote = () => {
    if (!noteText.trim()) return;
    setActivities(p => [{ id: Date.now(), type: "note", user: actorName, init: actorInit, time: "Just now", text: noteText }, ...p]);
    setNoteText("");
    showToast("Note added!", "success");
  };

  const E = editing;

  const ACT_ICON = { edit: "✏️", note: "💬", link: "🔗", create: "✨", stage: "📊" };
  const ACT_BG = { edit: "bg-amber-50", note: "bg-blue-50", link: "bg-violet-50", create: "bg-green-50", stage: "bg-fuchsia-50" };

  const tabs = [
    { id: "details", label: "Lead Details", icon: "👤" },
    { id: "opportunity", label: "Opportunity", icon: "💼" },
    { id: "documents", label: "Documents", icon: "📎", count: attachments.length },
    { id: "activity", label: "Activity", icon: "⏱", count: activities.length },
  ];

  const opp = opportunity || {};
  const oppType = opportunityTypeToLabel(opp.oppType) || opp.type || "";
  const serviceValue = Number(opp.craftEdgeSummon || opp.craftEdgeServices || opp.serviceValue || 0);
  const infraValue = Number(opp.thirdPartyInfra || 0);
  const thirdPartyValue = Number(opp.thirdPartyServices || 0);
  const miscValue = Number(opp.miscellaneous || 0);
  const tcv = Number(opp.tcv) || toCurrencyValue(serviceValue, infraValue, thirdPartyValue, miscValue);

  if (loading && !form.linkedOppId) {
    return (
      <div className="min-h-screen bg-gray-100 font-sans flex items-center justify-center">
        <div className="bg-white border border-gray-200 rounded-xl px-5 py-4 text-sm font-semibold text-gray-600 shadow-sm">
          Loading opportunity details...
        </div>
      </div>
    );
  }

  if (error && !form.linkedOppId) {
    return (
      <div className="min-h-screen bg-gray-100 font-sans flex items-center justify-center p-6">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm font-semibold text-red-800">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 font-sans">
      <style>{`@keyframes slideUp { from { opacity:0; transform:translateY(10px); } to { opacity:1; transform:translateY(0); } }`}</style>

      {/* STICKY NAVBAR */}
      <div className="sticky top-0 z-40 bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-screen-xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
          {/* Left: breadcrumb + badges */}
          <div className="flex items-center gap-3 min-w-0">
            {onBack && (
              <button onClick={onBack} className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 text-sm flex-shrink-0 transition-colors">←</button>
            )}
            <nav className="flex items-center gap-1.5 text-sm">
              {onBack && <span className="text-gray-500 cursor-pointer hover:text-gray-700 font-medium" onClick={onBack}>Leads</span>}
              {onBack && <span className="text-gray-300">/</span>}
              <span className="font-bold text-gray-900">{form.id}</span>
            </nav>
            <div className="w-px h-5 bg-gray-200" />
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm font-bold text-gray-900 truncate">{form.firstName} {form.lastName}</span>
              <StageBadge stage={form.stage} />
              <StageBadge stage={form.status} />
            </div>
          </div>

          {/* Right: owner + actions */}
          <div className="flex items-center gap-3 flex-shrink-0">
            <button onClick={() => setShowReassign(true)} className="flex items-center gap-2 hover:bg-gray-50 rounded-lg px-2 py-1.5 transition-colors">
              <Avatar init={form.ownerInit} size={24} />
              <span className="text-xs font-semibold text-gray-700 hidden sm:block">{form.owner}</span>
            </button>
            {E ? (
              <div className="flex gap-2">
                <button onClick={discard} className="px-3 py-1.5 text-xs font-bold text-red-600 border border-red-200 rounded-lg bg-white hover:bg-red-50 transition-colors">✕ Discard</button>
                <button onClick={save} className="px-3 py-1.5 text-xs font-bold text-white rounded-lg bg-amber-900 hover:bg-amber-800 transition-colors">💾 Save</button>
              </div>
            ) : (
              <button onClick={() => setEditing(true)} className="px-3 py-1.5 text-xs font-bold text-white rounded-lg bg-amber-900 hover:bg-amber-800 transition-colors flex items-center gap-1.5">
                ✏️ Edit
              </button>
            )}
          </div>
        </div>
      </div>

      {/* BODY */}
      <div className="max-w-screen-xl mx-auto px-6 py-5 grid grid-cols-1 lg:grid-cols-[1fr_272px] gap-5">

        {/* ── LEFT PANEL ── */}
        <div>
          {/* TABS */}
          <div className="flex border-b border-gray-200 mb-4 overflow-x-auto">
            {tabs.map(t => (
              <button key={t.id} onClick={() => setActiveTab(t.id)}
                className={`flex items-center gap-1.5 px-4 py-2.5 text-sm whitespace-nowrap border-b-2 transition-colors outline-none
                  ${activeTab === t.id ? "border-amber-900 text-amber-900 font-bold" : "border-transparent text-gray-500 font-medium hover:text-gray-700"}`}>
                <span>{t.icon}</span>
                {t.label}
                {t.count !== undefined && (
                  <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full ${activeTab === t.id ? "bg-amber-100 text-amber-800" : "bg-gray-100 text-gray-500"}`}>{t.count}</span>
                )}
              </button>
            ))}
          </div>

          {/* ─── TAB: LEAD DETAILS ─── */}
          {activeTab === "details" && (
            <>
              <Card icon="📋" title="Lead Information">
                <div className="grid grid-cols-2 gap-4">
                  <F label="Lead ID" value={form.id} />
                  <F label="Request No" value={form.reqNo} />
                  {E ? <EF label="First Name" value={form.firstName} onChange={set("firstName")} /> : <F label="First Name" value={form.firstName} />}
                  {E ? <EF label="Last Name" value={form.lastName} onChange={set("lastName")} /> : <F label="Last Name" value={form.lastName} />}
                  {E ? <EF label="Email" value={form.email} onChange={set("email")} type="email" /> : <F label="Email" value={form.email} />}
                  {E ? <EF label="Phone No" value={form.phoneNo} onChange={set("phoneNo")} /> : <F label="Phone No" value={form.phoneNo} />}
                  <SF label="Status" value={form.status} onChange={set("status")} options={["Active", "Inactive", "Pending"]} editing={E} />
                  <SF label="Stage" value={form.stage} onChange={set("stage")} options={STAGE_FLOW.map(s => s.id)} editing={E} />
                  {E ? <EF label="Area of Interest" value={form.areaOfInt} onChange={set("areaOfInt")} /> : <F label="Area of Interest" value={form.areaOfInt} />}
                  {E ? <EF label="Category" value={form.category} onChange={set("category")} /> : <F label="Category" value={form.category} />}
                  {E ? <EF label="Sub-Category" value={form.subCategory} onChange={set("subCategory")} /> : <F label="Sub-Category" value={form.subCategory} />}
                  <SF label="Business Vertical" value={form.businessVertical} onChange={set("businessVertical")} options={["CEA", "CES", "CEC"]} editing={E} />
                </div>
              </Card>

              <Card icon="🏢" title="Client Organisation" accent>
                <div className="grid grid-cols-2 gap-4">
                  {E ? <EF label="Organisation Name" value={form.orgName} onChange={set("orgName")} /> : <F label="Organisation Name" value={form.orgName} />}
                  {E ? <EF label="Organisation Type" value={form.orgType} onChange={set("orgType")} /> : <F label="Organisation Type" value={form.orgType} />}
                  <div className="col-span-2">
                    {E ? <EF label="Organisation Address" value={form.orgAddress} onChange={set("orgAddress")} /> : <F label="Organisation Address" value={form.orgAddress} />}
                  </div>
                  {E ? <EF label="Website URL" value={form.url} onChange={set("url")} /> : <F label="Website URL" value={form.url} />}
                  <div className="col-span-2 border-t border-gray-100" />

                  {E ? <EF label="POC Name" value={form.pocName} onChange={set("pocName")} /> : <F label="POC Name" value={form.pocName} />}
                  {E ? <EF label="POC Designation" value={form.pocDesig} onChange={set("pocDesig")} /> : <F label="POC Designation" value={form.pocDesig} />}
                  {E ? <EF label="POC Email" value={form.pocEmail} onChange={set("pocEmail")} type="email" /> : <F label="POC Email" value={form.pocEmail} />}
                  {E ? <EF label="POC Phone" value={form.pocPhone} onChange={set("pocPhone")} /> : <F label="POC Phone" value={form.pocPhone} />}
                  <div className="col-span-2 border-t border-gray-100" />

                  {E ? <EF label="CIN" value={form.cin} onChange={set("cin")} /> : <F label="CIN" value={form.cin} mono />}
                  {E ? <EF label="PAN / TAN" value={form.panTan} onChange={set("panTan")} /> : <F label="PAN / TAN" value={form.panTan} mono />}
                  {E ? <EF label="GST Number" value={form.gst} onChange={set("gst")} /> : <F label="GST Number" value={form.gst} mono />}
                  <div className="col-span-2 border-t border-gray-100" />

                  {E ? <EF label="Auth Signatory Name" value={form.authSigName} onChange={set("authSigName")} /> : <F label="Auth Signatory Name" value={form.authSigName} />}
                  {E ? <EF label="Auth Sig Designation" value={form.authSigDesig} onChange={set("authSigDesig")} /> : <F label="Auth Sig Designation" value={form.authSigDesig} />}
                  {E ? <EF label="Auth Sig Phone" value={form.authSigPhone} onChange={set("authSigPhone")} /> : <F label="Auth Sig Phone" value={form.authSigPhone} />}
                  {E ? <EF label="Auth Sig Email" value={form.authSigEmail} onChange={set("authSigEmail")} type="email" /> : <F label="Auth Sig Email" value={form.authSigEmail} />}
                  <div className="col-span-2 border-t border-gray-100" />

                  {E ? (
                    <EF label="Organisation Rating (1–10)" value={form.orgRating} onChange={v => set("orgRating")(Number(v))} type="number" />
                  ) : (
                    <div>
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Organisation Rating</p>
                      <div className="flex items-center gap-3 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
                        <div className="flex gap-1">
                          {Array.from({ length: 10 }, (_, i) => (
                            <div key={i} className={`w-5 h-1.5 rounded-full ${i < form.orgRating ? "bg-amber-600" : "bg-gray-200"}`} />
                          ))}
                        </div>
                        <span className="text-sm font-bold text-amber-700">{form.orgRating}/10</span>
                      </div>
                    </div>
                  )}
                  {E ? <EF label="Area of Business" value={form.areaOfBusiness} onChange={set("areaOfBusiness")} /> : <F label="Area of Business" value={form.areaOfBusiness} />}
                  <SF label="Competitor to CW" value={form.competitorToCW} onChange={set("competitorToCW")} options={["Y", "N"]} editing={E} />
                </div>
              </Card>

              <Card icon="📝" title="Notes">
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                    Notes <span className="text-gray-300 font-normal normal-case">(Max 1000 chars)</span>
                  </p>
                  {E ? (
                    <div className="relative">
                      <textarea value={form.notes} onChange={e => set("notes")(e.target.value.slice(0, 1000))} rows={5}
                        className="w-full text-sm text-gray-900 border border-gray-200 rounded-xl px-3 py-2.5 outline-none resize-y focus:border-amber-500 focus:ring-1 focus:ring-amber-200 transition-colors" />
                      <span className="absolute bottom-2.5 right-3 text-xs text-gray-400">{(form.notes || "").length}/1000</span>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-800 bg-gray-50 border border-gray-200 rounded-xl px-3 py-3 leading-relaxed min-h-16">{form.notes}</p>
                  )}
                </div>
              </Card>
            </>
          )}

          {/* ─── TAB: OPPORTUNITY ─── */}
          {activeTab === "opportunity" && (
            form.linkedOppId ? (
              <>
                <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 mb-4">
                  <span className="text-sm">🔗</span>
                  <span className="text-sm font-semibold text-amber-800">Linked Opportunity:</span>
                  <span className="text-sm font-bold text-amber-700 underline cursor-pointer">{form.linkedOppId}</span>
                </div>
                <Card icon="📋" title="Opportunity Information">
                  <div className="grid grid-cols-2 gap-4">
                    <F label="Opportunity No" value={opp.oppNo || opp.id} />
                    <F label="Owner" value={form.owner} />
                    <F label="Type" value={oppType} />
                    <F label="Team ID" value={opp.teamId} />
                    <F label="Sector" value={opp.sector} />
                    <F label="Team Members" value={opp.teamMembers} />
                    <F label="Created By" value={opp.createdBy || opp.createdByName} />
                    <F label="Created Date" value={formatDate(opp.createDate || opp.createdAt)} />
                    <div className="col-span-2"><F label="Scope" value={opp.scope} /></div>
                  </div>
                </Card>
                <Card icon="💰" title="Commercial Details">
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <F label="Contract Duration" value={opp.contractDuration ? `${opp.contractDuration} months` : ""} />
                    <F label="Contract Type" value={opp.contractType} />
                    <F label="Start Date" value={formatDate(opp.contractStartDate)} />
                    <F label="End Date" value={formatDate(opp.contractClosureDate || opp.closureDate)} />
                    <F label="Seats" value={opp.seats || opp.seatCount} />
                    <F label="Unit Cost" value={opp.unitCost ? `? ${Number(opp.unitCost).toLocaleString("en-IN")}` : ""} />
                    <F label="CraftEdge Services" value={serviceValue ? `? ${serviceValue.toLocaleString("en-IN")}` : ""} />
                    <F label="3rd Party Infra" value={infraValue ? `? ${infraValue.toLocaleString("en-IN")}` : ""} />
                    <F label="Miscellaneous" value={miscValue ? `? ${miscValue.toLocaleString("en-IN")}` : ""} />
                    <F label="Win Probability" value={opp.winProb != null ? `${opp.winProb}%` : ""} />
                  </div>
                  <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                    <p className="text-xs font-bold text-green-700 uppercase tracking-wide mb-1">Total Contract Value (TCV)</p>
                    <p className="text-2xl font-bold text-green-800">
                      ₹ {tcv.toLocaleString("en-IN")}
                    </p>
                  </div>
                </Card>
              </>
            ) : (
              <div className="bg-white border-2 border-dashed border-gray-200 rounded-xl p-12 text-center">
                <div className="text-4xl mb-3">💼</div>
                <p className="text-base font-bold text-gray-800 mb-1">No Opportunity Linked</p>
                <p className="text-sm text-gray-500 mb-4">Create an opportunity to track commercial details.</p>
                <button className="px-5 py-2.5 text-sm font-bold text-white bg-amber-900 hover:bg-amber-800 rounded-xl transition-colors">+ Create Opportunity</button>
              </div>
            )
          )}

          {/* ─── TAB: DOCUMENTS ─── */}
          {activeTab === "documents" && (
            <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center text-sm">📎</div>
                  <h3 className="text-sm font-bold text-gray-900">Documents</h3>
                  <span className="bg-amber-100 text-amber-800 text-xs font-bold px-2 py-0.5 rounded-full">{attachments.length}</span>
                </div>
                <button onClick={() => setShowUpload(true)}
                  className="px-3 py-1.5 text-xs font-bold text-white bg-amber-900 hover:bg-amber-800 rounded-lg transition-colors">
                  ↑ Upload
                </button>
              </div>
              {attachments.length === 0 ? (
                <div onClick={() => setShowUpload(true)} className="border-2 border-dashed border-gray-200 rounded-xl p-12 text-center cursor-pointer hover:border-amber-300 transition-colors">
                  <p className="text-sm font-semibold text-gray-500">No documents uploaded yet</p>
                  <p className="text-xs text-gray-400 mt-1">Click to upload</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {attachments.map(a => (
                    <div key={a.id} className="flex items-center gap-3 p-3 bg-gray-50 border border-gray-200 rounded-xl">
                      <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center text-xs font-bold text-red-700">
                        {a.name.split(".").pop().toUpperCase().slice(0, 3)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-gray-900 truncate">{a.name}</p>
                        <p className="text-xs text-gray-500">{(a.size / 1024).toFixed(1)} KB · {a.uploadedAt} · {a.uploadedBy}</p>
                      </div>
                      <button onClick={() => { setAttachments(p => p.filter(x => x.id !== a.id)); showToast("File removed.", "error"); }}
                        className="text-gray-300 hover:text-red-400 text-base transition-colors">🗑</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ─── TAB: ACTIVITY ─── */}
          {activeTab === "activity" && (
            <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center text-sm">⏱</div>
                  <h3 className="text-sm font-bold text-gray-900">Activity Timeline</h3>
                  <span className="bg-gray-100 text-gray-600 text-xs font-bold px-2 py-0.5 rounded-full">{activities.length}</span>
                </div>
                <button onClick={() => setShowStageModal(true)}
                  className="px-3 py-1.5 text-xs font-bold text-white bg-amber-900 hover:bg-amber-800 rounded-lg transition-colors">
                  📊 Update Stage
                </button>
              </div>

              {/* Inline note composer */}
              <div className="mb-5 bg-blue-50 border border-blue-200 rounded-xl p-3">
                <textarea value={noteText} onChange={e => setNoteText(e.target.value)}
                  placeholder="Add a note…" rows={2}
                  className="w-full text-sm text-gray-900 bg-white border border-blue-200 rounded-lg px-3 py-2 outline-none resize-none focus:border-blue-400 focus:ring-1 focus:ring-blue-100 transition-colors mb-2" />
                <div className="flex justify-end">
                  <button onClick={addNote} disabled={!noteText.trim()}
                    className={`px-4 py-1.5 text-xs font-bold text-white rounded-lg transition-colors ${noteText.trim() ? "bg-amber-900 hover:bg-amber-800" : "bg-gray-300 cursor-not-allowed"}`}>
                    💬 Save Note
                  </button>
                </div>
              </div>

              {/* Timeline */}
              <div className="relative">
                <div className="absolute left-4 top-0 bottom-0 w-px bg-gray-100" />
                <div className="space-y-5">
                  {activities.map((act, i) => (
                    <div key={act.id || i} className="relative flex gap-4">
                      <div className={`w-9 h-9 rounded-full ${ACT_BG[act.type] || "bg-gray-50"} flex items-center justify-center flex-shrink-0 z-10 text-sm border-2 border-white`}>
                        {ACT_ICON[act.type] || "•"}
                      </div>
                      <div className="flex-1 pt-1.5">
                        <div className="flex flex-wrap items-center gap-2 mb-0.5">
                          <span className="text-sm font-bold text-gray-900">{act.user}</span>
                          <span className="text-xs text-gray-400">{act.time}</span>
                        </div>
                        <p className="text-sm text-gray-700 leading-relaxed">{act.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── RIGHT SIDEBAR ── */}
        <div className="space-y-4 lg:sticky lg:top-20 lg:self-start">

          {/* Pipeline Stage */}
          <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Pipeline Stage</p>
              <button onClick={() => setShowStageModal(true)}
                className="text-xs font-bold text-amber-800 bg-amber-100 border border-amber-200 px-2.5 py-1 rounded-lg hover:bg-amber-200 transition-colors">
                Update →
              </button>
            </div>
            <div className="space-y-1">
              {STAGE_FLOW.map((s, i) => {
                const isCurrent = form.stage === s.id;
                const isPast = STAGE_FLOW.findIndex(x => x.id === form.stage) > i;
                const st = STAGE_STYLES[s.id] || STAGE_STYLES["Enquiry"];
                return (
                  <div key={s.id} className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border transition-colors ${isCurrent ? `${st.card} border-opacity-100` : "border-transparent"}`}>
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 transition-colors
                      ${isCurrent ? st.dot + " text-white" : isPast ? "bg-gray-300 text-white" : "bg-gray-100 text-gray-400"}`}>
                      {isPast ? "✓" : isCurrent ? "●" : i + 1}
                    </div>
                    <span className={`text-xs font-${isCurrent ? "bold" : "medium"} flex-1 ${isCurrent ? st.text : isPast ? "text-gray-400 line-through" : "text-gray-600"}`}>{s.label}</span>
                    {s.isFinal && <span className="text-xs text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded-md">Final</span>}
                    {isCurrent && <span className={`text-xs font-bold ${st.text} bg-white border border-current px-1.5 py-0.5 rounded-md`}>NOW</span>}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Lead Info */}
          <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Lead Info</p>
            <div className="space-y-2.5">
              {[
                { label: "Lead ID", val: form.id },
                { label: "Status", val: form.status, badge: "stage" },
                { label: "Stage", val: form.stage, badge: "stage" },
                { label: "Vertical", val: form.businessVertical, badge: "vertical" },
                { label: "Owner", val: form.owner, avatar: true, init: form.ownerInit },
                { label: "Organisation", val: form.orgName },
                { label: "Linked Opp", val: form.linkedOppId, link: true },
                { label: "Created", val: form.createdDate },
              ].map(({ label, val, badge, link, avatar, init }) => (
                <div key={label} className="flex items-center justify-between gap-2">
                  <span className="text-xs text-gray-500 font-medium flex-shrink-0">{label}</span>
                  {badge === "stage" ? <StageBadge stage={val} />
                    : badge === "vertical" ? <VerticalBadge vertical={val} />
                    : link ? <span className="text-xs font-bold text-blue-600 cursor-pointer hover:underline">{val || "—"}</span>
                    : avatar ? (
                      <button onClick={() => setShowReassign(true)} className="flex items-center gap-1.5 hover:bg-gray-50 rounded-lg px-1 py-0.5 transition-colors">
                        <Avatar init={init} size={18} />
                        <span className="text-xs font-semibold text-gray-800">{val}</span>
                      </button>
                    ) : <span className="text-xs font-bold text-gray-900 text-right">{val || "—"}</span>}
                </div>
              ))}
            </div>

            <div className="border-t border-gray-100 mt-3 pt-3 space-y-2">
              {[
                { label: "📊 Update Stage", action: () => setShowStageModal(true), primary: true },
                { label: "🔄 Reassign", action: () => setShowReassign(true) },
                { label: "✏️ Edit Lead", action: () => setEditing(true) },
                { label: "📎 Upload Doc", action: () => { setActiveTab("documents"); setShowUpload(true); } },
              ].map(({ label, action, primary }) => (
                <button key={label} onClick={action}
                  className={`w-full text-left text-xs font-bold px-3 py-2 rounded-lg border transition-colors
                    ${primary ? "bg-amber-900 text-white border-amber-900 hover:bg-amber-800" : "bg-white text-gray-700 border-gray-200 hover:border-amber-300 hover:text-amber-800"}`}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Contact */}
          <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Contact</p>
            <div className="space-y-2.5">
              <a href={`mailto:${form.email}`} className="flex items-center gap-2 text-xs font-medium text-blue-600 hover:underline truncate">
                <span>✉️</span>{form.email}
              </a>
              <a href={`tel:${form.phoneNo}`} className="flex items-center gap-2 text-xs font-medium text-gray-800 hover:text-amber-800">
                <span>📞</span>{form.phoneNo}
              </a>
              {form.url && (
                <a href={form.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-xs font-medium text-gray-800 hover:text-amber-800 truncate">
                  <span>🌐</span>{form.url.replace("https://", "")}
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* MODALS */}
      {showStageModal && (
        <StageUpdateModal currentStage={form.stage} onClose={() => setShowStageModal(false)} onUpdate={handleStageUpdate} />
      )}
      {showReassign && (
        <ReassignModal currentOwner={form.owner} onClose={() => setShowReassign(false)} onReassign={handleReassign} />
      )}
      {showUpload && (
        <UploadModal onClose={() => setShowUpload(false)} onUpload={files => { setAttachments(p => [...p, ...files]); showToast(`${files.length} file(s) uploaded!`, "success"); }} />
      )}
      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
