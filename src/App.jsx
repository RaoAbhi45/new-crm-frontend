import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext.jsx";
import { useAuth } from "./hooks/UseAuth.js";

import Login from "./pages/Login";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import ManagerApp from "./manager/App";
import BdeDashboard from "./bde/App";

const Spinner = () => (
  <div className="flex min-h-screen items-center justify-center bg-gray-50">
    <div className="w-8 h-8 rounded-full border-4 border-amber-900 border-t-transparent animate-spin" />
  </div>
);

// Validates token (already done on app init in AuthContext) — redirects if not authenticated
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!isAuthenticated) return <Navigate to="/" replace />;
  return children;
};

const RoleRedirect = () => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/" replace />;
  if (user.role === "admin")   return <Navigate to="/admin/dashboard" replace />;
  if (user.role === "manager") return <Navigate to="/manager" replace />;
  return <Navigate to="/bde" replace />;
};

const AppRoutes = () => {
  const { isAuthenticated } = useAuth();
  return (
    <Routes>
      {/* Public */}
      <Route path="/"                  element={isAuthenticated ? <RoleRedirect /> : <Login />} />
      <Route path="/forgot-password"   element={<ForgotPassword />} />
      <Route path="/reset-password"    element={<ResetPassword />} />

      {/* Protected */}
      <Route path="/dashboard" element={<ProtectedRoute><RoleRedirect /></ProtectedRoute>} />
      <Route path="/manager/*" element={<ProtectedRoute><ManagerApp /></ProtectedRoute>} />
      <Route path="/bde/*"     element={<ProtectedRoute><BdeDashboard /></ProtectedRoute>} />
    </Routes>
  );
};

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
