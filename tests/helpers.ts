import { APIRequestContext, expect, Page, request } from "@playwright/test";

export type RoleKey = "ADMIN" | "AUDITOR" | "TECHNICIAN";

const API = (process.env.API_BASE_URL || process.env.VITE_API_BASE_URL || process.env.REACT_APP_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

export function creds(role: RoleKey) {
  const username = process.env[`EVAL_${role}_USERNAME`] || `demo_${role.toLowerCase()}`;
  const password = process.env[`EVAL_${role}_PASSWORD`];
  if (!password) throw new Error(`EVAL_${role}_PASSWORD is not set. See .env.example.`);
  return { username, password };
}

/** Unique per run so repeated runs never collide with leftovers or sample data. */
export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`.toUpperCase();

export async function apiLogin(role: RoleKey): Promise<{ api: APIRequestContext; token: string }> {
  const anon = await request.newContext({ baseURL: API });
  const res = await anon.post("/api/auth/login/", { data: creds(role) });
  expect(res.ok(), `API login for ${role} failed (${res.status()}). Is the API running and seeded?`).toBeTruthy();
  const { token } = await res.json();
  await anon.dispose();
  const api = await request.newContext({ baseURL: API, extraHTTPHeaders: { Authorization: `Bearer ${token}` } });
  return { api, token };
}

export async function signIn(page: Page, role: RoleKey) {
  const { username, password } = creds(role);
  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByTestId("whoami")).toContainText(username);
}

interface MapCell { code: string; occupied: boolean; is_transfer_point: boolean; pallet: { id: number; pallet_number: string } | null }

export async function floor(api: APIRequestContext): Promise<MapCell[]> {
  const res = await api.get("/api/warehouse/map/");
  expect(res.ok()).toBeTruthy();
  return (await res.json()).locations;
}

/** A currently free storage location, chosen at run time so tests do not depend on which sample cells are taken. */
export async function freeLocation(api: APIRequestContext, skip: string[] = []): Promise<string> {
  const cell = (await floor(api)).find((c) => !c.is_transfer_point && !c.occupied && !skip.includes(c.code));
  if (!cell) throw new Error("The warehouse is full: no free location for this test.");
  return cell.code;
}

export async function loadViaApi(api: APIRequestContext, location: string, tag = uid()) {
  const res = await api.post("/api/warehouse/load/", {
    data: { pallet_number: `PW-${tag}`, barcode: `PWB-${tag}`, item_name: "Test widgets", quantity: 5, location },
  });
  expect(res.status(), await res.text()).toBe(201);
  return { id: (await res.json()).pallet.id as number, pallet_number: `PW-${tag}`, barcode: `PWB-${tag}` };
}

/** Best-effort cleanup used in afterEach: frees the location whatever state the test left it in. */
export async function unloadQuietly(api: APIRequestContext, location: string) {
  await api.post("/api/warehouse/unload/", { data: { location } });
}
