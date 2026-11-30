import type { Cell } from "../types";
import { fmtDateTime } from "../format";

interface Props {
  cell: Cell | null;
  canOperate: boolean;
  onLoadHere: (code: string) => void;
  onUnload: (cell: Cell) => void;
}

export function PalletPanel({ cell, canOperate, onLoadHere, onUnload }: Props) {
  if (!cell) {
    return (
      <section className="panel" aria-live="polite" data-testid="panel">
        <h2>Pallet details</h2>
        <p className="hint">Select a location on the floor to see what is stored there.</p>
      </section>
    );
  }
  if (cell.is_transfer_point) {
    return (
      <section className="panel" aria-live="polite" data-testid="panel">
        <h2>A1 · Transfer point</h2>
        <p>Pallets enter and leave the warehouse here. A1 never holds stock: unloading sends a pallet back to A1 and removes it from stock.</p>
      </section>
    );
  }
  if (!cell.pallet) {
    return (
      <section className="panel" aria-live="polite" data-testid="panel">
        <h2>{cell.code} · Free</h2>
        <p>This storage location is empty.</p>
        {canOperate && (
          <button className="btn primary" onClick={() => onLoadHere(cell.code)}>Load pallet to {cell.code}</button>
        )}
      </section>
    );
  }
  const p = cell.pallet;
  return (
    <section className="panel" aria-live="polite" data-testid="panel">
      <h2>{cell.code} · Occupied</h2>
      <dl className="details">
        <dt>Pallet number</dt><dd data-testid="detail-pallet">{p.pallet_number}</dd>
        <dt>Barcode</dt><dd>{p.barcode}</dd>
        <dt>Item</dt><dd>{p.item_name}</dd>
        <dt>Quantity</dt><dd>{p.quantity.toLocaleString()}</dd>
        <dt>Loaded</dt><dd>{fmtDateTime(p.loaded_at)}{p.loaded_by ? ` by ${p.loaded_by}` : ""}</dd>
      </dl>
      {canOperate && (
        <button className="btn danger" onClick={() => onUnload(cell)}>Unload pallet</button>
      )}
    </section>
  );
}
