import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth";
import { roleLabel } from "../format";

export function Layout() {
  const { user, logout, can } = useAuth();
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <span className="brand">Warehouse floor</span>
          <nav aria-label="Main">
            <NavLink to="/" end>Map</NavLink>
            <NavLink to="/shuttle">Shuttle</NavLink>
            {can("auditor", "admin") && <NavLink to="/dashboard">Dashboard</NavLink>}
            {can("admin") && <NavLink to="/users">Users</NavLink>}
          </nav>
          <div className="whoami">
            <span data-testid="whoami">
              {user?.username} <span className="role-tag">{user && roleLabel(user.role)}</span>
            </span>
            <button className="btn ghost" onClick={logout}>Sign out</button>
          </div>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
    </>
  );
}
