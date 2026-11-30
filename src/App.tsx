import { ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth";
import { Layout } from "./components/Layout";
import { ToastProvider } from "./components/Toast";
import { DashboardPage } from "./pages/DashboardPage";
import { Login } from "./pages/Login";
import { MapPage } from "./pages/MapPage";
import { ShuttlePage } from "./pages/ShuttlePage";
import { UsersPage } from "./pages/UsersPage";
import type { Role } from "./types";

function RequireAuth() {
  const { user, loading } = useAuth();
  if (loading) return <p className="page hint">Loading…</p>;
  return user ? <Layout /> : <Navigate to="/login" replace />;
}

// The API enforces every rule; this only avoids showing screens whose requests would be refused.
function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { can } = useAuth();
  if (can(...roles)) return <>{children}</>;
  return (
    <div className="page narrow" role="alert">
      <h1>No access</h1>
      <p>Your role can't open this page.</p>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route element={<RequireAuth />}>
              <Route index element={<MapPage />} />
              <Route path="shuttle" element={<ShuttlePage />} />
              <Route path="dashboard" element={<RequireRole roles={["auditor", "admin"]}><DashboardPage /></RequireRole>} />
              <Route path="users" element={<RequireRole roles={["admin"]}><UsersPage /></RequireRole>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
