// ─────────────────────────────────────────────────────────────────────────────
// FILE: AddNewLead.jsx
// DESC: Main "Add New Lead" page
//       ✦ Category auto-assigned on AoI selection (replaces Business Vertical)
//       ✦ User can manually override Category via dropdown
//       ✦ Category field removed (replaced by Business Vertical logic)
//       ✦ Strict Tailwind CSS, minimal custom CSS
//       ✦ Full validation, error-free, optimized
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useCallback } from "react";
import { createLeadFromInquiry, createOrganization, assignBDEToLead } from "../../bde/services/leadApi";
import { createInquiry } from "../../bde/services/inquiryApi";
import {
  ChevronDown, Plus, X, CheckCircle, User,
  Building2, FileText, Phone, Mail, Globe, Shield,
  PenLine, Star, MapPin, CheckSquare, Users, AlertCircle,
  ChevronRight, Briefcase, Layers, Zap, Clock,
} from "lucide-react";

import {
  BRAND,
  AREA_OF_INTEREST,
  CATEGORY_MAP,
  BUSINESS_VERTICAL_MAP,
  inputCls,
  Label,
  Field,
  ErrorMsg,
  TextInput,
  SelectInput,
  SectionCard,
  SubSection,
  AssignBDEModal,
  SearchOrgModal,
  Toast,
  NoteModal,
  RequiredFieldsTracker
} from "./LeadFormComponents";

// ─── CreatedByCard ────────────────────────────────────────────────────────────
function CreatedByCard() {
  const now = new Date();
  const formatted = now.toLocaleString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4">
      <p className="text-[10px] font-bold text-gray-700 uppercase tracking-widest mb-3">Created By</p>
      <div className="flex items-center gap-3">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-sm font-bold shrink-0"
          style={{ background: `linear-gradient(135deg, ${BRAND}, #7C4B2A)` }}
        >
          A
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-gray-900 truncate">Admin User</p>
          <p className="text-[10px] text-gray-500 flex items-center gap-1 mt-0.5">
            <Clock size={9} />
            {formatted}
          </p>
        </div>
      </div>
    </div>
  );
}

// ─── NotesPreview ─────────────────────────────────────────────────────────────
function NotesPreview({ notes }) {
  if (!notes || notes.length === 0) return null;

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4">
      <p className="text-[10px] font-bold text-gray-700 uppercase tracking-widest mb-3">
        Notes ({notes.length})
      </p>
      <div className="space-y-2 max-h-48 overflow-y-auto">
        {notes.map((note, i) => (
          <div
            key={i}
            className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-100 text-xs text-gray-700"
          >
            <p className="font-semibold text-gray-900 text-[10px] mb-0.5">Note {i + 1}</p>
            <p className="leading-relaxed">{note}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── LocalTextInput ────────────────────────────────────────────────────────────
function LocalTextInput({ label, name, value, onChange, readOnly, mono, badge }) {
  return (
    <div className="space-y-1">
      <label className="text-xs font-semibold text-black">
        {label}
      </label>
      <div className="relative">
        <input
          type="text"
          name={name}
          onChange={onChange}
          readOnly={readOnly}
          value={value}
          className={`w-full min-h-[44px] border border-gray-300 rounded-lg px-3 py-2 pr-16 text-sm ${
            mono ? "font-mono" : ""
          } bg-gray-50`}
        />
        {badge && (
          <span
            className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold px-2 py-0.5 rounded-md"
            style={{ background: "#5F473B", color: "white" }}
          >
            {badge}
          </span>
        )}
      </div>
    </div>
  );
}

// ─── Validation ───────────────────────────────────────────────────────────────
function validate(form) {
  const e = {};
  if (!form.firstName.trim())    e.firstName      = "First name is required";
  if (!form.lastName.trim())     e.lastName       = "Last name is required";
  if (!form.email.trim())        e.email          = "Email is required";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = "Enter a valid email";
  if (!form.phone.trim())        e.phone          = "Phone number is required";
  else if (!/^[+\d\s-]{7,15}$/.test(form.phone)) e.phone = "Enter a valid phone number";
  if (!form.areaOfInterest)      e.areaOfInterest = "Area of interest is required";
  // NOTE: category field removed — no validation needed
  if (!form.subCategory)         e.subCategory    = "Sub-category is required";
  if (!form.leadSource)          e.leadSource     = "Please select a lead source";
  if (!form.orgName.trim())      e.orgName        = "Organisation name is required";
  if (!form.orgType || form.orgType === "Select") e.orgType = "Organisation type is required";
  if (!form.orgAddress.trim())   e.orgAddress     = "Organisation address is required";
  return e;
}

// ─── Initial form state ───────────────────────────────────────────────────────
const INITIAL_FORM = {
  status: "New",
  firstName: "", lastName: "",
  email: "", phone: "",
  areaOfInterest: "", subCategory: "",
  // businessVertical now acts as the user-selectable "Category"
  businessVertical: "",
  bvManual: false,        // true = user manually overrode the auto-assigned BV
  leadSource: "",
  orgName: "", orgType: "Select", orgAddress: "", url: "",
  pocName: "", pocDesig: "", pocEmail: "", pocPhone: "",
  cin: "", panTan: "", gst: "",
  authSignName: "", authSignDesig: "", authSignPhone: "", authSignEmail: "",
  orgRating: "Highest", areaOfBusiness: "", competitorCrmType: "Select",
};

// ─── Main Component ───────────────────────────────────────────────────────────
export default function AddNewLead() {
  const [form,          setForm]          = useState(INITIAL_FORM);
  const [errors,        setErrors]        = useState({});
  const [submitted,     setSubmitted]     = useState(false);
  const [saving,        setSaving]        = useState(false);
  const [toast,         setToast]         = useState(null);
  const [notes,         setNotes]         = useState([]);
  const [selectedOrg,   setSelectedOrg]   = useState(null);
  const [selectedBDE,   setSelectedBDE]   = useState(null);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [showSearchOrg, setShowSearchOrg] = useState(false);
  const [showAssignBDE, setShowAssignBDE] = useState(false);

  // ─── Field change handler ─────────────────────────────────────────────────
  const set = useCallback(e => {
    const { name, value } = e.target;
    setForm(prev => {
      const upd = { ...prev, [name]: value };

      // When AoI changes → reset sub-category, auto-assign businessVertical (if not manually overridden)
      if (name === "areaOfInterest") {
        upd.subCategory = "";
        if (!prev.bvManual) {
          upd.businessVertical = value; // auto-assign Category from AoI
        }
      }

      // When businessVertical (Category) is manually changed
      if (name === "businessVertical") {
        upd.bvManual = true;
      }

      return upd;
    });

    if (errors[name]) setErrors(p => ({ ...p, [name]: "" }));
  }, [errors]);

  // ─── Quick sub-category pill select ──────────────────────────────────────
  const selectSubCat = useCallback(s => {
    setForm(f => ({ ...f, subCategory: s }));
    setErrors(p => ({ ...p, subCategory: "" }));
  }, []);

  // ─── Lead source quick-pick ───────────────────────────────────────────────
  const selectLeadSource = useCallback(src => {
    setForm(f => ({ ...f, leadSource: src }));
    setErrors(p => ({ ...p, leadSource: "" }));
  }, []);

  // ─── Reset BV/Category to auto ────────────────────────────────────────────
  const resetBVToAuto = useCallback(() => {
    setForm(f => ({
      ...f,
      businessVertical: f.areaOfInterest,
      bvManual: false,
    }));
  }, []);

  // ─── Org auto-fill ────────────────────────────────────────────────────────
  const fillOrg = useCallback(org => {
    setSelectedOrg(org);
    setForm(f => ({ ...f, orgName: org.name, orgType: org.type, orgAddress: org.city || org.address || f.orgAddress, cin: org.cin || "", gst: org.gst || "" }));
    setErrors(p => ({ ...p, orgName: "", orgType: "", orgAddress: "" }));
    setShowSearchOrg(false);
    setToast({ message: "Organisation linked!", sub: org.name });
  }, []);

  const clearOrg = useCallback(() => {
    setSelectedOrg(null);
    setForm(f => ({ ...f, orgName: "", orgType: "Select", orgAddress: "", cin: "", gst: "" }));
  }, []);

  // ─── Save actions ─────────────────────────────────────────────────────────
  const handleSave = useCallback(async (type) => {
    const e = validate(form);
    if (Object.keys(e).length > 0) {
      setErrors(e);
      setSubmitted(true);
      setToast({ message: "Please fix errors", sub: "Fill in all required fields.", type: "error" });
      return;
    }

    if (type === "draft") {
      setToast({ message: "Saved as Draft", sub: "Continue editing anytime." });
      return;
    }

    setSaving(true);
    try {
      // ── Step 1: Create Inquiry ──────────────────────────────────────────
      const inquiryRes = await createInquiry({
        firstName:      form.firstName,
        lastName:       form.lastName,
        email:          form.email,
        phone:          form.phone,
        areaOfInterest: form.areaOfInterest,
        subCategory:    form.subCategory,
        source:         form.leadSource,
      });
      const inquiryId = inquiryRes.data?.id || inquiryRes.data;

      // ── Step 2: Get or Create Organization ─────────────────────────────
      let orgId = selectedOrg?.id ?? null;
      if (!orgId && form.orgName.trim()) {
        const orgRes = await createOrganization({
          organizationName: form.orgName.trim(),
          industry:         form.businessVertical || form.areaOfInterest,
          address:          form.orgAddress,
          website:          form.url,
          pocName:          form.pocName,
          pocEmail:         form.pocEmail,
          pocPhone:         form.pocPhone,
          cin:              form.cin,
          panTan:           form.panTan,
          gst:              form.gst,
        });
        orgId = orgRes.data?.id || orgRes.data;
      }

      if (!orgId) {
        setToast({ message: "Organization required", sub: "Enter an organization name or search existing.", type: "error" });
        setSaving(false);
        return;
      }

      // ── Step 3: Create Lead from Inquiry ───────────────────────────────
      const MANAGER_ID = 2;
      const leadRes = await createLeadFromInquiry({
        inquiryId,
        organizationId:    orgId,
        jobTitle:          form.pocDesig || "",
        department:        form.businessVertical || form.areaOfInterest,
        decisionAuthority: false,
        budgetAuthority:   false,
      }, MANAGER_ID);
      const leadId  = leadRes.data?.id || leadRes.id;
      const leadNo  = leadRes.data?.leadNo || leadRes.leadNo || leadId;

      // ── Step 4: Assign BDE if selected ─────────────────────────────────
      if (selectedBDE) {
        await assignBDEToLead(leadId, selectedBDE.id, MANAGER_ID);
      }

      setToast({
        message: type === "qualify" ? "Lead Qualified!" : "Lead Created!",
        sub: `${leadNo} saved successfully.${selectedBDE ? ` Assigned to ${selectedBDE.name}.` : ""}`,
      });
      setForm(INITIAL_FORM);
      setSelectedOrg(null);
      setSelectedBDE(null);
      setSubmitted(false);

    } catch (err) {
      setToast({ message: "Save failed", sub: err.message || "Please try again.", type: "error" });
    } finally {
      setSaving(false);
    }
  }, [form, selectedOrg, selectedBDE]);

  const addNote = useCallback(n => n && setNotes(p => [...p, n]), []);

  // ─── Derived values ───────────────────────────────────────────────────────
  // subCatOptions now come from CATEGORY_MAP keyed by businessVertical (which was previously category)
  const subCatOptions  = form.businessVertical ? (CATEGORY_MAP[form.businessVertical] || []) : [];

  // Effective BV key for display badge
  const effectiveBVKey = form.bvManual ? form.businessVertical : form.areaOfInterest;
  const bv             = BUSINESS_VERTICAL_MAP[effectiveBVKey] || null;
  const isAutoMatched  = !form.bvManual && !!bv;
  const isManualChange = form.bvManual && form.businessVertical !== form.areaOfInterest;

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-stone-100">
      <style>{`
        @keyframes slideIn { from{transform:translateX(110%);opacity:0} to{transform:translateX(0);opacity:1} }
        @keyframes fadeUp  { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:translateY(0)} }
      `}</style>

      {/* ── TOP NAVBAR ───────────────────────────────────────────────────── */}
      <div className="fixed right-10 left-80 z-30 bg-white border-b border-gray-900 shadow-sm">
        <div className="w-full px-6 h-16 flex items-center justify-between gap-4">

          {/* Left */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base font-bold text-gray-900">Add New Lead</h1>
                <span className="text-gray-900 hidden sm:block">•</span>
                <span className="font-mono text-xs text-gray-900 bg-gray-100 px-2 py-0.5 rounded-md hidden sm:block">
                  REQ-2025-001
                </span>
                <span className="text-xs px-2.5 py-0.5 rounded-full font-bold hidden md:block bg-amber-50 text-amber-900 border border-amber-200">
                  New
                </span>
                {/* Category (BV) pill in navbar */}
                {bv && (
                  <span
                    className="text-xs px-2.5 py-0.5 rounded-full font-bold hidden lg:flex items-center gap-1 border"
                    style={{ background: bv.bg, color: bv.text, borderColor: bv.border }}
                  >
                    <Zap size={9} style={{ color: bv.color }} />
                    {bv.code}
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 hidden lg:block mt-0.5">
                Manually enter details for walk-ins, calls, referrals, or offline events
              </p>
            </div>
          </div>

          {/* Right: Lead Source quick-pick */}
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-[10px] font-bold text-gray-700 uppercase tracking-widest hidden xl:block">
              Lead Source
            </span>
            <div className="flex gap-1.5">
              {["Walk-In", "Phone Call", "Referral", "Website", "Event"].map(src => (
                <button
                  key={src}
                  onClick={() => selectLeadSource(src)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition active:scale-[.97] ${
                    form.leadSource === src
                      ? "bg-amber-900 text-white border-amber-900"
                      : "bg-white text-gray-900 border-gray-300 hover:border-gray-900"
                  }`}
                >
                  {src}
                </button>
              ))}
            </div>
            {errors.leadSource && submitted && (
              <span className="text-xs text-red-500 hidden xl:flex items-center gap-1">
                <AlertCircle size={12} /> Required
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── BODY ─────────────────────────────────────────────────────────── */}
      <div className="pt-16">
        <div className="max-w-[1200px] mx-auto px-5 py-6">
          <div className="grid grid-cols-3 gap-5 items-start">

            {/* ── LEFT COLUMN ──────────────────────────────────────────── */}
            <div className="col-span-2 space-y-5" style={{ animation: "fadeUp .4s ease-out both" }}>

              {/* ── Section 1: Lead / Inquiry Details ─────────────────── */}
              <SectionCard
                icon={FileText}
                className="[&_.icon-wrapper]:bg-amber-800"
                title="Lead / Inquiry Details"
                accent
              >
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">

                  {/* Area of Interest */}
                  <div>
                    <Label required>Area of Interest</Label>
                    <div className="relative">
                      <Briefcase size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-900 pointer-events-none" />
                      <select
                        name="areaOfInterest"
                        value={form.areaOfInterest}
                        onChange={set}
                        className={`${inputCls} appearance-none pr-8 pl-8 ${errors.areaOfInterest ? "border-red-400 focus:ring-red-200" : ""}`}
                      >
                        <option value="">Select Area of Interest</option>
                        {AREA_OF_INTEREST.map(a => <option key={a} value={a}>{a}</option>)}
                      </select>
                      <ChevronDown size={12} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-700 pointer-events-none" />
                    </div>
                    <ErrorMsg msg={errors.areaOfInterest} />
                  </div>

                  {/* ── CATEGORY (previously Business Vertical) ─────── */}
                  {/* This dropdown now replaces the old BV field and uses
                      BUSINESS_VERTICAL_MAP to populate options.
                      Auto-assigned from AoI, but user can override.      */}
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-1.5">
                      <Label required>Business Vertical</Label>
                      <div className="flex items-center gap-1.5">
                        {isAutoMatched && (
                          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                            <Zap size={8} /> Auto
                          </span>
                        )}
                        {isManualChange && (
                          <button
                            type="button"
                            onClick={resetBVToAuto}
                            className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 hover:bg-amber-200 transition flex items-center gap-1"
                          >
                            ↺ Reset to Auto
                          </button>
                        )}
                      </div>
                    </div>

                    {form.areaOfInterest ? (
                      <div className="relative">
                        <select
                          name="businessVertical"
                          value={effectiveBVKey}
                          onChange={set}
                          className={`${inputCls} appearance-none pr-8 ${errors.businessVertical ? "border-red-400 focus:ring-red-200" : ""}`}
                          style={bv ? { background: bv.bg, color: bv.text, borderColor: bv.border } : {}}
                        >
                          <option value="">-- Select Category --</option>
                          {Object.entries(BUSINESS_VERTICAL_MAP).map(([key, v]) => (
                            <option key={key} value={key}>{v.code} — {v.label}</option>
                          ))}
                        </select>
                        <ChevronDown
                          size={12}
                          className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                          style={{ color: bv?.text || "#374151" }}
                        />
                        {bv && (
                          <div className="flex items-center gap-2 mt-1.5">
                            <div
                              className="w-4 h-4 rounded flex items-center justify-center text-white text-[8px] font-bold"
                              style={{ background: bv.color }}
                            >
                              {bv.code}
                            </div>
                            <span className="text-[10px] font-semibold" style={{ color: bv.text }}>
                              {bv.label}
                            </span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className={`${inputCls} bg-gray-50 text-gray-400 cursor-not-allowed flex items-center`}>
                        <span className="text-xs">Select Area of Interest first</span>
                      </div>
                    )}
                    <ErrorMsg msg={errors.businessVertical} />
                  </div>

                  <div className="col-span-2">
                    <LocalTextInput label="Status" readOnly value={form.status} badge="New" />
                  </div>

                  {/* ── OLD "Category" field REMOVED ───────────────────── */}
                  {/* The Category dropdown above (businessVertical) now
                      serves that purpose. Sub-Category still works as before,
                      but reads from CATEGORY_MAP[businessVertical].         */}

                  {/* Sub-Category */}
                  <div className="col-span-2">
                    <Label required>Sub-Category</Label>
                    <div className="relative">
                      <ChevronRight size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-700 pointer-events-none" />
                      <select
                        name="subCategory"
                        value={form.subCategory}
                        onChange={set}
                        disabled={!form.businessVertical}
                        className={`${inputCls} appearance-none pr-8 pl-8 disabled:bg-gray-50 disabled:cursor-not-allowed disabled:text-gray-400 ${errors.subCategory ? "border-red-400 focus:ring-red-200" : ""}`}
                      >
                        <option value="">
                          {form.businessVertical ? "Select Sub-Category" : "Select Category First"}
                        </option>
                        {subCatOptions.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                      <ChevronDown size={12} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-700 pointer-events-none" />
                    </div>
                    <ErrorMsg msg={errors.subCategory} />
                  </div>

                  {/* Sub-category pill chips */}
                  {form.businessVertical && subCatOptions.length > 0 && (
                    <div className="col-span-2 flex gap-1.5 flex-wrap -mt-1">
                      {subCatOptions.map(s => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => selectSubCat(s)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold border transition hover:-translate-y-px active:scale-[.97] ${
                            form.subCategory === s
                              ? "bg-amber-900 text-white border-amber-900"
                              : "bg-white text-gray-900 border-gray-300 hover:border-amber-900"
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* First Name */}
                  <div>
                    <Label required>First Name</Label>
                    <input
                      name="firstName"
                      value={form.firstName}
                      onChange={set}
                      placeholder="First Name"
                      className={`${inputCls} ${errors.firstName ? "border-red-400 focus:ring-red-200" : ""}`}
                    />
                    <ErrorMsg msg={errors.firstName} />
                  </div>

                  {/* Last Name */}
                  <div>
                    <Label required>Last Name</Label>
                    <input
                      name="lastName"
                      value={form.lastName}
                      onChange={set}
                      placeholder="Last Name"
                      className={`${inputCls} ${errors.lastName ? "border-red-400 focus:ring-red-200" : ""}`}
                    />
                    <ErrorMsg msg={errors.lastName} />
                  </div>

                  {/* Email & Phone */}
                  <TextInput
                    label="Email" required
                    name="email" value={form.email} onChange={set}
                    type="email" placeholder="email@example.com"
                    icon={Mail} error={errors.email}
                  />
                  <TextInput
                    label="Phone No." required
                    name="phone" value={form.phone} onChange={set}
                    type="tel" placeholder="+91 00000 00000"
                    icon={Phone} error={errors.phone}
                  />

                  {/* Stage */}
                  <div className="col-span-2">
                    <Label>Stage</Label>
                    <div className="relative">
                      <input readOnly value="Lead Created" className={`${inputCls} bg-gray-50 pr-40`} />
                      <span
                        className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-amber-50 border border-amber-200"
                        style={{ color: BRAND }}
                      >
                        <span className="w-1.5 h-1.5 rounded-full inline-block" style={{ background: BRAND }} />
                        Lead Created
                      </span>
                    </div>
                  </div>
                </div>
              </SectionCard>

              {/* ── Section 2: Organisation Details ───────────────────── */}
              <SectionCard
                icon={Building2}
                title="Client Organisation Details"
                action={
                  <button
                    onClick={() => setShowSearchOrg(true)}
                    className="flex items-center gap-1.5 text-[10px] font-bold px-3 py-1.5 rounded-lg border border-gray-900 bg-gray-50 text-gray-900 hover:bg-amber-900 hover:text-white transition active:scale-[.97]"
                  >
                    <CheckSquare size={11} /> Search Existing Org
                  </button>
                }
              >
                {/* Linked org banner */}
                {selectedOrg && (
                  <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border bg-amber-50 border-amber-200 mb-5">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-sm font-bold shrink-0 bg-gray-900">
                        {selectedOrg.name.charAt(0)}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-gray-900">{selectedOrg.name}</p>
                        <p className="text-[10px] text-gray-600 mt-0.5">
                          {selectedOrg.type} · {selectedOrg.city} · Auto-filled below
                        </p>
                      </div>
                    </div>
                    <button onClick={clearOrg} className="text-gray-500 hover:text-red-500 transition p-1">
                      <X size={14} />
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <TextInput label="Organisation Name" required name="orgName" value={form.orgName} onChange={set}
                    placeholder="Enter organisation name" icon={Building2} error={errors.orgName} />
                  <SelectInput label="Organisation Type" required name="orgType" value={form.orgType} onChange={set}
                    options={["Select", "Private Ltd.", "Public Ltd.", "LLP", "Sole Proprietor", "NGO", "Government"]} error={errors.orgType} />

                  <Field label="Organisation Address" required col2>
                    <textarea name="orgAddress" rows={2} value={form.orgAddress} onChange={set}
                      placeholder="Full address..." className={`${inputCls} resize-none ${errors.orgAddress ? "border-red-400 focus:ring-red-200" : ""}`} />
                    <ErrorMsg msg={errors.orgAddress} />
                  </Field>

                  <TextInput label="Website URL" name="url" value={form.url} onChange={set}
                    placeholder="https://website.com" icon={Globe} col2 />

                  <SubSection icon={User}   title="Point of Contact (POC)" />
                  <TextInput label="POC Name"        name="pocName"  value={form.pocName}  onChange={set} placeholder="Full name"        icon={User} />
                  <TextInput label="POC Designation" name="pocDesig" value={form.pocDesig} onChange={set} placeholder="e.g. CTO" />
                  <TextInput label="POC Email"       name="pocEmail" value={form.pocEmail} onChange={set} type="email" placeholder="poc@email.com"  icon={Mail} />
                  <TextInput label="POC Phone No."   name="pocPhone" value={form.pocPhone} onChange={set} type="tel"   placeholder="+91 00000 00000" icon={Phone} />

                  <SubSection icon={Shield} title="Compliance Details" />
                  <TextInput label="CIN"       name="cin"    value={form.cin}    onChange={set} placeholder="CIN number"  mono />
                  <TextInput label="PAN / TAN" name="panTan" value={form.panTan} onChange={set} placeholder="PAN/TAN"     mono />
                  <TextInput label="GST"       name="gst"    value={form.gst}    onChange={set} placeholder="GST number"  mono col2 />

                  <SubSection icon={PenLine} title="Authorised Signatory" />
                  <TextInput label="Auth. Sig. Name"        name="authSignName"  value={form.authSignName}  onChange={set} placeholder="Full name" />
                  <TextInput label="Auth. Sig. Designation" name="authSignDesig" value={form.authSignDesig} onChange={set} placeholder="Designation" />
                  <TextInput label="Phone" name="authSignPhone" value={form.authSignPhone} onChange={set} type="tel"   placeholder="+91 00000 00000"   icon={Phone} />
                  <TextInput label="Email" name="authSignEmail" value={form.authSignEmail} onChange={set} type="email" placeholder="email@example.com" icon={Mail} />

                  <SubSection icon={Star} title="Business Profile" />
                  <div>
                    <Label>Organisation Rating</Label>
                    <div className="relative">
                      <select name="orgRating" value={form.orgRating} onChange={set} className={`${inputCls} appearance-none pr-8`}>
                        {["Highest", "High", "Medium", "Low", "1-10"].map(r => <option key={r}>{r}</option>)}
                      </select>
                      <ChevronDown size={12} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-700 pointer-events-none" />
                    </div>
                    <div className="flex gap-0.5 mt-1.5 items-center">
                      {[1, 2, 3, 4, 5].map(s => (
                        <Star key={s} size={10} className="text-amber-400 fill-amber-400" />
                      ))}
                      <span className="text-[10px] text-gray-600 ml-1">{form.orgRating}</span>
                    </div>
                  </div>

                  <TextInput label="Area of Business" name="areaOfBusiness" value={form.areaOfBusiness} onChange={set}
                    placeholder="e.g. North India" icon={MapPin} />
                  <SelectInput label="Competitor CRM Type" name="competitorCrmType" value={form.competitorCrmType} onChange={set}
                    options={["Select", "Salesforce", "HubSpot", "Zoho", "MS Dynamics", "Custom", "None"]} />
                </div>
              </SectionCard>

              <div className="h-8" />
            </div>

            {/* ── RIGHT SIDEBAR ────────────────────────────────────────── */}
            <div className="space-y-4 sticky top-20" style={{ animation: "fadeUp .4s ease-out .08s both" }}>

              {/* Action buttons */}
              <div className="bg-white rounded-2xl border border-amber-200 shadow-sm p-5">
                <p className="text-[10px] font-bold text-gray-800 uppercase tracking-widest mb-4">Lead Actions</p>

                <button
                  onClick={() => handleSave("review")}
                  disabled={saving}
                  className="w-full text-white py-3 rounded-xl text-sm font-bold mb-2.5 flex items-center justify-center gap-2 hover:opacity-90 active:scale-[.98] transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                  style={{ background: BRAND }}
                >
                  {saving
                    ? <><svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"/></svg> Saving…</>
                    : <><CheckCircle size={14} /> Submit </>
                  }
                </button>

                <button
                  onClick={() => handleSave("qualify")}
                  disabled={saving}
                  className="w-full py-3 rounded-xl text-sm font-semibold mb-2.5 flex items-center justify-center gap-2 border border-gray-900 text-gray-900 hover:bg-gray-900 hover:text-white transition active:scale-[.98] disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <Star size={14} /> Save & Qualify
                </button>

                <button
                  onClick={() => handleSave("draft")}
                  disabled={saving}
                  className="w-full py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 border border-gray-300 text-gray-700 hover:bg-gray-50 hover:border-gray-900 transition active:scale-[.98] disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <FileText size={14} /> Save Draft
                </button>

                <div className="border-t border-dashed border-gray-300 mt-4 pt-3 flex gap-1">
                  <button
                    onClick={() => setShowNoteModal(true)}
                    className="flex-1 flex items-center justify-center gap-1.5 text-[11px] font-bold py-2 rounded-lg transition hover:bg-amber-50 text-amber-900"
                  >
                    <Plus size={12} /> Add Note
                    {notes.length > 0 && (
                      <span className="text-white text-[9px] rounded-full w-4 h-4 flex items-center justify-center bg-gray-900">
                        {notes.length}
                      </span>
                    )}
                  </button>
                  <button className="flex-1 flex items-center justify-center gap-1.5 text-[11px] font-bold text-red-400 py-2 rounded-lg hover:bg-red-50 transition">
                    <X size={12} /> Cancel
                  </button>
                </div>
              </div>

              {/* Assign To BDE */}
              <div className="bg-white rounded-2xl border border-gray-900 shadow-sm p-5">
                <div className="flex items-center gap-2 mb-3">
                  <Users size={13} className="text-amber-800" />
                  <p className="text-[10px] font-bold text-gray-800 uppercase tracking-widest">Assign To</p>
                  <span className="text-red-400 text-xs">*</span>
                </div>

                {selectedBDE ? (
                  <div className="flex items-center gap-3 p-3 rounded-xl border bg-amber-50 border-amber-200">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white text-xs font-bold shrink-0"
                      style={{ background: `linear-gradient(135deg, ${BRAND}, #7C4B2A)` }}
                    >
                      {selectedBDE.avatar}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-gray-900 text-sm truncate">{selectedBDE.name}</p>
                      <p className="text-[10px] text-gray-600 font-mono">{selectedBDE.code} · {selectedBDE.region}</p>
                    </div>
                    <button onClick={() => setSelectedBDE(null)} className="text-gray-500 hover:text-red-500 transition p-1 shrink-0">
                      <X size={13} />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowAssignBDE(true)}
                    className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm text-gray-700 hover:border-gray-900 transition bg-white"
                  >
                    <span className="flex items-center gap-2"><User size={13} /> Select sales executive</span>
                    <ChevronDown size={12} />
                  </button>
                )}

                <div className="flex items-start gap-1.5 mt-2.5 px-1">
                  <Shield size={10} className="text-blue-400 mt-0.5 shrink-0" />
                  <p className="text-[10px] text-gray-500">Manager-only field</p>
                </div>
              </div>

              {/* Category (Business Vertical) sidebar card */}
              {bv && (
                <div
                  className="rounded-2xl border-2 p-5 shadow-sm transition-all duration-300"
                  style={{ background: bv.bg, borderColor: bv.border }}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <Layers size={13} style={{ color: bv.color }} />
                    <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: bv.text }}>
                      Category
                    </p>
                    {isManualChange && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full ml-auto" style={{ background: bv.color, color: "white" }}>
                        Manual
                      </span>
                    )}
                    {isAutoMatched && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full ml-auto flex items-center gap-0.5" style={{ background: bv.color + "25", color: bv.text }}>
                        <Zap size={8} /> Auto
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <div
                      className="w-12 h-12 rounded-xl flex items-center justify-center text-white text-sm font-bold shadow-sm"
                      style={{ background: bv.color }}
                    >
                      {bv.code}
                    </div>
                    <div>
                      <p className="text-sm font-bold" style={{ color: bv.text }}>{bv.label}</p>
                      <p className="text-[10px] mt-0.5 flex items-center gap-1" style={{ color: bv.color }}>
                        {isManualChange
                          ? <><PenLine size={9} /> Manually overridden</>
                          : <><Zap size={9} /> Auto-assigned · {form.areaOfInterest}</>
                        }
                      </p>
                    </div>
                  </div>
                  {isManualChange && (
                    <button
                      type="button"
                      onClick={resetBVToAuto}
                      className="mt-3 w-full text-[10px] font-bold py-1.5 rounded-lg border transition"
                      style={{ borderColor: bv.color + "50", color: bv.text, background: bv.color + "15" }}
                    >
                      ↺ Reset to Auto ({BUSINESS_VERTICAL_MAP[form.areaOfInterest]?.code || "—"})
                    </button>
                  )}
                </div>
              )}

              {/* Required fields tracker */}
              <RequiredFieldsTracker form={form} errors={errors} submitted={submitted} />

              {/* Lead Source pill */}
              {form.leadSource && (
                <div className="bg-white rounded-2xl border border-gray-900 shadow-sm p-4">
                  <p className="text-[10px] font-bold text-gray-700 uppercase tracking-widest mb-2">Lead Source</p>
                  <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50">
                    <div className="w-2 h-2 rounded-full" style={{ background: BRAND }} />
                    <span className="text-sm font-semibold" style={{ color: BRAND }}>{form.leadSource}</span>
                  </div>
                </div>
              )}

              {/* Created by */}
              <CreatedByCard />

              {/* Notes */}
              <NotesPreview notes={notes} />
            </div>
          </div>
        </div>
      </div>

      {/* ── Modals ───────────────────────────────────────────────────────── */}
      {showSearchOrg && <SearchOrgModal onClose={() => setShowSearchOrg(false)} onSelect={fillOrg} />}
      {showNoteModal  && <NoteModal     onClose={() => setShowNoteModal(false)}  onSave={addNote} />}
      {showAssignBDE  && <AssignBDEModal onClose={() => setShowAssignBDE(false)} onSelect={setSelectedBDE} selected={selectedBDE} />}
      {toast          && <Toast message={toast.message} sub={toast.sub} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
