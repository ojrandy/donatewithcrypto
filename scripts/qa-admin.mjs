// Admin dashboard smoke test (T-040, QA-06…QA-09 support): logs in to the LOCAL dashboard in a private
// headless Chrome with the dev admin from .env.local (never printed), opens every dashboard page,
// and reports each page's <h1>, JS exceptions and console errors. Screenshots go to $SHOT if set.
//   node scripts/qa-admin.mjs            (needs `npm run dev` on :3000)
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const BASE = process.env.BASE ?? "http://localhost:3000";
const env = fs.readFileSync(path.resolve(import.meta.dirname, "../.env.local"), "utf8");
const cred = env.match(/Dev dashboard login[^:]*:\s*(\S+@\S+)\s*\/\s*(\S+)/);
if (!cred) throw new Error("dev admin login not found in .env.local (T-001 comment)");
const [, EMAIL, PASSWORD] = cred;

const CHROME = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((p) => fs.existsSync(p));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "dc-qa-"));
const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const wsUrl = await new Promise((resolve, reject) => {
  let buf = "";
  chrome.stderr.on("data", (d) => {
    buf += d;
    const m = buf.match(/DevTools listening on (ws:\S+)/);
    if (m) resolve(m[1]);
  });
  setTimeout(() => reject(new Error("Chrome did not start")), 20000);
});
const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let id = 0;
const pending = new Map();
const events = [];
ws.addEventListener("message", (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  } else if (msg.method) {
    events.push(msg);
    if (msg.method === "Page.javascriptDialogOpening") ws.send(JSON.stringify({ id: ++id, method: "Page.handleJavaScriptDialog", params: { accept: true }, sessionId: msg.sessionId }));
  }
});
const send = (method, params = {}, sessionId) =>
  new Promise((resolve, reject) => {
    const n = ++id;
    pending.set(n, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
    ws.send(JSON.stringify({ id: n, method, params, sessionId }));
  });

const { targetId } = await send("Target.createTarget", { url: "about:blank" });
const { sessionId: S } = await send("Target.attachToTarget", { targetId, flatten: true });
await send("Page.enable", {}, S);
await send("Runtime.enable", {}, S);
await send("Log.enable", {}, S);
await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }, S);
const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, S)).result.value;
const settle = (ms) => new Promise((r) => setTimeout(r, ms));
async function goto(url) {
  events.length = 0;
  await send("Page.navigate", { url }, S);
  for (let i = 0; i < 300 && !events.some((e) => e.method === "Page.loadEventFired"); i++) await settle(100);
  await settle(1200);
}
const problems = () =>
  events
    .filter((e) => e.method === "Runtime.exceptionThrown" || (e.method === "Log.entryAdded" && e.params.entry.level === "error"))
    .map((e) => (e.method === "Runtime.exceptionThrown" ? e.params.exceptionDetails.exception?.description ?? e.params.exceptionDetails.text : e.params.entry.text))
    .map((t) => String(t).split("\n")[0].slice(0, 160));

let failed = 0;
try {
  await goto(`${BASE}/admin/login/`);
  await evaluate(`(() => {
    const set = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); };
    set(document.getElementById("email"), ${JSON.stringify(EMAIL)});
    set(document.getElementById("password"), ${JSON.stringify(PASSWORD)});
    document.querySelector("form button[type=submit], form button").click();
  })()`);
  for (let i = 0; i < 100 && (await evaluate("location.pathname")) === "/admin/login/"; i++) await settle(100);
  const where = await evaluate("location.pathname");
  console.log(`login → ${where}`);
  if (where.startsWith("/admin/login")) throw new Error("login failed");

  // Detail pages: the first donation and the first cause in their lists.
  await goto(`${BASE}/admin/donations/`);
  const pick = (base) => `[...document.querySelectorAll('a[href^="${base}"]')].map(a => a.getAttribute("href")).find(h => { let rest = h.slice(${JSON.stringify(base)}.length); if (rest.endsWith("/")) rest = rest.slice(0, -1); return rest && rest !== "new" && !rest.includes("/") && !rest.includes("?"); })`;
  const donation = await evaluate(pick("/admin/donations/"));
  await goto(`${BASE}/admin/causes/`);
  const cause = await evaluate(pick("/admin/causes/"));
  const pages = ["/admin/", "/admin/donations/", donation, "/admin/causes/", cause, "/admin/wallets/", "/admin/messages/", "/admin/applications/", "/admin/subscribers/", "/admin/settings/"].filter(Boolean);
  for (const p of pages) {
    await goto(BASE + p);
    const info = await evaluate(`({ path: location.pathname, h1: (document.querySelector("h1")?.textContent ?? "").trim().slice(0, 60), font: getComputedStyle(document.body).fontFamily.split(",")[0], bg: getComputedStyle(document.body).backgroundColor })`);
    const errs = problems();
    if (errs.length || info.path.startsWith("/admin/login")) failed++;
    console.log(`${errs.length ? "FAIL" : "OK  "} ${p.padEnd(34)} h1 "${info.h1}" · ${info.font} · ${info.bg}${errs.length ? "\n      " + errs.join("\n      ") : ""}`);
    if (process.env.SHOT) {
      const { data } = await send("Page.captureScreenshot", { format: "png" }, S);
      fs.mkdirSync(process.env.SHOT, { recursive: true });
      fs.writeFileSync(path.join(process.env.SHOT, `admin${p.replace(/\W+/g, "-")}.png`), Buffer.from(data, "base64"));
    }
  }
  // FLOWS=1 (writes to the dev DB, restores everything it changes): QA-06 (confirm), QA-07 (reopen), QA-08 (cause rename + wallet change, both restored).
  if (process.env.FLOWS) {
    const check = (ok, label) => {
      if (!ok) failed++;
      console.log(`${ok ? "OK  " : "FAIL"} ${label}`);
    };
    const mailCount = async (needle) => {
      const r = await fetch("http://localhost:8026/api/v1/messages?limit=200").then((r) => r.json());
      return r.messages.filter((m) => m.Subject.includes(needle)).length;
    };
    const fill = (sel, v) =>
      evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, "value").set.call(el, ${JSON.stringify(v)}); el.dispatchEvent(new Event("input", { bubbles: true })); return true; })()`);
    // formSel is a CSS selector, or { button: "text" } to click the submit button with that label.
    const submit = async (formSel, waitText) => {
      await evaluate(
        typeof formSel === "string"
          ? `document.querySelector(${JSON.stringify(formSel)}).querySelector("button[type=submit], button:not([type])").click()`
          : `[...document.querySelectorAll("form button")].find(b => b.textContent.includes(${JSON.stringify(formSel.button)})).click()`,
      );
      for (let i = 0; i < 100; i++) {
        await settle(150);
        if (await evaluate(`document.body.innerText.includes(${JSON.stringify(waitText)})`)) return true;
      }
      return false;
    };
    const publicText = (url) => fetch(BASE + url, { cache: "no-store" }).then((r) => r.text());
    const yearRaised = async (slug) => (await publicText(`/cause/${slug}/`)).match(/Raised in <!-- -->\d{4}<!-- -->: <b>([^<]+)<\/b>/)?.[1];

    // REOPEN=<donation id>: put a donation a previous run left confirmed back to pending (via the UI, so totals and caches follow).
    if (process.env.REOPEN) {
      await goto(`${BASE}/admin/donations/${process.env.REOPEN}/`);
      check(await submit({ button: "Move back to pending" }, "Confirm donation"), `reopened ${process.env.REOPEN}`);
    }

    // QA-06/07 on the first pending donation.
    await goto(`${BASE}/admin/donations/?status=pending`);
    const pend = await evaluate(pick("/admin/donations/"));
    if (!pend) check(false, "QA-06 no pending donation to confirm");
    else {
      await goto(BASE + pend);
      const ref = await evaluate(`document.querySelector("h1").textContent.trim()`);
      const slug = await evaluate(`[...document.querySelectorAll('a[href^="/cause/"]')].map(a => a.getAttribute("href").split("/")[2])[0] ?? ""`);
      const before = await yearRaised(slug);
      const receiptsBefore = await mailCount(ref);
      await fill('input[name="cryptoAmount"]', "0.00042");
      const okConfirm = await submit('form:has(input[name="cryptoAmount"])', "Receipt sent");
      const after = await yearRaised(slug);
      check(okConfirm && before && after && after !== before, `QA-06 confirm ${ref} · ${slug} year raised ${before} → ${after}`);
      await settle(1500);
      check((await mailCount(ref)) > receiptsBefore, `QA-06 receipt email for ${ref} in Mailpit`);
      await goto(BASE + pend);
      const okReopen = await submit({ button: "Move back to pending" }, "Confirm donation");
      const reverted = await yearRaised(slug);
      check(okReopen && reverted === before, `QA-07 reopen ${ref} · year raised back to ${reverted}`);
    }

    // QA-08a: rename a cause, see it on the public page, rename it back.
    if (cause) {
      await goto(BASE + cause);
      const slug = cause.split("/")[3];
      const orig = await evaluate(`document.querySelector('input[name="name"]').value`);
      await fill('input[name="name"]', orig + " QA");
      await submit('form:has(input[name="name"])', "");
      await settle(2500);
      const shown = (await publicText(`/cause/${slug}/`)).includes(`${orig} QA`);
      await goto(BASE + cause);
      await fill('input[name="name"]', orig);
      await submit('form:has(input[name="name"])', "");
      await settle(2500);
      const back = !(await publicText(`/cause/${slug}/`)).includes(`${orig} QA`);
      check(shown && back, `QA-08 cause rename visible on /cause/${slug}/ (${shown}) and restored (${back})`);
    }

    // QA-08b: change the first wallet to a test value and restore it exactly.
    await goto(`${BASE}/admin/wallets/`);
    const w = await evaluate(`(() => { const f = document.querySelector('form:has(input[name="address"])'); return { key: f.querySelector('input[name="key"]').value, address: f.querySelector('input[name="address"]').value }; })()`);
    const wform = `form:has(input[name="key"][value="${w.key}"])`;
    const alertsBefore = await mailCount("[Security]");
    await fill(`${wform} input[name="address"]`, "QATEST" + w.address.slice(6));
    await fill(`${wform} input[name="password"]`, PASSWORD);
    const changed = await submit(wform, "security notice was sent");
    await goto(`${BASE}/admin/wallets/`);
    await fill(`${wform} input[name="address"]`, w.address);
    await fill(`${wform} input[name="password"]`, PASSWORD);
    const restored = await submit(wform, "security notice was sent");
    await goto(`${BASE}/admin/wallets/`);
    const now = await evaluate(`document.querySelector('${wform} input[name="address"]').value`);
    await settle(1500);
    const alerts = (await mailCount("[Security]")) - alertsBefore;
    check(changed && restored && now === w.address, `QA-08 wallet ${w.key} changed and restored to its original value (${now === w.address})`);
    check(alerts >= 2, `QA-08 security emails in Mailpit (+${alerts})`);
  }
  for (const kind of ["donations", "messages", "applications", "subscribers"]) {
    const r = await evaluate(`fetch("/admin/export/${kind}/", { credentials: "same-origin" }).then(async r => ({ s: r.status, t: r.headers.get("content-type"), h: (await r.text()).split("\\n")[0].slice(0, 80) }))`);
    const ok = r.s === 200 && /csv/.test(r.t ?? "");
    if (!ok) failed++;
    console.log(`${ok ? "OK  " : "FAIL"} export ${kind.padEnd(13)} ${r.s} ${r.t} · ${r.h}`);
  }
} finally {
  ws.close();
  chrome.kill();
  setTimeout(() => {
    try {
      fs.rmSync(profile, { recursive: true, force: true });
    } catch {}
  }, 1500);
}
process.exitCode = failed ? 1 : 0;
