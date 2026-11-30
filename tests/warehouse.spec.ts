import { APIRequestContext, expect, test } from "@playwright/test";
import { apiLogin, creds, floor, freeLocation, loadViaApi, signIn, uid, unloadQuietly } from "./helpers";

let tech: APIRequestContext;
const touched: string[] = [];

test.beforeAll(async () => {
  tech = (await apiLogin("TECHNICIAN")).api;
});
test.afterEach(async () => {
  while (touched.length) await unloadQuietly(tech, touched.pop()!);
});
test.afterAll(async () => {
  await tech.dispose();
});

test.describe("technician: load and unload", () => {
  test("loads a pallet through the dialog, shows it on the map, then unloads it", async ({ page }) => {
    const loc = await freeLocation(tech);
    touched.push(loc);
    const tag = uid();
    await signIn(page, "TECHNICIAN");

    const freeBefore = Number(await page.getByTestId("count-free").innerText());
    await expect(page.getByTestId(`cell-${loc}`)).toHaveAttribute("data-state", "free");

    await page.getByRole("button", { name: "Load pallet" }).first().click();
    const dialog = page.getByRole("dialog", { name: "Load pallet" });
    await dialog.getByLabel("Pallet number").fill(`PW-${tag}`);
    await dialog.getByLabel("Barcode").fill(`PWB-${tag}`);
    await dialog.getByLabel("Item / product name").fill("Hydraulic hose");
    await dialog.getByLabel("Quantity").fill("12");
    await dialog.getByLabel("Destination location").selectOption(loc);
    await dialog.getByRole("button", { name: "Load pallet" }).click();

    await expect(page.getByRole("status").filter({ hasText: `loaded to ${loc}` })).toBeVisible();
    await expect(page.getByTestId(`cell-${loc}`)).toHaveAttribute("data-state", "occupied");
    await expect(page.getByTestId("count-free")).toHaveText(String(freeBefore - 1));
    const panel = page.getByTestId("panel");
    await expect(panel).toContainText(`PW-${tag}`);
    await expect(panel).toContainText("Hydraulic hose");
    await expect(panel).toContainText("12");

    await panel.getByRole("button", { name: "Unload pallet" }).click();
    await page.getByRole("dialog", { name: "Unload pallet?" }).getByRole("button", { name: "Unload pallet" }).click();
    await expect(page.getByRole("status").filter({ hasText: `unloaded from ${loc}` })).toBeVisible();
    await expect(page.getByTestId(`cell-${loc}`)).toHaveAttribute("data-state", "free");
    await expect(page.getByTestId("count-free")).toHaveText(String(freeBefore));
    // Persistence: the API agrees, and the pallet is gone from stock.
    const cell = (await floor(tech)).find((c) => c.code === loc)!;
    expect(cell.occupied).toBe(false);
  });

  test("rejects a duplicate pallet number and a taken location with clear messages", async ({ page }) => {
    const a = await freeLocation(tech);
    touched.push(a);
    const p = await loadViaApi(tech, a);
    const b = await freeLocation(tech, [a]);
    await signIn(page, "TECHNICIAN");

    await page.getByRole("button", { name: "Load pallet" }).first().click();
    const dialog = page.getByRole("dialog", { name: "Load pallet" });
    await dialog.getByLabel("Pallet number").fill(p.pallet_number.toLowerCase()); // case-insensitive duplicate
    await dialog.getByLabel("Barcode").fill(`NEW-${uid()}`);
    await dialog.getByLabel("Item / product name").fill("Anything");
    await dialog.getByLabel("Quantity").fill("1");
    await dialog.getByLabel("Destination location").selectOption(b);
    await dialog.getByRole("button", { name: "Load pallet" }).click();
    await expect(dialog.getByRole("alert")).toContainText(`already in the warehouse at ${a}`);
    await expect(page.getByTestId(`cell-${b}`)).toHaveAttribute("data-state", "free"); // nothing changed

    // Another session fills the chosen destination while the dialog is open.
    await dialog.getByLabel("Pallet number").fill(`PW-${uid()}`);
    touched.push(b);
    await loadViaApi(tech, b);
    await dialog.getByRole("button", { name: "Load pallet" }).click();
    await expect(dialog.getByRole("alert")).toContainText(`${b} is already occupied`);
  });

  test("shows an inline error for an invalid quantity", async ({ page }) => {
    await signIn(page, "TECHNICIAN");
    await page.getByRole("button", { name: "Load pallet" }).first().click();
    const dialog = page.getByRole("dialog", { name: "Load pallet" });
    await dialog.getByLabel("Pallet number").fill(`PW-${uid()}`);
    await dialog.getByLabel("Barcode").fill(`PWB-${uid()}`);
    await dialog.getByLabel("Item / product name").fill("Bolts");
    await dialog.getByLabel("Quantity").fill("1.5");
    await dialog.getByRole("button", { name: "Load pallet" }).click();
    await expect(dialog.getByText("Quantity must be a whole number")).toBeVisible();
  });

  test("a change made in another session appears within five seconds", async ({ browser }) => {
    const loc = await freeLocation(tech);
    touched.push(loc);
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await signIn(page, "AUDITOR"); // a different user and session from the one that changes stock
    await expect(page.getByTestId(`cell-${loc}`)).toHaveAttribute("data-state", "free");
    await loadViaApi(tech, loc);
    await expect(page.getByTestId(`cell-${loc}`)).toHaveAttribute("data-state", "occupied", { timeout: 5_000 });
    await unloadQuietly(tech, loc);
    await expect(page.getByTestId(`cell-${loc}`)).toHaveAttribute("data-state", "free", { timeout: 5_000 });
    await ctx.close();
  });
});

test.describe("roles", () => {
  test("auditor can view everything but has no stock controls, and the API refuses stock changes", async ({ page }) => {
    const loc = await freeLocation(tech);
    await signIn(page, "AUDITOR");
    await expect(page.getByRole("button", { name: "Load pallet" })).toHaveCount(0);
    await page.getByTestId(`cell-${loc}`).click();
    await expect(page.getByTestId("panel")).toContainText("empty");
    await expect(page.getByRole("button", { name: /Load pallet to/ })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Dashboard" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Users" })).toHaveCount(0);

    const { api } = await apiLogin("AUDITOR");
    const res = await api.post("/api/warehouse/load/", {
      data: { pallet_number: `PW-${uid()}`, barcode: `PWB-${uid()}`, item_name: "x", quantity: 1, location: loc },
    });
    expect(res.status()).toBe(403);
    expect((await api.post("/api/warehouse/unload/", { data: { location: loc } })).status()).toBe(403);
    expect((await api.get("/api/users/")).status()).toBe(403);
    await api.dispose();
  });

  test("technician cannot open the dashboard or user admin, in the UI or the API", async ({ page }) => {
    await signIn(page, "TECHNICIAN");
    await expect(page.getByRole("link", { name: "Dashboard" })).toHaveCount(0);
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "No access" })).toBeVisible();
    await page.goto("/users");
    await expect(page.getByRole("heading", { name: "No access" })).toBeVisible();
    expect((await tech.get("/api/dashboard/")).status()).toBe(403);
    expect((await tech.get("/api/users/")).status()).toBe(403);
  });

  test("every role can see the shuttle page", async ({ page }) => {
    await signIn(page, "AUDITOR");
    await page.getByRole("link", { name: "Shuttle" }).click();
    await expect(page.getByTestId("shuttle-id")).not.toBeEmpty();
    await expect(page.getByTestId("shuttle-status")).not.toBeEmpty();
    await expect(page.getByTestId("shuttle-battery")).toHaveText(/^\d{1,3}%$/);
  });

  test("an unauthenticated visitor is sent to sign in and a wrong password is explained", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
    await page.getByLabel("Username").fill(creds("TECHNICIAN").username);
    await page.getByLabel("Password").fill("definitely-wrong-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert")).toContainText("Invalid username or password");
  });
});

test.describe("auditor dashboard", () => {
  test("shows live counts and seven days of history that end at today's real state", async ({ page }) => {
    await signIn(page, "AUDITOR");
    await page.getByRole("link", { name: "Dashboard" }).click();
    const bars = page.getByTestId("history-bar");
    await expect(bars).toHaveCount(7);

    const cells = await floor(tech);
    const occupied = cells.filter((c) => !c.is_transfer_point && c.occupied).length;
    await expect(page.getByTestId("stat-occupied")).toContainText(String(occupied));
    await expect(page.getByTestId("stat-free")).toContainText(String(24 - occupied));

    const last = bars.nth(6);
    await expect(last).toHaveAttribute("data-occupied", String(occupied));
    for (let i = 0; i < 7; i++) {
      const b = bars.nth(i);
      expect(Number(await b.getAttribute("data-occupied")) + Number(await b.getAttribute("data-free"))).toBe(24);
    }
    await expect(page.getByTestId("history-note")).toContainText("end of that day");
    await expect(page.getByTestId("pallet-table").locator("tbody tr")).toHaveCount(occupied);
  });
});

test.describe("admin: user management", () => {
  test("creates a technician who can sign in, then removes their access", async ({ page, browser }) => {
    const username = `pw_user_${uid().toLowerCase()}`;
    const password = `Forklift-${Math.random().toString(36).slice(2, 10)}-77`;
    await signIn(page, "ADMIN");
    await page.getByRole("link", { name: "Users" }).click();
    await page.getByLabel("Username", { exact: true }).fill(username);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByLabel("Role", { exact: true }).selectOption("technician");
    await page.getByRole("button", { name: "Add user" }).click();
    const row = page.getByTestId(`user-row-${username}`);
    await expect(row).toBeVisible();

    // The new user can sign in and use stock controls.
    const ctx = await browser.newContext();
    const other = await ctx.newPage();
    await other.goto("/login");
    await other.getByLabel("Username").fill(username);
    await other.getByLabel("Password").fill(password);
    await other.getByRole("button", { name: "Sign in" }).click();
    await expect(other.getByRole("button", { name: "Load pallet" }).first()).toBeVisible();

    // Removing access ends their session on its next request and blocks new sign-ins.
    await row.getByRole("button", { name: "Remove access" }).click();
    await page.getByRole("dialog", { name: "Remove access?" }).getByRole("button", { name: "Remove access" }).click();
    await expect(row).toContainText("Removed");
    await other.reload();
    await expect(other).toHaveURL(/\/login$/);
    await other.getByLabel("Username").fill(username);
    await other.getByLabel("Password").fill(password);
    await other.getByRole("button", { name: "Sign in" }).click();
    await expect(other.getByRole("alert")).toContainText("Invalid username or password");
    await ctx.close();
  });
});

test("the map is usable on a phone-sized screen without sideways scrolling", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 700 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await signIn(page, "TECHNICIAN");
  await expect(page.getByTestId("cell-A1")).toHaveAttribute("data-state", "transfer");
  await expect(page.locator("[data-testid^=cell-]")).toHaveCount(25);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const size = await page.getByTestId("cell-E5").boundingBox();
  expect(size!.width).toBeGreaterThan(40); // large enough to tap
  await ctx.close();
});
