import { FormEvent, useState } from "react";
import { api, ApiError } from "../api";
import { Dialog } from "../components/Dialog";
import { useToast } from "../components/Toast";
import { fmtDateTime, roleLabel } from "../format";
import type { Role, User } from "../types";
import { usePolling } from "../usePolling";

export function UsersPage() {
  const notify = useToast();
  const { data, error, reload } = usePolling(() => api<User[]>("/api/users/"), 15000);
  const [form, setForm] = useState({ username: "", password: "", role: "technician" as Role });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resetFor, setResetFor] = useState<User | null>(null);
  const [removeFor, setRemoveFor] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [dialogError, setDialogError] = useState<string | null>(null);

  async function create(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError(null);
    setFieldErrors({});
    try {
      const u = await api<User>("/api/users/", { method: "POST", body: form });
      notify("success", `User ${u.username} created as ${roleLabel(u.role).toLowerCase()}.`);
      setForm({ username: "", password: "", role: "technician" });
      reload();
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        setFieldErrors(err.fields);
      }
    } finally {
      setBusy(false);
    }
  }

  async function act(fn: () => Promise<unknown>, okMessage: string) {
    try {
      await fn();
      notify("success", okMessage);
    } catch (err) {
      notify("error", err instanceof ApiError ? err.message : "Action failed.");
    }
    reload();
  }

  async function submitReset(e: FormEvent) {
    e.preventDefault();
    if (!resetFor) return;
    setDialogError(null);
    try {
      await api(`/api/users/${resetFor.id}/reset-password/`, { method: "POST", body: { password: newPassword } });
      notify("success", `Password reset for ${resetFor.username}. Their open sessions were ended.`);
      setResetFor(null);
    } catch (err) {
      setDialogError(err instanceof ApiError ? [err.message, ...(err.fields.password ?? [])].filter((v, i, a) => a.indexOf(v) === i).join(" ") : "Reset failed.");
    }
  }

  const fe = (name: string) => fieldErrors[name] && <p className="field-error">{fieldErrors[name].join(" ")}</p>;

  return (
    <div className="page">
      <h1>Users</h1>

      <section className="panel">
        <h2>Add a user</h2>
        <form className="form inline-form" onSubmit={create}>
          <div className="field">
            <label htmlFor="new-username">Username</label>
            <input id="new-username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} autoComplete="off" required />
            {fe("username")}
          </div>
          <div className="field">
            <label htmlFor="new-password">Password</label>
            <input id="new-password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="new-password" required />
            {fe("password")}
          </div>
          <div className="field">
            <label htmlFor="new-role">Role</label>
            <select id="new-role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
              <option value="technician">Technician</option>
              <option value="auditor">Auditor</option>
            </select>
          </div>
          <button className="btn primary" type="submit" disabled={busy}>Add user</button>
        </form>
        <p className="hint">Passwords need 10–128 characters, no spaces, and must not be common.</p>
        {formError && <p className="form-error" role="alert">{formError}</p>}
      </section>

      <section className="panel">
        <h2>All users</h2>
        {!data && error && <p className="form-error" role="alert">{error}</p>}
        {data && (
          <div className="table-wrap">
            <table data-testid="user-table">
              <thead><tr><th>Username</th><th>Role</th><th>Access</th><th>Last sign-in</th><th>Actions</th></tr></thead>
              <tbody>
                {data.map((u) => (
                  <tr key={u.id} data-testid={`user-row-${u.username}`}>
                    <td><strong>{u.username}</strong></td>
                    <td>
                      {u.role === "admin" ? "Admin" : (
                        <select aria-label={`Role for ${u.username}`} value={u.role}
                                onChange={(e) => act(() => api(`/api/users/${u.id}/`, { method: "PATCH", body: { role: e.target.value } }), `${u.username} is now ${e.target.value}.`)}>
                          <option value="technician">Technician</option>
                          <option value="auditor">Auditor</option>
                        </select>
                      )}
                    </td>
                    <td>{u.is_active ? "Active" : "Removed"}</td>
                    <td>{fmtDateTime(u.last_login)}</td>
                    <td className="row-actions">
                      {u.role === "admin" ? <span className="hint">Protected</span> : u.is_active ? (
                        <>
                          <button className="btn ghost" onClick={() => { setNewPassword(""); setDialogError(null); setResetFor(u); }}>Reset password</button>
                          <button className="btn ghost danger-text" onClick={() => setRemoveFor(u)}>Remove access</button>
                        </>
                      ) : (
                        <button className="btn ghost" onClick={() => act(() => api(`/api/users/${u.id}/`, { method: "PATCH", body: { is_active: true } }), `${u.username} can sign in again.`)}>Restore access</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Dialog open={!!resetFor} onClose={() => setResetFor(null)} title={`Reset password for ${resetFor?.username ?? ""}`}>
        <form className="form" onSubmit={submitReset}>
          <div className="field">
            <label htmlFor="reset-password">New password</label>
            <input id="reset-password" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" required />
          </div>
          {dialogError && <p className="form-error" role="alert">{dialogError}</p>}
          <div className="actions">
            <button type="button" className="btn ghost" onClick={() => setResetFor(null)}>Cancel</button>
            <button type="submit" className="btn primary">Reset password</button>
          </div>
        </form>
      </Dialog>

      <Dialog open={!!removeFor} onClose={() => setRemoveFor(null)} title="Remove access?">
        <div className="form">
          <p><strong>{removeFor?.username}</strong> will be signed out everywhere and will not be able to sign in. Their history stays. You can restore access later.</p>
          <div className="actions">
            <button className="btn ghost" onClick={() => setRemoveFor(null)}>Cancel</button>
            <button className="btn danger" onClick={() => { const u = removeFor!; setRemoveFor(null); act(() => api(`/api/users/${u.id}/`, { method: "DELETE" }), `${u.username} no longer has access.`); }}>Remove access</button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
