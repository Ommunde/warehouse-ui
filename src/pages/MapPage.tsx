import { useRef, useState } from "react";
import { api, ApiError } from "../api";
import { useAuth } from "../auth";
import { Dialog } from "../components/Dialog";
import { LoadDialog } from "../components/LoadDialog";
import { PalletPanel } from "../components/PalletPanel";
import { useToast } from "../components/Toast";
import { Legend, WarehouseMap } from "../components/WarehouseMap";
import { fmtTime } from "../format";
import type { Cell, Pallet, WarehouseMap as MapData } from "../types";
import { usePolling } from "../usePolling";

const POLL_MS = 3000; // well inside the 5 s freshness requirement

export function MapPage() {
  const { can } = useAuth();
  const notify = useToast();
  const { data, error, updatedAt, reload, setData } = usePolling(() => api<MapData>("/api/warehouse/map/"), POLL_MS);
  const [selected, setSelected] = useState<string | null>(null);
  const [loadOpen, setLoadOpen] = useState(false);
  const [confirm, setConfirm] = useState<Cell | null>(null);
  const [busy, setBusy] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const canOperate = can("technician", "admin");

  const select = (code: string) => {
    setSelected(code);
    if (window.innerWidth < 900) panelRef.current?.scrollIntoView({ block: "nearest" });
  };

  const openLoad = (code: string | null) => {
    setSelected(code ?? selected);
    setLoadOpen(true);
  };

  function loaded(pallet: Pallet, map: MapData) {
    setData(map);
    setLoadOpen(false);
    setSelected(pallet.location);
    notify("success", `Pallet ${pallet.pallet_number} loaded to ${pallet.location}.`);
  }

  async function unload() {
    if (!confirm?.pallet) return;
    const { code, pallet } = confirm;
    setBusy(true);
    try {
      const res = await api<{ pallet: Pallet; map: MapData }>("/api/warehouse/unload/", {
        method: "POST",
        body: { location: code, pallet_id: pallet.id },
      });
      setData(res.map);
      notify("success", `Pallet ${pallet.pallet_number} unloaded from ${code} and returned to A1. ${code} is now free.`);
    } catch (e) {
      notify("error", e instanceof ApiError ? e.message : "Unload failed. Try again.");
      reload();
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  if (!data) {
    return (
      <div className="page">
        {error ? (
          <p className="form-error" role="alert">{error} <button className="btn ghost" onClick={reload}>Retry</button></p>
        ) : (
          <p className="hint">Loading the floor…</p>
        )}
      </div>
    );
  }

  const s = data.summary;
  const cell = data.locations.find((c) => c.code === selected) ?? null;

  return (
    <div className="page">
      <div className="page-head">
        <div className="stats" aria-label="Storage summary">
          <div><strong data-testid="count-free">{s.free}</strong><span>free</span></div>
          <div><strong data-testid="count-occupied">{s.occupied}</strong><span>occupied</span></div>
          <div><strong>{s.total_storage}</strong><span>storage locations</span></div>
        </div>
        <div className="head-actions">
          <span className="live" role="status">
            {error ? `Can't refresh. Showing the state from ${updatedAt ? fmtTime(updatedAt) : "earlier"}.` : updatedAt ? `Live · updated ${fmtTime(updatedAt)}` : ""}
          </span>
          {canOperate && <button className="btn primary" onClick={() => openLoad(null)}>Load pallet</button>}
        </div>
      </div>

      <div className="map-layout">
        <div>
          <WarehouseMap cells={data.locations} selected={selected} onSelect={select} />
          <Legend />
        </div>
        <div ref={panelRef}>
          <PalletPanel cell={cell} canOperate={canOperate} onLoadHere={(code) => openLoad(code)} onUnload={setConfirm} />
          {!canOperate && <p className="hint ro">Your role can view the floor but not change stock.</p>}
        </div>
      </div>

      <LoadDialog open={loadOpen} onClose={() => setLoadOpen(false)} cells={data.locations}
                  initialLocation={cell && !cell.occupied && !cell.is_transfer_point ? cell.code : null}
                  onLoaded={loaded} onStale={reload} />

      <Dialog open={!!confirm} onClose={() => setConfirm(null)} title="Unload pallet?">
        {confirm?.pallet && (
          <div className="form">
            <p>
              The shuttle will return <strong>{confirm.pallet.pallet_number}</strong> ({confirm.pallet.item_name}, {confirm.pallet.quantity.toLocaleString()} units)
              from <strong>{confirm.code}</strong> to A1. It will leave warehouse stock.
            </p>
            <div className="actions">
              <button className="btn ghost" onClick={() => setConfirm(null)}>Cancel</button>
              <button className="btn danger" onClick={unload} disabled={busy}>{busy ? "Unloading…" : "Unload pallet"}</button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
