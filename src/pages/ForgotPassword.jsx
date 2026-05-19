import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { forgotPasswordApi } from "../services/authApi";

const ForgotPassword = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null); // "success" | "error"
  const [message, setMessage] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setStatus(null);
    try {
      const data = await forgotPasswordApi(email.trim());
      setStatus("success");
      setMessage(data.message || "Reset link sent! Check your inbox.");
    } catch (err) {
      setStatus("error");
      setMessage(err.message || "Failed to send reset link. Please try again.");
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
          <button
            onClick={() => navigate("/")}
            className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-6 transition"
          >
            ← Back to Sign In
          </button>

          <h2 className="text-3xl font-bold text-gray-900 mb-1">Forgot Password</h2>
          <p className="text-gray-400 mb-8 text-sm">
            Enter your work email and we'll send you a reset link.
          </p>

          {status === "success" ? (
            <div className="bg-green-50 border-l-4 border-green-400 px-4 py-4 rounded text-sm text-green-700">
              <p className="font-medium">Email sent!</p>
              <p className="mt-1">{message}</p>
              <button
                onClick={() => navigate("/")}
                className="mt-3 text-blue-500 hover:text-blue-700 font-medium text-sm"
              >
                Back to Sign In →
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-800 mb-2">Email Address</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm pointer-events-none">✉️</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@craftedge.com"
                    required
                    className="w-full pl-10 pr-4 py-3 rounded-lg border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 transition"
                  />
                </div>
              </div>

              {status === "error" && (
                <div className="bg-red-50 border-l-4 border-red-400 px-4 py-3 rounded text-sm text-red-500">
                  {message}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className={`w-full py-3 rounded-lg text-white font-semibold text-sm transition-all duration-200 ${
                  loading ? "bg-blue-400 cursor-not-allowed" : "bg-blue-500 hover:bg-blue-600"
                }`}
              >
                {loading ? "Sending…" : "Send Reset Link"}
              </button>
            </form>
          )}

          <div className="mt-8 pt-6 border-t border-gray-100 text-center text-sm text-gray-400">
            Having trouble?{" "}
            <a href="#" className="text-blue-500 font-medium hover:text-blue-700 transition">
              Contact your administrator
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
