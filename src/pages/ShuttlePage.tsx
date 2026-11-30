import { api } from "../api";
import { fmtDateTime } from "../format";
import type { Shuttle } from "../types";
import { usePolling } from "../usePolling";

export function ShuttlePage() {
  const { data, error, reload } = usePolling(() => api<Shuttle>("/api/shuttle/"), 5000);
  return (
    <div className="page narrow">
      <h1>Shuttle</h1>
      {!data && !error && <p className="hint">Loading…</p>}
      {!data && error && <p className="form-error" role="alert">{error} <button className="btn ghost" onClick={reload}>Retry</button></p>}
      {data && (
        <section className="panel" aria-label="Shuttle status">
          <dl className="details">
            <dt>Identifier</dt><dd data-testid="shuttle-id">{data.identifier}</dd>
            <dt>Status</dt>
            <dd><span className={`badge ${data.status}`} data-testid="shuttle-status">{data.status_label}</span></dd>
            <dt>Battery</dt>
            <dd>
              <div className="battery" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={data.battery_percent} aria-label="Battery">
                <div className={`battery-fill${data.battery_percent < 20 ? " low" : ""}`} style={{ width: `${data.battery_percent}%` }} />
              </div>
              <strong data-testid="shuttle-battery">{data.battery_percent}%</strong>
            </dd>
            <dt>Last updated</dt><dd>{fmtDateTime(data.updated_at)}</dd>
          </dl>
          <p className="hint">Read-only: values come from the database and are not simulated.</p>
        </section>
      )}
    </div>
  );
}
