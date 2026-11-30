import { FormEvent, useEffect, useState } from "react";
import { api, ApiError } from "../api";
import type { Cell, Pallet, WarehouseMap } from "../types";
import { Dialog } from "./Dialog";

interface Props {
  open: boolean;
  onClose: () => void;
  cells: Cell[];
  initialLocation: string | null;
  onLoaded: (pallet: Pallet, map: WarehouseMap) => void;
  onStale: () => void;
}

const EMPTY = { pallet_number: "", barcode: "", item_name: "", quantity: "", location: "" };

export function LoadDialog({ open, onClose, cells, initialLocation, onLoaded, onStale }: Props) {
  const free = cells.filter((c) => !c.is_transfer_point && !c.occupied);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (open) {
      const pre = free.find((c) => c.code === initialLocation)?.code ?? free[0]?.code ?? "";
      setForm({ ...EMPTY, location: pre });
      setError(null);
      setFields({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFields({});
    try {
      const res = await api<{ pallet: Pallet; map: WarehouseMap }>("/api/warehouse/load/", {
        method: "POST",
        body: { ...form, quantity: form.quantity.trim() === "" ? "" : Number(form.quantity) },
      });
      onLoaded(res.pallet, res.map);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFields(err.fields);
        if (err.status === 409) onStale(); // someone else changed the floor: refresh the map behind the dialog
      } else setError("Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const field = (name: keyof typeof EMPTY, label: string, extra: Record<string, unknown> = {}) => (
    <div className="field">
      <label htmlFor={`load-${name}`}>{label}</label>
      <input
        id={`load-${name}`}
        name={name}
        value={form[name]}
        onChange={set(name)}
        required
        aria-invalid={!!fields[name]}
        aria-describedby={fields[name] ? `load-${name}-err` : undefined}
        autoComplete="off"
        {...extra}
      />
      {fields[name] && <p className="field-error" id={`load-${name}-err`}>{fields[name].join(" ")}</p>}
    </div>
  );

  return (
    <Dialog open={open} onClose={onClose} title="Load pallet">
      <form onSubmit={submit} className="form" noValidate>
        <p className="hint">The pallet is palletized at A1, then the shuttle moves it to the destination.</p>
        {field("pallet_number", "Pallet number", { placeholder: "e.g. PAL-2041", maxLength: 40 })}
        {field("barcode", "Barcode", { placeholder: "e.g. 8901234567890", maxLength: 64 })}
        {field("item_name", "Item / product name", { maxLength: 120 })}
        {field("quantity", "Quantity", { type: "number", inputMode: "numeric", min: 1, max: 1000000, step: 1 })}
        <div className="field">
          <label htmlFor="load-location">Destination location</label>
          <select id="load-location" name="location" value={form.location} onChange={set("location")} required
                  aria-invalid={!!fields.location} aria-describedby={fields.location ? "load-location-err" : undefined}>
            {free.length === 0 && <option value="">No free locations</option>}
            {free.map((c) => (
              <option key={c.code} value={c.code}>{c.code}</option>
            ))}
          </select>
          {fields.location && <p className="field-error" id="load-location-err">{fields.location.join(" ")}</p>}
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn primary" disabled={busy || free.length === 0}>
            {busy ? "Loading…" : "Load pallet"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
