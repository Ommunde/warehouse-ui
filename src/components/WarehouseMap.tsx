import type { Cell } from "../types";

const COLS = ["A", "B", "C", "D", "E"];

function describe(c: Cell) {
  if (c.is_transfer_point) return "transfer point";
  return c.occupied ? `occupied by pallet ${c.pallet?.pallet_number}` : "free";
}

export function WarehouseMap({ cells, selected, onSelect }: { cells: Cell[]; selected: string | null; onSelect: (code: string) => void }) {
  const byCode = new Map(cells.map((c) => [c.code, c]));
  return (
    <div className="floor" role="group" aria-label="Warehouse floor, 5 by 5 grid">
      <span />
      {COLS.map((c) => (
        <span key={c} className="axis" aria-hidden="true">{c}</span>
      ))}
      {[1, 2, 3, 4, 5].map((row) => (
        <Row key={row} row={row} byCode={byCode} selected={selected} onSelect={onSelect} />
      ))}
    </div>
  );
}

function Row({ row, byCode, selected, onSelect }: { row: number; byCode: Map<string, Cell>; selected: string | null; onSelect: (c: string) => void }) {
  return (
    <>
      <span className="axis" aria-hidden="true">{row}</span>
      {COLS.map((col) => {
        const cell = byCode.get(`${col}${row}`);
        if (!cell) return <span key={col} />;
        const state = cell.is_transfer_point ? "transfer" : cell.occupied ? "occupied" : "free";
        return (
          <button
            key={cell.code}
            type="button"
            className={`cell ${state}${selected === cell.code ? " selected" : ""}`}
            data-testid={`cell-${cell.code}`}
            data-state={state}
            aria-pressed={selected === cell.code}
            aria-label={`${cell.code}, ${describe(cell)}`}
            onClick={() => onSelect(cell.code)}
          >
            <span className="code">{cell.code}</span>
            <span className="state">{state === "transfer" ? "Transfer point" : state === "occupied" ? "Occupied" : "Free"}</span>
            {cell.pallet && <span className="item">{cell.pallet.pallet_number}</span>}
          </button>
        );
      })}
    </>
  );
}

export function Legend() {
  return (
    <ul className="legend" aria-label="Legend">
      <li><span className="swatch free" aria-hidden="true" /> Free storage location</li>
      <li><span className="swatch occupied" aria-hidden="true" /> Occupied storage location</li>
      <li><span className="swatch transfer" aria-hidden="true" /> A1 transfer point (pallets enter and leave here)</li>
    </ul>
  );
}
