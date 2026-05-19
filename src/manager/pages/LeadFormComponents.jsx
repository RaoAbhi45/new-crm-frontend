// ─────────────────────────────────────────────────────────────────────────────
// FILE: LeadFormComponents.jsx
// DESC: Shared data, primitives, modals, sidebar widgets — Tailwind CSS only
//       Theme: #5F473B (primary brand) replacing all gray usage
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useRef, useEffect, useCallback } from "react";
import { searchOrganizations } from "../../bde/services/organizationApi";
import { getBdeUsers, normalizeUser } from "../../services/userApi";
import {
  ChevronDown, Search, X, CheckCircle, Building2,
  Shield, PenLine, MapPin, Loader2, CheckSquare, Users,
  AlertCircle, Layers, Zap,
} from "lucide-react";

// ─── Brand / theme tokens ─────────────────────────────────────────────────────
export const BRAND       = "#5F473B";       // primary dark brand
export const BRAND_MID   = "#7C5C4E";       // mid tone
export const BRAND_LIGHT = "#fdf4ee";       // lightest tint
export const BRAND_HOVER = "#4A3329";       // darker hover state

// ─── Static data ─────────────────────────────────────────────────────────────
export const AREA_OF_INTEREST = ["Training", "Partnership Program", "Services", "Consulting"];

export const CATEGORY_MAP = {
  Training:              ["Walk-In / Direct", "College", "University", "Institution", "Organization"],
  "Partnership Program": ["Franchise", "Partnership"],
  Services:              ["Product Sales", "IT", "Digital Marketing", "Turnkey Project"],
  Consulting:            ["Internship", "Placement"],
};

export const BUSINESS_VERTICAL_MAP = {
  Training:              { code: "CEA", label: "Business Vertical – CEA", color: "#0f6e56", bg: "#d1f5eb", text: "#04342c", border: "#9fe1cb" },
  "Partnership Program": { code: "CEP", label: "Business Vertical – CEP", color: "#0c447c", bg: "#d6eaf8", text: "#042c53", border: "#85b7eb" },
  Services:              { code: "CES", label: "Business Vertical – CES", color: "#854f0b", bg: "#faeeda", text: "#412402", border: "#fac775" },
  Consulting:            { code: "CEC", label: "Business Vertical – CEC", color: "#712b13", bg: "#fae7e0", text: "#4a1b0c", border: "#f0997b" },
};

// MOCK_BDE is kept as an empty default; callers should fetch from getBdeUsers() in userApi.js
export const MOCK_BDE = [];

export const MOCK_ORGS = [
  { id: 1, name: "Tata Consultancy Services", type: "Public Ltd.",  industry: "IT Services",  city: "Mumbai",    gst: "27AAACT2727Q1ZW", cin: "L22210MH1995PLC084781" },
  { id: 2, name: "Infosys Limited",           type: "Public Ltd.",  industry: "IT Services",  city: "Bengaluru", gst: "29AAACI1681G1ZK", cin: "L85110KA1981PLC013115" },
  { id: 3, name: "Wipro Technologies",        type: "Public Ltd.",  industry: "IT & BPO",     city: "Bengaluru", gst: "29AAACW0867C1ZP", cin: "L32102KA1945PLC020800" },
  { id: 4, name: "HCL Technologies",          type: "Public Ltd.",  industry: "IT Services",  city: "Noida",     gst: "09AAACH4007E1ZY", cin: "L74140DL1991PLC046369" },
  { id: 5, name: "Tech Mahindra",             type: "Public Ltd.",  industry: "IT & Telecom", city: "Pune",      gst: "27AAACT7314B1ZR", cin: "L64200MH1986PLC041370" },
  { id: 6, name: "Reliance Jio Infocomm",     type: "Private Ltd.", industry: "Telecom",      city: "Mumbai",    gst: "27AAACR4849R1Z3", cin: "U72900MH2007PTC168315" },
  { id: 7, name: "Zoho Corporation",          type: "Private Ltd.", industry: "SaaS / CRM",   city: "Chennai",   gst: "33AAACZ4259G1Z2", cin: "U72300TN1996PTC037028" },
  { id: 8, name: "Freshworks Inc.",           type: "Public Ltd.",  industry: "SaaS",         city: "Chennai",   gst: "33AABCF9815R1ZG", cin: "L72300TN2010PLC077778" },
];

// ─── Base input class (Tailwind) ──────────────────────────────────────────────
// border + focus ring use brand color [#5F473B]
export const inputCls =
  "w-full border border-[#5F473B] rounded-xl px-3.5 py-2.5 text-sm text-black " +
  "bg-white placeholder-[#A8897D] focus:outline-none focus:ring-2 focus:ring-[#5F473B] " +
  "focus:border-[#5F473B] transition-all duration-150";

// ─── Label ────────────────────────────────────────────────────────────────────
export function Label({ children, required }) {
  return (
    <label className="block text-[10px] font-bold text-black uppercase tracking-widest mb-1.5">
      {children}
      {required && <span className="text-red-500 ml-0.5">*</span>}
    </label>
  );
}

// ─── Field wrapper ────────────────────────────────────────────────────────────
export function Field({ label, required, children, col2 }) {
  return (
    <div className={col2 ? "col-span-2" : ""}>
      {label && <Label required={required}>{label}</Label>}
      {children}
    </div>
  );
}

// ─── ErrorMsg ────────────────────────────────────────────────────────────────
export function ErrorMsg({ msg }) {
  if (!msg) return null;
  return (
    <p className="flex items-center gap-1 text-[10px] text-red-600 mt-1 font-semibold">
      <AlertCircle size={9} /> {msg}
    </p>
  );
}

// ─── TextInput ────────────────────────────────────────────────────────────────
export function TextInput({ label, required, col2, icon: Icon, badge, readOnly, mono, error, hint, ...props }) {
  return (
    <Field label={label} required={required} col2={col2}>
      <div className="relative">
        {Icon && (
          <Icon size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5F473B] pointer-events-none" />
        )}
        <input
          readOnly={readOnly}
          className={[
            inputCls,
            readOnly ? "bg-[#fdf4ee] cursor-default" : "",
            Icon     ? "pl-8"  : "",
            badge    ? "pr-24" : "",
            mono     ? "font-mono text-xs tracking-wider" : "",
            error    ? "border-red-400 focus:ring-red-200" : "",
          ].filter(Boolean).join(" ")}
          {...props}
        />
        {badge && (
          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
            {badge}
          </span>
        )}
      </div>
      {hint && <p className="text-[10px] text-[#7C5C4E] mt-1">{hint}</p>}
      <ErrorMsg msg={error} />
    </Field>
  );
}

// ─── SelectInput ─────────────────────────────────────────────────────────────
export function SelectInput({ label, required, col2, icon: Icon, options, error, ...props }) {
  return (
    <Field label={label} required={required} col2={col2}>
      <div className="relative">
        {Icon && (
          <Icon size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5F473B] pointer-events-none" />
        )}
        <select
          className={[
            inputCls,
            "appearance-none pr-8 cursor-pointer",
            Icon  ? "pl-8" : "",
            error ? "border-red-400 focus:ring-red-200" : "",
          ].filter(Boolean).join(" ")}
          {...props}
        >
          {options.map((o, i) => (
            <option key={i} value={typeof o === "string" ? o : o.value}>
              {typeof o === "string" ? o : o.label}
            </option>
          ))}
        </select>
        <ChevronDown size={12} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5F473B] pointer-events-none" />
      </div>
      <ErrorMsg msg={error} />
    </Field>
  );
}

// ─── SectionCard ─────────────────────────────────────────────────────────────
export function SectionCard({ icon: Icon, title, action, children, accent }) {
  return (
    <div className={`bg-white rounded-2xl overflow-hidden border transition-shadow hover:shadow-lg ${accent ? "border-[#5F473B]" : "border-[#C4A99E]"}`}>
      <div className={`flex items-center justify-between px-6 py-4 border-b ${accent ? "bg-[#fdf4ee] border-[#5F473B]" : "bg-white border-[#E0CFC9]"}`}>
        <div className="flex items-center gap-2.5">
          <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${accent ? "bg-[#5F473B]" : "bg-amber-50"}`}>
            <Icon size={13} className={accent ? "text-white" : "text-amber-800"} />
          </div>
          <h3 className="font-bold text-black text-sm tracking-tight">{title}</h3>
        </div>
        {action}
      </div>
      <div className="px-6 py-5">{children}</div>
    </div>
  );
}

// ─── SubSection ───────────────────────────────────────────────────────────────
export function SubSection({ icon: Icon, title }) {
  return (
    <div className="col-span-2 flex items-center gap-2 pt-5 mt-1 border-t border-[#5F473B]">
      <div className="w-5 h-5 rounded-md flex items-center justify-center bg-amber-50">
        <Icon size={10} className="text-amber-800" />
      </div>
      <span className="text-[10px] font-bold text-black uppercase tracking-widest">{title}</span>
    </div>
  );
}

// ─── BusinessVerticalBadge (inline form) ─────────────────────────────────────
export function BusinessVerticalBadge({ bv }) {
  if (!bv) {
    return (
      <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-[#C4A99E] h-[42px]">
        <Layers size={13} className="text-[#7C5C4E]" />
        <span className="text-xs text-[#7C5C4E]">Auto-assigned on selection</span>
      </div>
    );
  }
  return (
    <div
      className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border-2 h-[42px] transition-all duration-300"
      style={{ background: bv.bg, borderColor: bv.border }}
    >
      <div
        className="w-6 h-6 rounded-md flex items-center justify-center text-white text-[10px] font-bold shrink-0"
        style={{ background: bv.color }}
      >
        {bv.code}
      </div>
      <span className="text-sm font-bold truncate" style={{ color: bv.text }}>{bv.label}</span>
      <span
        className="ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0 flex items-center gap-1"
        style={{ background: bv.color + "20", color: bv.text }}
      >
        <Zap size={8} />Auto
      </span>
    </div>
  );
}

// ─── AssignBDEModal ───────────────────────────────────────────────────────────
export function AssignBDEModal({ onClose, onSelect, selected }) {
  const [search, setSearch] = useState("");
  const [bdeList, setBdeList] = useState([]);

  useEffect(() => {
    getBdeUsers()
      .then(list => setBdeList(list.map(u => ({ ...normalizeUser(u), region: u.region || u.location || "" }))))
      .catch(() => setBdeList([]));
  }, []);

  const filtered = bdeList.filter(b =>
    b.name.toLowerCase().includes(search.toLowerCase()) ||
    (b.region || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md flex flex-col border border-[#5F473B] animate-[fadeUp_.28s_ease-out_both]" style={{ maxHeight: "80vh" }}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E0CFC9]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-[#5F473B]">
              <Users size={15} className="text-white" />
            </div>
            <div>
              <h3 className="font-bold text-black text-sm">Assign to BDE</h3>
              <p className="text-[10px] text-[#7C5C4E]">Select a Business Development Executive</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-xl border border-[#5F473B] flex items-center justify-center hover:bg-[#fdf4ee] transition">
            <X size={14} className="text-[#5F473B]" />
          </button>
        </div>

        {/* Search */}
        <div className="px-5 py-3 border-b border-[#E0CFC9]">
          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7C5C4E]" />
            <input
              autoFocus
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by name, code, region…"
              className={`${inputCls} pl-8`}
            />
          </div>
        </div>

        {/* List */}
        <div className="overflow-y-auto flex-1 p-4 space-y-2">
          {filtered.map(bde => {
            const isActive = selected?.id === bde.id;
            return (
              <button
                key={bde.id}
                onClick={() => { onSelect(bde); onClose(); }}
                className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center gap-3 ${
                  isActive
                    ? "border-[#5F473B] bg-[#fdf4ee]"
                    : "border-[#C4A99E] bg-white hover:border-[#5F473B] hover:bg-[#fdf4ee]"
                }`}
              >
                <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white text-xs font-bold shrink-0 bg-[#5F473B]">
                  {bde.avatar || bde.name?.split(/\s+/).map(w=>w[0]).join('').slice(0,2)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-black text-sm truncate">{bde.name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px] font-mono font-medium text-amber-800">{bde.email}</span>
                    {bde.region && <>
                      <span className="text-[#C4A99E]">·</span>
                      <span className="text-[10px] text-[#7C5C4E] flex items-center gap-0.5">
                        <MapPin size={9} />{bde.region}
                      </span>
                    </>}
                  </div>
                </div>
                {isActive && (
                  <div className="w-6 h-6 rounded-lg flex items-center justify-center bg-[#5F473B]">
                    <CheckCircle size={13} className="text-white" />
                  </div>
                )}
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="text-center py-10 text-[#7C5C4E] text-sm">No executives found</div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#E0CFC9] bg-[#fdf4ee] rounded-b-2xl">
          <p className="text-[10px] font-bold text-[#7C5C4E] text-center flex items-center justify-center gap-1">
            <Shield size={9} /> Manager-only field · restricted access
          </p>
        </div>
      </div>
    </div>
  );
}

// ─── SearchOrgModal ───────────────────────────────────────────────────────────
export function SearchOrgModal({ onClose, onSelect }) {
  const [query, setQuery]         = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults]     = useState([]);
  const [searched, setSearched]   = useState(false);
  const inputRef = useRef(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  const doSearch = useCallback(async (q = query) => {
    if (!q.trim()) return;
    setSearching(true); setResults([]); setSearched(false);
    try {
      const res = await searchOrganizations(q);
      const orgs = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : (res.organizations || []));
      setResults(orgs.map(o => ({
        id:       o.id,
        name:     o.organizationName || o.orgName || o.name || "",
        type:     o.organizationType || o.type || "",
        industry: o.areaOfBusiness || o.areaOfBiz || o.industry || "",
        city:     o.city || o.address || "",
        gst:      o.gst || "",
        cin:      o.cin || "",
      })));
    } catch {
      setResults([]);
    } finally {
      setSearched(true);
      setSearching(false);
    }
  }, [query]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col border border-[#5F473B]" style={{ maxHeight: "88vh" }}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E0CFC9]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-[#5F473B]">
              <Building2 size={15} className="text-white" />
            </div>
            <div>
              <h3 className="font-bold text-black text-sm">Search Organisation</h3>
              <p className="text-[10px] text-[#7C5C4E]">Find existing orgs in the system</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-xl border border-[#5F473B] flex items-center justify-center hover:bg-[#fdf4ee] transition">
            <X size={14} className="text-[#5F473B]" />
          </button>
        </div>

        {/* Search bar */}
        <div className="px-5 py-4 border-b border-[#E0CFC9] space-y-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7C5C4E]" />
              <input
                ref={inputRef}
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={e => e.key === "Enter" && doSearch()}
                placeholder="Search by name, city, industry…"
                className={`${inputCls} pl-8`}
              />
            </div>
            <button
              onClick={() => doSearch()}
              disabled={searching}
              className="px-5 rounded-xl text-sm font-bold text-white flex items-center gap-2 bg-[#5F473B] hover:bg-[#4A3329] disabled:opacity-60 active:scale-[.97] transition"
            >
              {searching ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
              {searching ? "…" : "Search"}
            </button>
          </div>
          <div className="flex gap-1.5 flex-wrap items-center">
            <span className="text-[10px] font-bold text-black uppercase tracking-wider">Quick:</span>
            {["TCS", "Infosys", "Zoho", "HCL", "Wipro"].map(q => (
              <button
                key={q}
                onClick={() => { setQuery(q); doSearch(q); }}
                className="px-3 py-1 rounded-full text-[10px] font-bold border border-[#5F473B] text-[#5F473B] bg-white hover:bg-[#5F473B] hover:text-white transition"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Results */}
        <div className="overflow-y-auto flex-1 min-h-0">
          {!searched && !searching && (
            <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4 bg-[#fdf4ee] border border-[#C4A99E]">
                <Building2 size={22} className="text-[#5F473B]" />
              </div>
              <p className="text-sm font-bold text-black">Search for an Organisation</p>
              <p className="text-xs text-[#7C5C4E] mt-1.5 max-w-xs">Type a name, city or industry above and press Search</p>
            </div>
          )}

          {searching && (
            <div className="flex flex-col items-center justify-center py-14">
              <Loader2 size={26} className="animate-spin mb-3 text-[#5F473B]" />
              <p className="text-sm text-[#5F473B] font-bold">Searching organisations…</p>
            </div>
          )}

          {searched && results.length === 0 && (
            <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4 bg-[#fdf4ee] border border-[#C4A99E]">
                <Search size={22} className="text-[#7C5C4E]" />
              </div>
              <p className="text-sm font-bold text-black">No results found</p>
              <p className="text-xs text-[#7C5C4E] mt-1.5">Try a different search, or add manually</p>
              <button onClick={onClose} className="mt-4 px-5 py-2.5 rounded-xl text-sm font-bold border border-[#5F473B] text-[#5F473B] hover:bg-[#fdf4ee] transition">
                Add Manually
              </button>
            </div>
          )}

          {searched && results.length > 0 && (
            <div className="p-4 space-y-2">
              <p className="text-[10px] font-bold text-[#7C5C4E] uppercase tracking-widest px-1 mb-2">
                {results.length} organisation{results.length !== 1 ? "s" : ""} found
              </p>
              {results.map(org => (
                <button
                  key={org.id}
                  onClick={() => onSelect(org)}
                  className="w-full text-left p-4 rounded-xl border border-[#C4A99E] bg-white hover:border-[#5F473B] hover:shadow-md transition-all group"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white text-sm font-bold shrink-0 bg-[#5F473B]">
                        {org.name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-black text-sm truncate">{org.name}</p>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#fdf4ee] text-[#5F473B] border border-[#C4A99E]">{org.type}</span>
                          <span className="text-[10px] text-[#7C5C4E]">{org.industry}</span>
                          <span className="text-[10px] text-[#7C5C4E] flex items-center gap-0.5"><MapPin size={9} />{org.city}</span>
                        </div>
                        {org.gst && <p className="text-[9px] font-mono text-[#A8897D] mt-1">GST: {org.gst}</p>}
                      </div>
                    </div>
                    <div className="w-8 h-8 rounded-xl border border-[#C4A99E] flex items-center justify-center text-[#7C5C4E] group-hover:bg-[#5F473B] group-hover:border-[#5F473B] group-hover:text-white transition-all">
                      <CheckSquare size={13} />
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#E0CFC9] bg-[#fdf4ee] rounded-b-2xl">
          <p className="text-[10px] font-bold text-[#7C5C4E] text-center">Organisation data from CRM database</p>
        </div>
      </div>
    </div>
  );
}

// ─── Toast ────────────────────────────────────────────────────────────────────
export function Toast({ message, sub, type = "success", onClose }) {
  useEffect(() => {
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div className="fixed top-5 right-5 z-[100] flex items-start gap-3 bg-white shadow-2xl rounded-2xl px-5 py-4 max-w-xs border border-[#5F473B] animate-[slideIn_.35s_ease-out]">
      {type === "error"
        ? <AlertCircle size={17} className="text-red-600 shrink-0 mt-0.5" />
        : <CheckCircle size={17} className="text-emerald-600 shrink-0 mt-0.5" />}
      <div className="flex-1">
        <p className="font-bold text-black text-sm">{message}</p>
        {sub && <p className="text-xs text-[#7C5C4E] mt-0.5">{sub}</p>}
      </div>
      <button onClick={onClose} className="hover:opacity-60 transition">
        <X size={13} className="text-[#5F473B]" />
      </button>
    </div>
  );
}

// ─── NoteModal ────────────────────────────────────────────────────────────────
export function NoteModal({ onClose, onSave }) {
  const [note, setNote] = useState("");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-[#5F473B]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E0CFC9]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#5F473B]">
              <PenLine size={13} className="text-white" />
            </div>
            <h3 className="font-bold text-black text-sm">Add Note</h3>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-xl border border-[#5F473B] flex items-center justify-center hover:bg-[#fdf4ee] transition">
            <X size={13} className="text-[#5F473B]" />
          </button>
        </div>

        <div className="p-5">
          <Label>Note Content</Label>
          <textarea
            rows={5}
            value={note}
            onChange={e => setNote(e.target.value.slice(0, 500))}
            placeholder="Write your note here…"
            className={`${inputCls} resize-none`}
          />
          <div className="flex justify-between mt-2">
            <p className="text-[10px] text-[#7C5C4E]">Visible to your team</p>
            <p className="text-[10px] text-[#7C5C4E]">{note.length} / 500</p>
          </div>
        </div>

        <div className="flex gap-3 px-5 pb-5">
          <button
            onClick={() => { if (note.trim()) { onSave(note); onClose(); } }}
            className="flex-1 text-white py-2.5 rounded-xl text-sm font-bold bg-[#5F473B] hover:bg-[#4A3329] active:scale-[.97] transition"
          >
            Save Note
          </button>
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-sm font-bold border border-[#5F473B] text-[#5F473B] hover:bg-[#fdf4ee] transition"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── RequiredFieldsTracker ────────────────────────────────────────────────────
export function RequiredFieldsTracker({ form, errors, submitted }) {
  const reqFields = [
    { key: "firstName",      label: "First Name" },
    { key: "lastName",       label: "Last Name" },
    { key: "email",          label: "Email" },
    { key: "phone",          label: "Phone" },
    { key: "areaOfInterest",  label: "Area of Interest" },
    { key: "businessVertical", label: "Category" },
    { key: "subCategory",    label: "Sub-Category" },
    { key: "leadSource",     label: "Lead Source" },
    { key: "orgName",        label: "Organisation Name" },
    { key: "orgType",        label: "Organisation Type", isFilled: (value) => value && value !== "Select" },
    { key: "orgAddress",     label: "Organisation Address" },
  ];

  const fieldDone = (field) => {
    const value = form[field.key];
    if (field.isFilled) return field.isFilled(value);
    return !!String(value || "").trim();
  };

  const filled  = reqFields.filter(fieldDone).length;
  const pct     = Math.round((filled / reqFields.length) * 100);
  const allDone = pct === 100;

  return (
    <div className={`bg-white rounded-2xl p-5 border transition-colors ${allDone ? "border-emerald-600" : "border-[#5F473B]"}`}>
      <div className="flex items-center justify-between mb-2.5">
        <p className="text-[10px] font-bold text-black uppercase tracking-widest">Required Fields</p>
        <span className={`text-sm font-black ${allDone ? "text-emerald-600" : "text-black"}`}>{pct}%</span>
      </div>

      <div className="h-2 bg-[#E0CFC9] rounded-full overflow-hidden mb-4">
        <div
          className={`h-full rounded-full transition-all duration-500 ${allDone ? "bg-emerald-500" : "bg-[#5F473B]"}`}
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="space-y-2">
        {reqFields.map(f => {
          const isDone  = fieldDone(f);
          const isError = submitted && !!errors[f.key];
          return (
            <div key={f.key} className="flex items-center gap-2.5">
              <div className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 transition-all ${
                isDone
                  ? "bg-emerald-500"
                  : isError
                  ? "bg-white border-2 border-red-400"
                  : "bg-white border-2 border-[#C4A99E]"
              }`}>
                {isDone  && <CheckCircle size={9} className="text-white" />}
                {!isDone && isError && <X size={7} className="text-red-500" />}
              </div>
              <span className={`text-[11px] font-semibold truncate ${
                isError ? "text-red-600" : isDone ? "text-black" : "text-[#7C5C4E]"
              }`}>
                {f.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── CreatedByCard ────────────────────────────────────────────────────────────
export function CreatedByCard() {
  return (
    <div className="bg-white rounded-2xl p-5 border border-amber-300">
      <p className="text-[10px] font-bold text-black uppercase tracking-widest mb-3">Created by</p>
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-sm bg-[#5F473B]">
          A
        </div>
        <div>
          <p className="font-bold text-black text-sm">Alex Mercer</p>
          <p className="text-[10px] text-[#7C5C4E]">Sales Executive</p>
        </div>
      </div>
      <div className="mt-3 pt-3 border-t border-[#E0CFC9] flex items-center gap-2">
        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        <p className="text-[10px] text-[#7C5C4E]">
          Today, {new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </p>
      </div>
    </div>
  );
}

// ─── NotesPreview ─────────────────────────────────────────────────────────────
export function NotesPreview({ notes }) {
  if (!notes.length) return null;
  return (
    <div className="bg-white rounded-2xl p-5 border border-[#5F473B]">
      <div className="flex items-center justify-between mb-3">
        <p className="text-[10px] font-bold text-black uppercase tracking-widest">Notes</p>
        <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-[#5F473B] text-white">{notes.length}</span>
      </div>
      <div className="space-y-2 max-h-48 overflow-y-auto">
        {notes.map((n, i) => (
          <div key={i} className="rounded-xl p-3 bg-amber-50 border border-amber-300">
            <p className="text-xs font-semibold text-black leading-relaxed">{n}</p>
            <p className="text-[9px] font-bold text-amber-700 mt-1 uppercase tracking-wider">Added just now</p>
          </div>
        ))}
      </div>
    </div>
  );
}
