import { useRef, useEffect, useState, useCallback, useMemo, useContext } from "react";
import {
  ChevronLeft, ChevronRight, AlertCircle, Clock, List,
  ChevronDown, CheckCircle, XCircle, X, Search
} from "lucide-react";
import { getPendingApprovals, submitApprovalDecision, convertLeadToOpportunity } from "../../bde/services/leadApi";
import { AuthContext } from "../../context/AuthContext";
import { getBdeUsers } from "../../services/userApi";

// ─── Line Chart ───────────────────────────────────────────────────────────────

function LineChartCanvas({ data, labels }) {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const W = canvas.width, H = canvas.height;
    const pad = { top: 20, right: 20, bottom: 30, left: 30 };
    ctx.clearRect(0, 0, W, H);
    const max = Math.max(...data) * 1.2 || 10;
    const chartW = W - pad.left - pad.right;
    const chartH = H - pad.top - pad.bottom;
    const steps = 4;
    ctx.strokeStyle = "#e5e7eb"; ctx.lineWidth = 1;
    for (let i = 0; i <= steps; i++) {
      const y = pad.top + (chartH / steps) * i;
      ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(pad.left + chartW, y); ctx.stroke();
      ctx.fillStyle = "#9ca3af"; ctx.font = "10px sans-serif"; ctx.textAlign = "right";
      ctx.fillText(Math.round(max - (max / steps) * i), pad.left - 5, y + 3);
    }
    ctx.fillStyle = "#9ca3af"; ctx.font = "10px sans-serif"; ctx.textAlign = "center";
    labels.forEach((lbl, i) => {
      const x = pad.left + (chartW / (labels.length - 1)) * i;
      ctx.fillText(lbl, x, H - 5);
    });
    const points = data.map((v, i) => ({
      x: pad.left + (chartW / (data.length - 1)) * i,
      y: pad.top + chartH - (v / max) * chartH,
    }));
    const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + chartH);
    grad.addColorStop(0, "rgba(239,68,68,0.15)");
    grad.addColorStop(1, "rgba(239,68,68,0)");
    ctx.beginPath(); ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      const cp = { x: (points[i - 1].x + points[i].x) / 2, y: (points[i - 1].y + points[i].y) / 2 };
      ctx.quadraticCurveTo(points[i - 1].x, points[i - 1].y, cp.x, cp.y);
    }
    ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
    ctx.lineTo(points[points.length - 1].x, pad.top + chartH);
    ctx.lineTo(points[0].x, pad.top + chartH);
    ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
    ctx.beginPath(); ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      const cp = { x: (points[i - 1].x + points[i].x) / 2, y: (points[i - 1].y + points[i].y) / 2 };
      ctx.quadraticCurveTo(points[i - 1].x, points[i - 1].y, cp.x, cp.y);
    }
    ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
    ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 2; ctx.stroke();
  }, [data, labels]);
  return <canvas ref={canvasRef} width={400} height={200} className="w-full h-full" />;
}

// ─── Bar Chart ────────────────────────────────────────────────────────────────

const BAR_DATA = {
  week: {
    labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    datasets: [
      { label: "Training",           data: [3, 4, 2, 5, 3, 1, 2], color: "#22c55e" },
      { label: "Partnership Program",data: [2, 3, 4, 2, 5, 2, 3], color: "#3b82f6" },
      { label: "Services",           data: [1, 2, 3, 1, 2, 1, 1], color: "#a855f7" },
      { label: "Consulting",         data: [1, 1, 2, 3, 1, 0, 1], color: "#f59e0b" },
    ],
    periodLabel: "Last 7 days",
  },
  month: {
    labels: ["W1", "W2", "W3", "W4"],
    datasets: [
      { label: "Training",           data: [14, 18, 12, 16], color: "#22c55e" },
      { label: "Partnership Program",data: [10, 14, 16, 12], color: "#3b82f6" },
      { label: "Services",           data: [7,  9,  8,  11], color: "#a855f7" },
      { label: "Consulting",         data: [5,  7,  6,  8],  color: "#f59e0b" },
    ],
    periodLabel: "Last 30 days",
  },
  year: {
    labels: ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],
    datasets: [
      { label: "Training",           data: [42,38,51,47,55,60,44,49,53,58,62,70], color: "#22c55e" },
      { label: "Partnership Program",data: [30,35,40,38,45,50,42,38,44,52,55,60], color: "#3b82f6" },
      { label: "Services",           data: [20,22,28,25,30,35,28,24,30,34,38,42], color: "#a855f7" },
      { label: "Consulting",         data: [15,18,20,22,25,28,20,17,22,28,30,35], color: "#f59e0b" },
    ],
    periodLabel: "Last 12 months",
  },
};

function ApprovalBarChart() {
  const canvasRef = useRef(null);
  const [range, setRange] = useState("week");
  const [tooltip, setTooltip] = useState(null);
  const barsRef = useRef([]);

  const draw = useCallback((ctx, W, H, d) => {
    const pad = { top: 20, right: 16, bottom: 36, left: 36 };
    ctx.clearRect(0, 0, W, H);
    const chartW = W - pad.left - pad.right;
    const chartH = H - pad.top - pad.bottom;
    const allVals = d.datasets.flatMap((ds) => ds.data);
    const max = Math.max(...allVals) * 1.25 || 10;
    const steps = 4;
    ctx.strokeStyle = "#e5e7eb"; ctx.lineWidth = 0.8;
    ctx.font = "10px sans-serif"; ctx.fillStyle = "#9ca3af"; ctx.textAlign = "right";
    for (let i = 0; i <= steps; i++) {
      const y = pad.top + (chartH / steps) * i;
      ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(pad.left + chartW, y); ctx.stroke();
      ctx.fillText(Math.round(max - (max / steps) * i), pad.left - 6, y + 3);
    }
    const numLabels = d.labels.length;
    const groupW = chartW / numLabels;
    const dsCount = d.datasets.length;
    const barPad = groupW * 0.12;
    const totalBarW = groupW - barPad * 2;
    const barW = totalBarW / dsCount;
    const bars = [];
    d.datasets.forEach((ds, di) => {
      ds.data.forEach((v, li) => {
        const x = pad.left + groupW * li + barPad + barW * di;
        const barH = (v / max) * chartH;
        const y = pad.top + chartH - barH;
        const r = Math.min(3, barW / 2);
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + barW - r, y);
        ctx.quadraticCurveTo(x + barW, y, x + barW, y + r);
        ctx.lineTo(x + barW, y + barH);
        ctx.lineTo(x, y + barH);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
        ctx.fillStyle = ds.color + "cc";
        ctx.fill();
        ctx.strokeStyle = ds.color;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        bars.push({ x, y, w: barW, h: barH, bottomY: pad.top + chartH, label: d.labels[li], ds: ds.label, color: ds.color, val: v, groupIdx: li });
      });
    });
    barsRef.current = bars;
    ctx.fillStyle = "#9ca3af"; ctx.font = "10px sans-serif"; ctx.textAlign = "center";
    d.labels.forEach((lbl, i) => {
      const x = pad.left + groupW * i + groupW / 2;
      ctx.fillText(lbl, x, H - 8);
    });
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    draw(ctx, canvas.width, canvas.height, BAR_DATA[range]);
    setTooltip(null);
  }, [range, draw]);

  const handleMouseMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;
    const hit = barsRef.current.find((b) => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.bottomY);
    if (hit) {
      const d = BAR_DATA[range];
      const groupBars = barsRef.current.filter((b) => b.groupIdx === hit.groupIdx);
      const items = d.datasets.map((ds) => {
        const gb = groupBars.find((b) => b.ds === ds.label);
        return { label: ds.label, color: ds.color, val: gb ? gb.val : 0 };
      });
      const total = items.reduce((s, i) => s + i.val, 0);
      setTooltip({ x: e.clientX, y: e.clientY, label: hit.label, items, total });
    } else {
      setTooltip(null);
    }
  };

  const d = BAR_DATA[range];

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
      <div className="flex items-start justify-between gap-3 mb-3 flex-wrap">
        <div>
          <h2 className="text-sm font-semibold text-gray-700">Approvals by Category</h2>
          <p className="text-xs text-gray-400 mt-0.5">{d.periodLabel}</p>
        </div>
        <div className="flex bg-gray-100 rounded-lg p-0.5 gap-0.5">
          {["week", "month", "year"].map((r) => (
            <button key={r} onClick={() => setRange(r)}
              className={`px-3 py-1 text-xs rounded-md font-medium capitalize transition-colors ${range === r ? "bg-white text-gray-800 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
              {r}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-3 mb-3">
        {d.datasets.map((ds) => (
          <span key={ds.label} className="flex items-center gap-1.5 text-xs text-gray-500">
            <span className="w-2.5 h-2.5 rounded-sm inline-block flex-shrink-0" style={{ background: ds.color }} />
            {ds.label}
          </span>
        ))}
      </div>
      <div className="h-48 relative">
        <canvas ref={canvasRef} width={600} height={200} className="w-full h-full cursor-crosshair"
          onMouseMove={handleMouseMove} onMouseLeave={() => setTooltip(null)} />
        {tooltip && (
          <div className="fixed z-50 bg-white border border-gray-200 rounded-xl shadow-lg px-3 py-2.5 text-xs pointer-events-none min-w-[140px]"
            style={{ left: tooltip.x + 14, top: tooltip.y - 24 }}>
            <div className="text-gray-400 mb-1.5 font-semibold text-xs">{tooltip.label}</div>
            {tooltip.items.map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-4 mb-0.5">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-sm flex-shrink-0" style={{ background: item.color }} />
                  <span className="text-gray-600">{item.label}</span>
                </span>
                <span className="font-semibold text-gray-800">{item.val}</span>
              </div>
            ))}
            <div className="border-t border-gray-100 mt-1.5 pt-1.5 flex justify-between text-gray-500">
              <span>Total</span>
              <span className="font-semibold text-gray-800">{tooltip.total}</span>
            </div>
          </div>
        )}
      </div>
      <div className="grid grid-cols-4 gap-2 mt-4">
        {d.datasets.map((ds) => {
          const total = ds.data.reduce((a, b) => a + b, 0);
          return (
            <div key={ds.label} className="text-center bg-gray-50 rounded-xl py-2.5 px-1">
              <div className="w-2 h-2 rounded-sm mx-auto mb-1" style={{ background: ds.color }} />
              <div className="text-xs text-gray-500 truncate">{ds.label}</div>
              <div className="text-lg font-bold text-gray-800 leading-tight">{total}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Static Data ──────────────────────────────────────────────────────────────

const CATEGORIES = ["All Categories", "Training", "Partnership Program", "Services", "Consulting"];

const EXEC_COLORS = ["bg-blue-500","bg-amber-500","bg-teal-500","bg-pink-500","bg-indigo-500","bg-green-500","bg-rose-500","bg-purple-500"];

const urgencyLineData   = [2, 3, 5, 8, 7, 6, 4, 3, 2, 4, 6, 8, 7, 5, 4];
const urgencyLineLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const categoryStyle = {
  "Consulting":          "bg-blue-100 text-blue-700",
  "Training":            "bg-green-100 text-green-700",
  "Services":            "bg-purple-100 text-purple-700",
  "Partnership Program": "bg-amber-100 text-amber-700",
};

const avatarColor = {
  DM: "bg-blue-500",
  EW: "bg-amber-500",
  JW: "bg-teal-500",
  SR: "bg-pink-500",
  KP: "bg-indigo-500",
};

// ─── Quick Approve Popup (with Reassign) ──────────────────────────────────────

function QuickApprovePopup({ lead, onConfirm, onCancel }) {
  const [note, setNote]         = useState("");
  const [search, setSearch]     = useState("");
  const [selected, setSelected] = useState(null);
  const [executives, setExecutives] = useState([]);

  useEffect(() => {
    getBdeUsers().then(users => setExecutives(
      users.map((u, i) => ({
        id:         u.id,
        name:       u.name || u.email || 'User',
        avatar:     (u.name || '').trim().split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 2) || '??',
        color:      EXEC_COLORS[i % EXEC_COLORS.length],
        leadsOwned: 0,
      }))
    )).catch(() => {});
  }, []);

  const filtered = useMemo(
    () => executives.filter((e) => e.name.toLowerCase().includes(search.toLowerCase())),
    [executives, search]
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">

        {/* Header */}
        <div className="bg-gradient-to-r from-green-50 to-emerald-50 px-6 py-5 border-b border-green-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
              <CheckCircle size={20} className="text-green-600" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 text-base">Approve Lead</h3>
              <p className="text-xs text-gray-500 mt-0.5">{lead.prospect}</p>
            </div>
          </div>
          <button onClick={onCancel}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-green-100 text-gray-400 hover:text-gray-600 transition-colors">
            <X size={16} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4 max-h-[80vh] overflow-y-auto">

          {/* Lead Info Card */}
          <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 flex items-center gap-3">
            <div className={`w-9 h-9 rounded-full ${avatarColor[lead.avatar] || "bg-gray-400"} flex items-center justify-center text-white text-xs font-bold flex-shrink-0`}>
              {lead.avatar}
            </div>
            <div>
              <p className="font-semibold text-sm text-gray-800">{lead.prospect}</p>
              <p className="text-xs text-gray-500">{lead.person}</p>
              <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-medium ${categoryStyle[lead.category] || "bg-gray-100 text-gray-600"}`}>
                {lead.category}
              </span>
            </div>
          </div>

          {/* Reassign Section */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2">
              Reassign to{" "}
              <span className="text-gray-400 font-normal normal-case">(optional)</span>
            </label>

            {/* Search Input */}
            <div className="relative mb-2">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search executive..."
                className="w-full pl-8 pr-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400 bg-white transition"
              />
            </div>

            {/* Executive List */}
            <div className="border border-gray-200 rounded-xl overflow-hidden divide-y divide-gray-100 max-h-44 overflow-y-auto">
              {filtered.length === 0 ? (
                <p className="text-center text-xs text-gray-400 py-5">No executives found</p>
              ) : (
                filtered.map((exec) => {
                  const isSelected = selected?.name === exec.name;
                  return (
                    <button
                      key={exec.name}
                      onClick={() => setSelected(isSelected ? null : exec)}
                      className={`w-full flex items-center justify-between px-4 py-2.5 text-left transition-colors ${
                        isSelected ? "bg-blue-50" : "hover:bg-gray-50"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className={`w-8 h-8 rounded-full ${exec.color} flex items-center justify-center text-white text-xs font-bold flex-shrink-0`}>
                          {exec.avatar}
                        </div>
                        <div className="text-left">
                          <p className={`text-sm font-medium leading-tight ${isSelected ? "text-blue-700" : "text-gray-800"}`}>
                            {exec.name}
                          </p>
                          <p className="text-xs text-gray-400">{exec.leadsOwned} leads owned</p>
                        </div>
                      </div>
                      {isSelected && <CheckCircle size={15} className="text-blue-600 flex-shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>

            {selected && (
              <p className="text-xs text-blue-600 mt-1.5 flex items-center gap-1">
                <CheckCircle size={11} />
                Assigned to <span className="font-semibold ml-0.5">{selected.name}</span>
              </p>
            )}
          </div>

          {/* Approval Note */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2">
              Approval Note{" "}
              <span className="text-gray-400 font-normal normal-case">(optional)</span>
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="Add comments for the sales executive..."
              className="w-full px-3 py-2.5 text-sm border border-gray-200 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-green-300 focus:border-green-400 bg-white transition"
            />
          </div>

          {/* Warning */}
          <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-xl px-3 py-3">
            <AlertCircle size={14} className="text-amber-500 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-amber-700 leading-relaxed">
              Once approved, this lead moves to active pipeline and the executive is notified immediately.
            </p>
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            <button onClick={onCancel}
              className="flex-1 px-4 py-2.5 text-sm font-semibold border border-gray-200 text-gray-600 rounded-xl hover:bg-gray-50 transition-colors">
              Cancel
            </button>
            <button onClick={() => onConfirm(note, selected)}
              className="flex-1 px-4 py-2.5 text-sm font-semibold bg-green-600 text-white rounded-xl hover:bg-green-700 transition-colors flex items-center justify-center gap-2">
              <CheckCircle size={15} /> Confirm Approve
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Toast ────────────────────────────────────────────────────────────────────

function Toast({ message, type, onClose }) {
  useEffect(() => {
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-xl text-sm font-semibold transition-all ${
      type === "success" ? "bg-green-600 text-white" : "bg-red-500 text-white"
    }`}>
      {type === "success" ? <CheckCircle size={16} /> : <XCircle size={16} />}
      {message}
      <button onClick={onClose} className="ml-1 opacity-70 hover:opacity-100">
        <X size={14} />
      </button>
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatCard({ icon, label, value, accent }) {
  const border = { red: "border-red-100", amber: "border-amber-100", gray: "border-gray-100" }[accent];
  return (
    <div className={`flex items-center gap-3 bg-white border ${border} rounded-xl px-4 py-2.5 shadow-sm min-w-[130px]`}>
      {icon}
      <div>
        <div className="text-xs text-gray-500">{label}</div>
        <div className="text-xl font-bold text-gray-800 leading-tight">{value}</div>
      </div>
    </div>
  );
}

function TabGroup({ active, onChange, tabs }) {
  return (
    <div className="flex bg-gray-100 rounded-lg p-0.5 gap-0.5">
      {tabs.map((t) => (
        <button key={t} onClick={() => onChange(t)}
          className={`px-3 py-1 text-xs rounded-md font-medium capitalize transition-colors ${
            active === t ? "bg-white text-gray-800 shadow-sm" : "text-gray-500 hover:text-gray-700"
          }`}>
          {t}
        </button>
      ))}
    </div>
  );
}

function UrgencyDot({ urgency }) {
  if (urgency === "urgent")  return <div className="w-2 h-2 rounded-full bg-red-500 flex-shrink-0" />;
  if (urgency === "warning") return <div className="w-2 h-2 rounded-full bg-amber-400 flex-shrink-0" />;
  return <div className="w-2 h-2 rounded-full bg-gray-200 flex-shrink-0" />;
}

function PendingBadge({ pending, urgency }) {
  if (urgency === "urgent")  return <span className="flex items-center gap-1 text-red-500 font-medium"><Clock size={12} /> {pending}</span>;
  if (urgency === "warning") return <span className="flex items-center gap-1 text-amber-500 font-medium"><Clock size={12} /> {pending}</span>;
  return <span className="text-gray-500">{pending}</span>;
}

function PageBtn({ children, active, onClick }) {
  return (
    <button onClick={onClick}
      className={`w-7 h-7 flex items-center justify-center rounded-lg text-xs font-medium transition-colors ${
        active ? "bg-blue-600 text-white" : "border border-gray-200 text-gray-600 hover:bg-gray-50"
      }`}>
      {children}
    </button>
  );
}

function LeadStatusBadge({ status }) {
  if (status === "approved") return (
    <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700">
      <CheckCircle size={11} /> Approved
    </span>
  );
  if (status === "dropped") return (
    <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-600">
      <XCircle size={11} /> Dropped
    </span>
  );
  return null;
}

// ─── Category Dropdown ────────────────────────────────────────────────────────

function CategoryDropdown({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 px-3 py-1.5 text-sm border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 transition-colors bg-white">
        {value} <ChevronDown size={13} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="absolute top-full mt-1 left-0 z-30 bg-white border border-gray-200 rounded-xl shadow-lg min-w-[170px] py-1 overflow-hidden">
          {CATEGORIES.map((cat) => (
            <button key={cat} onClick={() => { onChange(cat); setOpen(false); }}
              className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                value === cat ? "bg-blue-50 text-blue-700 font-medium" : "text-gray-700 hover:bg-gray-50"
              }`}>
              {cat}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Submitted By Dropdown ────────────────────────────────────────────────────

function SubmittedByDropdown({ value, onChange, names }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);
  const allOptions = useMemo(() => ["All Submitters", ...names], [names]);
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 px-3 py-1.5 text-sm border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 transition-colors bg-white">
        {value} <ChevronDown size={13} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="absolute top-full mt-1 left-0 z-30 bg-white border border-gray-200 rounded-xl shadow-lg min-w-[170px] py-1 overflow-hidden">
          {allOptions.map((name) => (
            <button key={name} onClick={() => { onChange(name); setOpen(false); }}
              className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                value === name ? "bg-blue-50 text-blue-700 font-medium" : "text-gray-700 hover:bg-gray-50"
              }`}>
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Sort Dropdown ────────────────────────────────────────────────────────────

const SORT_OPTIONS = ["Urgency", "Newest", "Oldest"];

function SortDropdown({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 px-3 py-1.5 text-sm border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 transition-colors bg-white">
        {value} <ChevronDown size={13} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="absolute top-full mt-1 right-0 z-30 bg-white border border-gray-200 rounded-xl shadow-lg min-w-[130px] py-1 overflow-hidden">
          {SORT_OPTIONS.map((opt) => (
            <button key={opt} onClick={() => { onChange(opt); setOpen(false); }}
              className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                value === opt ? "bg-blue-50 text-blue-700 font-medium" : "text-gray-700 hover:bg-gray-50"
              }`}>
              {opt}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

const ITEMS_PER_PAGE = 5;
const URGENCY_ORDER = { urgent: 0, warning: 1, null: 2, undefined: 2 };

const normalizeApiLead = (l) => {
  const createdMs = l.createdAt ? Date.now() - new Date(l.createdAt).getTime() : 0;
  const hours = createdMs / (1000 * 60 * 60);
  const urgency = hours > 24 ? "urgent" : hours > 8 ? "warning" : null;
  const pendingStr = hours < 1
    ? `${Math.round(hours * 60)} mins ago`
    : hours < 24
    ? `${Math.round(hours)} hrs ago`
    : `${Math.round(hours / 24)} days ago`;
  const nameParts = (l.assignedToName || "").split(" ");
  const initials = nameParts.map((p) => p[0]).filter(Boolean).join("").toUpperCase().slice(0, 2) || "??";
  return {
    id: l.id,
    leadNo: l.leadNo,
    prospect: l.organizationName || l.customerName || "—",
    person: l.customerName || "—",
    category: l.areaOfInterest || "—",
    submittedBy: l.assignedToName || "—",
    avatar: initials,
    pending: pendingStr,
    urgency,
    _raw: l,
  };
};

export default function PendingApprovals() {
  const { user } = useContext(AuthContext);
  const managerId = user?.id ?? 2;

  const [activeTab, setActiveTab]           = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("All Categories");
  const [submitterFilter, setSubmitterFilter] = useState("All Submitters");
  const [sortBy, setSortBy]                 = useState("Urgency");
  const [page, setPage]                     = useState(1);
  const [leads, setLeads]                   = useState([]);
  const [loading, setLoading]               = useState(true);
  const [approveLead, setApproveLead]       = useState(null);
  const [toast, setToast]                   = useState(null);
  const [leadStatuses, setLeadStatuses]     = useState({});

  const refreshPendingApprovals = useCallback(() => {
    setLoading(true);
    return getPendingApprovals(managerId)
      .then((res) => {
        const data = (res && res.status === "SUCCESS" && Array.isArray(res.data)) ? res.data : [];
        setLeads(data.map(normalizeApiLead));
      })
      .catch(() => setLeads([]))
      .finally(() => setLoading(false));
  }, [managerId]);

  useEffect(() => {
    refreshPendingApprovals();
  }, [refreshPendingApprovals]);

  const showToast = useCallback((msg, type) => setToast({ msg, type }), []);

  const submitterNames = useMemo(
    () => [...new Set(leads.map((l) => l.submittedBy))].sort(),
    [leads]
  );

  const filtered = useMemo(() => {
    let result = leads.filter((l) => {
      if (activeTab === "urgent") return l.urgency === "urgent";
      if (activeTab === "new")    return !l.urgency;
      return true;
    });
    if (categoryFilter !== "All Categories")
      result = result.filter((l) => l.category === categoryFilter);
    if (submitterFilter !== "All Submitters")
      result = result.filter((l) => l.submittedBy === submitterFilter);
    if (sortBy === "Urgency")
      result = [...result].sort((a, b) => (URGENCY_ORDER[a.urgency] ?? 2) - (URGENCY_ORDER[b.urgency] ?? 2));
    else if (sortBy === "Newest")
      result = [...result].sort((a, b) => String(b.id).localeCompare(String(a.id), undefined, { numeric: true }));
    else if (sortBy === "Oldest")
      result = [...result].sort((a, b) => String(a.id).localeCompare(String(b.id), undefined, { numeric: true }));
    return result;
  }, [leads, activeTab, categoryFilter, submitterFilter, sortBy]);

  useEffect(() => { setPage(1); }, [activeTab, categoryFilter, submitterFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const paginated  = filtered.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  const handleQuickApprove = useCallback(async (lead, note, assignedTo) => {
    setApproveLead(null);
    try {
      await submitApprovalDecision(lead.id, "APPROVED", note || "", managerId);
      // Convert qualified lead to opportunity so it appears in Opportunities
      convertLeadToOpportunity(lead.id, managerId).catch(() => {});
      setLeadStatuses((prev) => ({ ...prev, [lead.id]: "approved" }));
      setLeads((prev) => prev.filter((l) => l.id !== lead.id));
      const assignMsg = assignedTo ? ` - Assigned to ${assignedTo.name}` : "";
      showToast(`"${lead.prospect}" approved & added to Opportunities!${assignMsg}`, "success");
    } catch (err) {
      await refreshPendingApprovals();
      showToast(err.message || "Approval failed. Please try again.", "error");
    }
  }, [refreshPendingApprovals, showToast, managerId]);

  const handleReject = useCallback(async (lead, reason) => {
    try {
      await submitApprovalDecision(lead.id, "REJECTED", reason || "", managerId);
      setLeadStatuses((prev) => ({ ...prev, [lead.id]: "rejected" }));
      setLeads((prev) => prev.filter((l) => l.id !== lead.id));
      showToast(`"${lead.prospect}" rejected.`, "error");
    } catch (err) {
      await refreshPendingApprovals();
      showToast(err.message || "Rejection failed. Please try again.", "error");
    }
  }, [refreshPendingApprovals, showToast, managerId]);

  const pendingCount = useMemo(() => leads.filter((l) => !leadStatuses[l.id]).length, [leads, leadStatuses]);
  const urgentCount  = useMemo(() => leads.filter((l) => l.urgency === "urgent"  && !leadStatuses[l.id]).length, [leads, leadStatuses]);
  const warningCount = useMemo(() => leads.filter((l) => l.urgency === "warning" && !leadStatuses[l.id]).length, [leads, leadStatuses]);

  return (
    <>
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      {approveLead && (
        <QuickApprovePopup
          lead={approveLead}
          onConfirm={(note, assignedTo) => handleQuickApprove(approveLead, note, assignedTo)}
          onCancel={() => setApproveLead(null)}
        />
      )}

      <div className="min-h-screen bg-[#F8F8F8] p-4 md:p-8 font-sans">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Pending Approvals</h1>
            <p className="text-sm text-gray-500 mt-0.5">Review and approve leads submitted by sales executives.</p>
          </div>
          <div className="flex gap-3 flex-wrap">
            <StatCard icon={<AlertCircle size={16} className="text-red-500" />}  label="Urgent (> 24h)"   value={urgentCount}  accent="red"   />
            <StatCard icon={<Clock size={16} className="text-amber-500" />}       label="Warning (1-36h)" value={warningCount} accent="amber" />
            <StatCard icon={<List size={16} className="text-gray-500" />}         label="Total Pending"   value={pendingCount} accent="gray"  />
          </div>
        </div>

        {/* Table Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 mb-6">

          {/* Filters */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border-b border-gray-100">
            <div className="flex gap-2 flex-wrap items-center">
              <CategoryDropdown value={categoryFilter} onChange={setCategoryFilter} />
              <SubmittedByDropdown value={submitterFilter} onChange={setSubmitterFilter} names={submitterNames} />
              <TabGroup active={activeTab} onChange={(t) => setActiveTab(t)} tabs={["all", "urgent", "new"]} />
            </div>
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <span>Sort by:</span>
              <SortDropdown value={sortBy} onChange={setSortBy} />
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-gray-400 uppercase tracking-wider border-b border-gray-100">
                  <th className="py-3 px-4 text-left w-6">
                    <input type="checkbox" className="rounded" />
                  </th>
                  <th className="py-3 px-4 text-left">Prospect &amp; Org</th>
                  <th className="py-3 px-4 text-left">Category</th>
                  <th className="py-3 px-4 text-left">Submitted By</th>
                  <th className="py-3 px-4 text-left">Pending Since</th>
                  <th className="py-3 px-4 text-left">Actions</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-sm text-gray-400">
                      <div className="inline-block w-6 h-6 border-2 border-gray-200 border-t-blue-600 rounded-full animate-spin mb-2" />
                      <div>Loading pending approvals...</div>
                    </td>
                  </tr>
                ) : paginated.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-sm text-gray-400">
                      No pending approvals.
                    </td>
                  </tr>
                ) : (
                  paginated.map((lead) => {
                    const status = leadStatuses[lead.id];
                    const isDone = !!status;
                    return (
                      <tr key={lead.id}
                        className={`border-b border-gray-50 transition-colors ${isDone ? "opacity-50" : "hover:bg-gray-50"}`}>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <UrgencyDot urgency={lead.urgency} />
                            <input type="checkbox" className="rounded" disabled={isDone} />
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-xs text-gray-400 mb-0.5">{lead.leadNo || lead.id}</div>
                          <div className="font-semibold text-gray-800">{lead.prospect}</div>
                          <div className="text-xs text-gray-500">{lead.person}</div>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${categoryStyle[lead.category] || "bg-gray-100 text-gray-600"}`}>
                            {lead.category}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <div className={`w-7 h-7 rounded-full ${avatarColor[lead.avatar] || "bg-gray-400"} flex items-center justify-center text-white text-xs font-bold`}>
                              {lead.avatar}
                            </div>
                            <span className="text-gray-700">{lead.submittedBy}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          {isDone ? (
                            <LeadStatusBadge status={status} />
                          ) : (
                            <PendingBadge pending={lead.pending} urgency={lead.urgency} />
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {isDone ? (
                            <span className="text-xs text-gray-400 italic">No action needed</span>
                          ) : (
                            <div className="flex gap-2">
                              <button
                                onClick={() => setApproveLead(lead)}
                                className="px-3 py-1.5 text-xs bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium flex items-center gap-1">
                                <CheckCircle size={12} /> Approve
                              </button>
                              <button
                                onClick={() => handleReject(lead, "Rejected by manager")}
                                className="px-3 py-1.5 text-xs bg-red-50 text-red-600 border border-red-200 rounded-lg hover:bg-red-100 transition-colors font-medium flex items-center gap-1">
                                <XCircle size={12} /> Reject
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between px-4 py-3 text-sm text-gray-500">
            <span>
              Showing {filtered.length === 0 ? 0 : (page - 1) * ITEMS_PER_PAGE + 1}–
              {Math.min(page * ITEMS_PER_PAGE, filtered.length)} of {filtered.length} entries
            </span>
            <div className="flex items-center gap-1">
              <PageBtn onClick={() => setPage((p) => Math.max(1, p - 1))}>
                <ChevronLeft size={14} />
              </PageBtn>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                <PageBtn key={n} active={page === n} onClick={() => setPage(n)}>{n}</PageBtn>
              ))}
              <PageBtn onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                <ChevronRight size={14} />
              </PageBtn>
            </div>
          </div>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
            <h2 className="text-sm font-semibold text-gray-700 mb-4">Lead Urgency Distribution</h2>
            <div className="h-48">
              <LineChartCanvas data={urgencyLineData} labels={urgencyLineLabels} />
            </div>
          </div>
          <ApprovalBarChart />
        </div>

      </div>
    </>
  );
}
