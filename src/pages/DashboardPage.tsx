import { api } from "../api";
import { OccupancyChart } from "../components/OccupancyChart";
import { fmtDateTime, fmtTime } from "../format";
import type { Dashboard } from "../types";
import { usePolling } from "../usePolling";

export function DashboardPage() {
  const { data, error, updatedAt, reload } = usePolling(() => api<Dashboard>("/api/dashboard/"), 10000);
  if (!data) {
    return (
      <div className="page">
        {error ? <p className="form-error" role="alert">{error} <button className="btn ghost" onClick={reload}>Retry</button></p> : <p className="hint">Loading dashboard…</p>}
      </div>
    );
  }
  const s = data.summary;
  return (
    <div className="page">
      <div className="page-head">
        <h1>Dashboard</h1>
        <span className="live" role="status">{error ? "Can't refresh right now." : updatedAt ? `Updated ${fmtTime(updatedAt)}` : ""}</span>
      </div>

      <div className="stat-grid">
        <Stat id="occupied" label="Occupied" value={s.occupied} />
        <Stat id="free" label="Free" value={s.free} />
        <Stat id="percent" label="Full" value={`${s.occupancy_percent}%`} />
        <Stat id="units" label="Units in stock" value={s.total_units.toLocaleString()} />
        <Stat id="loaded" label="Loaded today" value={s.loaded_today} />
        <Stat id="unloaded" label="Unloaded today" value={s.unloaded_today} />
      </div>
      {s.oldest_pallet && (
        <p className="hint">Longest in storage: {s.oldest_pallet.pallet_number} at {s.oldest_pallet.location}, since {fmtDateTime(s.oldest_pallet.loaded_at)}.</p>
      )}

      <section className="panel">
        <h2>Occupancy over the last 7 days</h2>
        <OccupancyChart points={data.history} />
        <p className="hint" data-testid="history-note">{data.history_note}</p>
        <details>
          <summary>Show daily values</summary>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Day</th><th>Occupied</th><th>Free</th></tr></thead>
              <tbody>
                {data.history.map((p) => (
                  <tr key={p.date}><td>{p.date}{p.is_today ? " (today, live)" : ""}</td><td>{p.occupied}</td><td>{p.free}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <section className="panel">
        <h2>Pallets in the warehouse</h2>
        {data.pallets.length === 0 ? (
          <p className="hint">No pallets are stored right now.</p>
        ) : (
          <div className="table-wrap">
            <table data-testid="pallet-table">
              <thead><tr><th>Location</th><th>Pallet</th><th>Barcode</th><th>Item</th><th>Qty</th><th>Loaded</th><th>By</th></tr></thead>
              <tbody>
                {data.pallets.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.location}</strong></td><td>{p.pallet_number}</td><td>{p.barcode}</td><td>{p.item_name}</td>
                    <td>{p.quantity.toLocaleString()}</td><td>{fmtDateTime(p.loaded_at)}</td><td>{p.loaded_by ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Recent activity</h2>
        {data.recent_movements.length === 0 ? (
          <p className="hint">No loads or unloads recorded yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>When</th><th>Action</th><th>Pallet</th><th>Item</th><th>Location</th><th>By</th></tr></thead>
              <tbody>
                {data.recent_movements.map((m) => (
                  <tr key={m.id}>
                    <td>{fmtDateTime(m.created_at)}</td><td>{m.kind === "load" ? "Loaded" : "Unloaded"}</td>
                    <td>{m.pallet_number}</td><td>{m.item_name} × {m.quantity}</td><td>{m.location}</td><td>{m.user ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Stat({ id, label, value }: { id: string; label: string; value: string | number }) {
  return (
    <div className="stat" data-testid={`stat-${id}`}>
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}
