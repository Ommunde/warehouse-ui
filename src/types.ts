export type Role = "admin" | "auditor" | "technician";

export interface User {
  id: number;
  username: string;
  role: Role;
  is_active: boolean;
  last_login: string | null;
  date_joined: string;
}

export interface Pallet {
  id: number;
  pallet_number: string;
  barcode: string;
  item_name: string;
  quantity: number;
  location: string;
  loaded_at: string;
  loaded_by: string | null;
}

export interface Cell {
  code: string;
  column: string;
  row: number;
  is_transfer_point: boolean;
  occupied: boolean;
  pallet: Pallet | null;
}

export interface Summary {
  total_storage: number;
  occupied: number;
  free: number;
  occupancy_percent: number;
  total_units: number;
  loaded_today: number;
  unloaded_today: number;
  oldest_pallet: { pallet_number: string; location: string; loaded_at: string } | null;
}

export interface WarehouseMap {
  generated_at: string;
  summary: Summary;
  locations: Cell[];
}

export interface Shuttle {
  identifier: string;
  status: string;
  status_label: string;
  battery_percent: number;
  updated_at: string;
}

export interface HistoryPoint {
  date: string;
  occupied: number;
  free: number;
  is_today: boolean;
}

export interface Movement {
  id: number;
  kind: "load" | "unload";
  pallet_number: string;
  item_name: string;
  quantity: number;
  location: string;
  user: string | null;
  created_at: string;
}

export interface Dashboard {
  generated_at: string;
  summary: Summary;
  history: HistoryPoint[];
  history_note: string;
  pallets: Pallet[];
  recent_movements: Movement[];
}
