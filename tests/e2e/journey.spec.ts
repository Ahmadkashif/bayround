import { expect, type Page, test } from "@playwright/test";
import { checkPage, lastMail, linkIn, newEmail, password, signIn, signUp } from "./helpers";

// Each test has its own address, so the sign-up limit does not stop the tests.
let n = 0;
test.beforeEach(async ({ context }, info) => { await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.1.${info.project.name === "phone" ? 2 : 1}.${++n}` }); });

/** The browser's day, some days back. */
const daysAgo = (d: number) => new Date(Date.now() - d * 86400_000).toLocaleDateString("en-CA");
const watch = (page: Page) => { const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); }); return errors; };
async function setUp(page: Page, cards = 2) {
  await page.getByLabel("Name of your greenhouse").fill("North house");
  await page.getByLabel("Crop").fill("Tomato");
  await page.getByLabel("Cards", { exact: true }).fill(String(cards));
  await page.getByLabel("Card size").selectOption("250x200");
  await page.getByLabel("Day the cards were hung").fill(daysAgo(14));
  await page.getByRole("button", { name: "Set up my round" }).click();
  await expect(page.getByRole("link", { name: "Bay 1" })).toBeVisible();
}
async function typeCount(page: Page, card: number, whitefly: number) {
  const stop = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: `Card ${card}` }) });
  await stop.getByRole("button", { name: "Type the numbers" }).click();
  await stop.getByLabel("Whitefly").fill(String(whitefly));
  await stop.getByRole("button", { name: "Save numbers" }).click();
  await expect(stop.getByText(/Counted and checked|Kept on this phone/)).toBeVisible();
}
const signOut = async (page: Page) => { await page.goto("/app"); await page.getByText("More", { exact: true }).click(); await page.getByRole("button", { name: "Sign out" }).click(); await page.waitForURL((u) => !u.pathname.startsWith("/app")); };

test("a grower's first week: set up, photograph, correct, see the bay, do the task, send the report", async ({ page, browser }) => {
  test.setTimeout(180_000);
  const errors = watch(page), email = await signUp(page);
  await setUp(page);

  // Last week, typed in from the notebook.
  await page.goto("/app/walk");
  await page.getByLabel("Counted on").fill(daysAgo(7));
  await typeCount(page, 1, 2);
  await typeCount(page, 2, 3);

  // My line.
  await page.goto("/app/plan");
  await page.getByLabel(/act/i).first().fill("5");
  await page.getByRole("button", { name: /save/i }).first().click();

  // This week: a photo of card 1, and a number for card 2.
  await page.goto("/app/walk");
  await page.getByLabel("Choose a photo of card 1").setInputFiles("tests/photo.jpg");
  await page.getByRole("link", { name: "Check it" }).click({ timeout: 90_000 });
  await expect(page.getByText("Nobody has checked it yet")).toBeVisible();
  const number = page.getByLabel("Whitefly on this card"), was = Number(await number.inputValue());
  expect(was).toBeGreaterThan(5);

  // Take one mark off with a tap, undo it, take it off again, and add two with the button.
  const photo = page.getByRole("img", { name: "The sticky card, laid flat" });
  await photo.scrollIntoViewIfNeeded();
  const { reading } = await (await page.request.get(`/api/readings/${page.url().split("/").at(-1)}`)).json() as { reading: { marks: { x: number; y: number }[]; width_mm: number; height_mm: number } };
  // The mark that stands farthest from the others, so the tap can only mean one.
  const gap = (m: { x: number; y: number }) => Math.min(...reading.marks.filter((o) => o !== m).map((o) => Math.hypot(o.x - m.x, o.y - m.y)));
  const alone = reading.marks.toSorted((a, b) => gap(b) - gap(a))[0], box = (await photo.boundingBox())!;
  const spot = { x: box.x + (alone.x / reading.width_mm) * box.width, y: box.y + (alone.y / reading.height_mm) * box.height };
  await page.mouse.click(spot.x, spot.y);
  await expect(number).toHaveValue(String(was - 1));
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(number).toHaveValue(String(was));
  // The unsure marks go in one step, and come back in one.
  await page.getByRole("button", { name: "Take off unsure marks" }).click();
  expect(Number(await number.inputValue())).toBeLessThan(was);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(number).toHaveValue(String(was));
  await page.getByRole("button", { name: "One Whitefly more" }).click();
  await page.getByRole("button", { name: "One Whitefly more" }).click();
  await expect(number).toHaveValue(String(was + 2));
  await checkPage(page);
  const count = page.url();
  await page.getByRole("button", { name: /save/i }).click();
  await page.waitForURL(/bays|counts$/);
  await page.goto(count);
  await expect(page.getByText(/Checked by Owner/)).toBeVisible();
  await expect(page.getByText(`The machine counted ${was} whiteflies`)).toBeVisible();

  await page.goto("/app/walk");
  await typeCount(page, 2, 30);

  // The bay is over the line, a task is there, and one email went out.
  await page.goto("/app");
  await expect(page.getByText("Over your line", { exact: true }).first()).toBeVisible();
  await checkPage(page);
  expect(lastMail(email)).toContain("Bay 1");
  await page.goto("/app/tasks");
  const task = page.getByRole("region", { name: "Open" }).getByRole("listitem").first();
  await task.getByLabel("What you did or found").fill("Eggs on the lower leaves.");
  await task.getByRole("button", { name: "Mark done" }).click();
  await expect(page.getByRole("region", { name: "Done" }).getByText("Eggs on the lower leaves.")).toBeVisible();
  await checkPage(page);

  // The report as files, and as a page for an advisor without an account.
  await page.goto("/app");
  for (const [link, file] of [["Report as PDF", /\.pdf$/], ["Spreadsheet", /\.xlsx$/]] as const) {
    const got = page.waitForEvent("download");
    await page.getByRole("link", { name: link }).click();
    expect((await got).suggestedFilename()).toMatch(file);
  }
  await page.getByRole("button", { name: "Make a page to send" }).click();
  if (await page.getByRole("button", { name: "Make a link" }).waitFor({ timeout: 10_000 }).then(() => true, () => false)) await page.getByRole("button", { name: "Make a link" }).click();
  const url = await page.locator("code").innerText(), other = await browser.newContext(), advisor = await other.newPage();
  expect((await advisor.goto(url))!.headers()["x-robots-tag"]).toContain("noindex");
  await expect(advisor.getByText("Over your line", { exact: true }).first()).toBeVisible();
  await expect(advisor.getByText("Eggs on the lower leaves.")).toBeVisible();
  await checkPage(advisor);
  await page.getByRole("button", { name: "Switch off" }).click();
  await expect(page.getByRole("button", { name: "Make a link" })).toBeVisible();
  expect((await advisor.goto(url))!.status()).toBe(404);
  await other.close();

  // It is all there tomorrow.
  await signOut(page);
  await signIn(page, email);
  await expect(page.getByText("Over your line", { exact: true }).first()).toBeVisible();
  await page.goto("/app/history");
  await expect(page.getByText(/count checked/i).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("a photo without a card is refused with a reason, and four corners can be shown by hand", async ({ page }) => {
  await signUp(page); await setUp(page);
  await page.goto("/app/walk");
  await page.getByLabel("Choose a photo of card 1").setInputFiles("tests/leaf.jpg");
  await expect(page.getByText("We can't find a yellow or blue card")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("link", { name: "Show us the card" }).click();
  await expect(page.getByRole("button", { name: "Count with these corners" })).toBeVisible();
  const corner = page.getByRole("button", { name: /Corner top left/ });
  await corner.focus(); await page.keyboard.press("ArrowRight");
  await checkPage(page);
});

test("no signal: the page opens, the count waits on the phone, and goes up once", async ({ page, context }) => {
  await signUp(page); await setUp(page);
  await page.goto("/app/walk");
  await expect(page.getByRole("heading", { name: "Card 1" })).toBeVisible();
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload(); await expect(page.getByRole("heading", { name: "Card 1" })).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await typeCount(page, 1, 12);
  await expect(page.getByText("1 waiting to go up from this phone")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Kept on this phone")).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText("Counted and checked")).toBeVisible({ timeout: 20_000 });
  await page.goto("/app/counts");
  await expect(page.getByText("12 whiteflies")).toHaveCount(1);
});

test("invite a scout, reset a password, export and delete", async ({ page, browser }) => {
  const errors = watch(page), email = await signUp(page), guest = newEmail("guest");
  await setUp(page);
  await page.goto("/app/settings");
  await page.getByLabel("Email of the person to invite").fill(guest);
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(page.getByText(guest)).toBeVisible();
  const other = await browser.newContext(), theirs = await other.newPage();
  await theirs.goto(linkIn(lastMail(guest)));
  await expect(theirs.getByRole("heading", { name: "Join Corner Shop" })).toBeVisible();
  await checkPage(theirs);
  await theirs.getByLabel("Your name").fill("Guest");
  await theirs.getByLabel("Password").fill(password);
  await theirs.getByRole("button", { name: "Create account and join" }).click();
  await expect(theirs.getByRole("link", { name: "Bay 1" })).toBeVisible();
  await theirs.goto("/app/settings");
  await expect(theirs.getByRole("button", { name: "Delete workspace" })).toHaveCount(0);
  await theirs.goto("/app/plan");
  await checkPage(theirs);
  // The zone came from the browser when the workspace was made. Only an owner can change it.
  await page.goto("/app/settings"); const zone = page.getByRole("combobox", { name: "Time zone" }); await expect(zone).toHaveValue(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone));
  await zone.selectOption("America/Los_Angeles"); await page.getByRole("button", { name: "Save time zone" }).click(); await expect(page.getByText("Saved.")).toBeVisible();
  await page.reload(); await expect(zone).toHaveValue("America/Los_Angeles"); await theirs.goto("/app/settings");
  await expect(theirs.getByText("Pacific. An owner can change it.")).toBeVisible(); await expect(theirs.getByRole("combobox", { name: "Time zone" })).toHaveCount(0);
  await other.close();

  await signOut(page);
  await page.goto("/forgot");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send me a link" }).click();
  await expect(page.getByText("a link is on its way")).toBeVisible();
  await page.goto(linkIn(lastMail(email)));
  await page.getByLabel("New password").fill("a brand new password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await page.waitForURL("**/sign-in?reset=1");
  await signIn(page, email, "a brand new password");
  await page.goto("/app/settings");
  const zip = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download everything" }).click();
  expect((await zip).suggestedFilename()).toMatch(/\.zip$/);
  await page.getByRole("button", { name: "Delete workspace" }).click();
  await page.getByRole("button", { name: "Yes, delete workspace" }).click();
  await page.waitForURL("**/welcome");
  expect(errors).toEqual([]);
});

test("the sample needs no account, and every screen of it is accessible", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watch(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Try it with sample data" }).first().click();
  await page.waitForURL("**/app");
  await expect(page.getByText(/sample data/i).first()).toBeVisible();
  const bay = await page.getByRole("link", { name: "Bay 2" }).first().getAttribute("href");
  const card = await page.getByRole("link", { name: /^Card 1:/ }).first().getAttribute("href");
  for (const path of ["/app", bay!, card!, "/app/walk", "/app/counts", "/app/tasks", "/app/cards", "/app/labels", "/app/plan", "/app/history", "/app/settings", "/app/account"]) { await page.goto(path); await page.waitForLoadState("networkidle"); await checkPage(page); }
  expect(errors).toEqual([]);
});

test("wrong password says so, and the contact form answers", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("nobody@example.com");
  await page.getByLabel("Password").fill("not the password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
  await page.goto("/contact");
  await page.getByLabel(/name/i).first().fill("Sam");
  await page.getByLabel(/email/i).first().fill("sam@example.com");
  await page.getByRole("textbox").last().fill("Do you count thrips?");
  await page.getByRole("button", { name: /send/i }).click();
  await expect(page.getByRole("status").filter({ hasText: /./ })).toBeVisible();
});

test("every public page is accessible, fits the screen, and has its own title and description", async ({ page }) => {
  const seen = new Set<string>();
  for (const path of ["/", "/how-it-works", "/method", "/pricing", "/help", "/contact", "/privacy", "/terms", "/sign-up", "/sign-in", "/forgot", "/reset", "/no-such-page"]) {
    await page.goto(path); await checkPage(page);
    if (!path.startsWith("/s") && !["/forgot", "/reset", "/no-such-page"].includes(path)) { const t = `${await page.title()} ${await page.locator('meta[name="description"]').getAttribute("content")}`; expect(seen.has(t), path).toBe(false); seen.add(t); }
  }
  // The number on the home page follows the marks.
  await page.goto("/");
  const b = page.locator("header + main, main").first();
  await expect(b.getByText("whiteflies on this piece of card")).toBeVisible();
  // On a phone the links sit behind one button.
  const menu = page.getByRole("button", { name: "Menu", exact: true });
  if (await menu.isVisible()) { await menu.click(); await checkPage(page); }
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Pricing" }).click();
  await page.waitForURL("**/pricing");
});
