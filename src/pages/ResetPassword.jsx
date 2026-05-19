import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { resetPasswordApi } from "../services/authApi";

const ResetPassword = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";

  const [form, setForm] = useState({ password: "", confirm: "" });
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null); // "success" | "error"
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState({});

  const validate = () => {
    const e = {};
    if (form.password.length < 6) e.password = "Password must be at least 6 characters";
    if (form.password !== form.confirm) e.confirm = "Passwords do not match";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setStatus(null);
    try {
      const data = await resetPasswordApi(token, form.password);
      setStatus("success");
      setMessage(data.message || "Password reset successfully.");
      setTimeout(() => navigate("/"), 2500);
    } catch (err) {
      setStatus("error");
      setMessage(err.message || "Failed to reset password. The link may have expired.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-100">
      {/* Left hero */}
      <div className="hidden lg:flex w-[55%] flex-col justify-between p-16 text-white" style={{ backgroundColor: "#6B4F3A" }}>
        <div />
        <div className="flex flex-col items-center text-center gap-4">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 bg-white bg-opacity-20 rounded-xl flex items-center justify-center text-3xl">📦</div>
            <h1 className="text-3xl font-bold tracking-tight">CraftEdge World</h1>
          </div>
          <span className="px-4 py-1 rounded-full text-xs font-semibold tracking-widest bg-white bg-opacity-20">CRM</span>
          <p className="text-lg font-light opacity-90 max-w-xs leading-relaxed">
            Centralized Lead Management Across All Verticals
          </p>
        </div>
        <div className="text-center border-t border-white border-opacity-20 pt-6">
          <p className="text-xs tracking-widest text-white text-opacity-60">CEA · CEC · CES · CEPP</p>
        </div>
      </div>

      {/* Right form */}
      <div className="w-full lg:w-[45%] flex items-center justify-center p-8 bg-white overflow-y-auto">
        <div className="w-full max-w-md">
          <h2 className="text-3xl font-bold text-gray-900 mb-1">Reset Password</h2>
          <p className="text-gray-400 mb-8 text-sm">Enter your new password below.</p>

          {!token && (
            <div className="bg-red-50 border-l-4 border-red-400 px-4 py-3 rounded text-sm text-red-500 mb-4">
              Invalid or missing reset token.{" "}
              <button
                onClick={() => navigate("/forgot-password")}
                className="underline font-medium"
              >
                Request a new link
              </button>
            </div>
          )}

          {status === "success" ? (
            <div className="bg-green-50 border-l-4 border-green-400 px-4 py-4 rounded text-sm text-green-700">
              <p className="font-medium">Password updated!</p>
              <p className="mt-1">{message} Redirecting to sign in…</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* New password */}
              <div>
                <label className="block text-sm font-medium text-gray-800 mb-2">New Password</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm pointer-events-none">🔒</span>
                  <input
                    type={showPwd ? "text" : "password"}
                    value={form.password}
                    onChange={(e) => setForm(p => ({ ...p, password: e.target.value }))}
                    placeholder="At least 6 characters"
                    className={`w-full pl-10 pr-10 py-3 rounded-lg border text-sm outline-none focus:ring-2 transition ${
                      errors.password
                        ? "border-red-400 bg-red-50 focus:ring-red-200"
                        : "border-gray-200 bg-gray-50 focus:ring-blue-100 focus:border-blue-400"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd(!showPwd)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition"
                  >
                    {showPwd ? "👁️" : "👁️‍🗨️"}
                  </button>
                </div>
                {errors.password && <p className="text-xs text-red-500 mt-1">⚠️ {errors.password}</p>}
              </div>

              {/* Confirm password */}
              <div>
                <label className="block text-sm font-medium text-gray-800 mb-2">Confirm Password</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm pointer-events-none">🔒</span>
                  <input
                    type={showPwd ? "text" : "password"}
                    value={form.confirm}
                    onChange={(e) => setForm(p => ({ ...p, confirm: e.target.value }))}
                    placeholder="Re-enter password"
                    className={`w-full pl-10 pr-4 py-3 rounded-lg border text-sm outline-none focus:ring-2 transition ${
                      errors.confirm
                        ? "border-red-400 bg-red-50 focus:ring-red-200"
                        : "border-gray-200 bg-gray-50 focus:ring-blue-100 focus:border-blue-400"
                    }`}
                  />
                </div>
                {errors.confirm && <p className="text-xs text-red-500 mt-1">⚠️ {errors.confirm}</p>}
              </div>

              {status === "error" && (
                <div className="bg-red-50 border-l-4 border-red-400 px-4 py-3 rounded text-sm text-red-500">
                  {message}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !token}
                className={`w-full py-3 rounded-lg text-white font-semibold text-sm transition-all duration-200 ${
                  loading || !token ? "bg-blue-400 cursor-not-allowed" : "bg-blue-500 hover:bg-blue-600"
                }`}
              >
                {loading ? "Resetting…" : "Reset Password"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;
