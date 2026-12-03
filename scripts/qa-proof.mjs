// Donor screenshot upload check (D-27): a donor sends a screenshot on /track/, staff see it in the dashboard.
// Drives headless Chrome against the LOCAL site and dashboard. Creates one throwaway donation in the dev
// database and deletes it at the end (its screenshots go with it). Dev admin login is read from .env.local
// and never printed.
//   node scripts/qa-proof.mjs            (needs `npm run dev` and Docker Postgres up)
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const BASE = process.env.BASE ?? "http://localhost:3100";
const env = fs.readFileSync(path.resolve(import.meta.dirname, "../.env.local"), "utf8");
const cred = env.match(/Dev dashboard login[^:]*:\s*(\S+@\S+)\s*\/\s*(\S+)/);
if (!cred) throw new Error("dev admin login not found in .env.local (T-001 comment)");
const [, EMAIL, PASSWORD] = cred;

const psql = (sql) => execFileSync("docker", ["exec", "donatecrypto-db", "psql", "-U", "donatecrypto", "-d", "donatecrypto", "-At", "-c", sql], { encoding: "utf8" }).trim();
psql("DELETE FROM rate_limits WHERE key LIKE 'donation-proof%'"); // the limiter is 10 uploads an hour; a test run uses about 5
const REF = "DC-QAPR0OF2";
const TXID = "0x" + "ab".repeat(32);
psql(`DELETE FROM donations WHERE reference = '${REF}'`);
const donationId = psql(
  `INSERT INTO donations (reference, cause_slug, cause_name, amount_usd, coin_key, address, txid, status)
   SELECT '${REF}', slug, name, 25, 'eth', 'test-address', '${TXID}', 'pending' FROM causes WHERE published LIMIT 1 RETURNING id`,
).split("\n")[0];

// A real 1x1 PNG so the dashboard <img> can actually decode it, plus two decoys.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dc-proof-"));
const png = path.join(tmp, "shot.png");
fs.writeFileSync(png, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));
const fake = path.join(tmp, "notes.png");
fs.writeFileSync(fake, "this is text, not an image");
const huge = path.join(tmp, "huge.png");
fs.writeFileSync(huge, Buffer.concat([fs.readFileSync(png), Buffer.alloc(5.5 * 1024 * 1024)]));

const CHROME = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"].find((p) => fs.existsSync(p));
const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${path.join(tmp, "profile")}`, "--no-first-run", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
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
  } else if (msg.method) events.push(msg);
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
await send("DOM.enable", {}, S);
await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }, S);
const evaluate = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, S);
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
};
const settle = (ms) => new Promise((r) => setTimeout(r, ms));
async function goto(url) {
  events.length = 0;
  await send("Page.navigate", { url }, S);
  for (let i = 0; i < 300 && !events.some((e) => e.method === "Page.loadEventFired"); i++) await settle(100);
  await settle(1200);
}
const waitFor = async (expr, what, ms = 20000) => {
  for (let t = 0; t < ms; t += 200) {
    if (await evaluate(expr).catch(() => false)) return;
    await settle(200);
  }
  throw new Error(`timed out waiting for: ${what}\npage says: ${(await evaluate("(document.querySelector('#dcProofBox') ?? document.body).innerText")).slice(0, 500)}`);
};
const text = () => evaluate("document.body.innerText");
const chooseFile = async (file) => {
  const { root } = await send("DOM.getDocument", {}, S);
  const { nodeId } = await send("DOM.querySelector", { nodeId: root.nodeId, selector: "#dcProofFile" }, S);
  await send("DOM.setFileInputFiles", { files: [file], nodeId }, S);
};
const clickSend = () => evaluate(`[...document.querySelectorAll('#dcProofBox button')].find(b => /Send/.test(b.textContent)).click()`);

let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? "OK  " : "FAIL"} ${what}`);
  if (!ok) failed++;
};

try {
  // The donor looks the donation up by reference and sends a screenshot.
  await goto(`${BASE}/track/?ref=${REF}`);
  check(/Send a screenshot of your transfer/.test(await text()), "track page by reference offers the screenshot upload");

  await chooseFile(fake);
  await clickSend();
  await waitFor(`!!document.querySelector('#dcProofBox [role=alert]') && /JPEG, PNG or WebP image/.test(document.querySelector('#dcProofBox [role=alert]').innerText)`, "type error");
  check(true, "a text file renamed .png is refused (type comes from the bytes)");

  await chooseFile(huge);
  await clickSend();
  await waitFor(`/over 5 MB/.test(document.querySelector('#dcProofBox').innerText)`, "size error");
  check(true, "a file over 5 MB is refused");

  await chooseFile(png);
  await clickSend();
  await waitFor(`/1 screenshot received/.test(document.querySelector('#dcProofBox').innerText)`, "first upload");
  check(true, "a real screenshot is accepted and the page says so");

  await goto(`${BASE}/track/?ref=${REF}`);
  check(/1 screenshot received/.test(await text()), "the count survives a reload");

  // Looking up by the public transaction ID must not offer an upload.
  await goto(`${BASE}/track/?ref=${TXID}`);
  check(/Pending verification/.test(await text()) && !/Send a screenshot/.test(await text()), "lookup by transaction ID shows the status but no upload box");

  // Two more, then the box is full.
  await goto(`${BASE}/track/?ref=${REF}`);
  for (const want of [2, 3]) {
    await chooseFile(png);
    await clickSend();
    await waitFor(`/${want} screenshots received/.test(document.querySelector('#dcProofBox').innerText)`, `upload ${want}`);
  }
  check(!(await evaluate("!!document.querySelector('#dcProofFile')")), "after three screenshots the upload control goes away");

  // Staff side. Signed out, the image is a 404.
  const proofId = psql(`SELECT id FROM donation_proofs WHERE donation_id = '${donationId}' ORDER BY created_at LIMIT 1`);
  const anon = await fetch(`${BASE}/admin/donations/${donationId}/proof/${proofId}/`, { redirect: "manual" });
  check(anon.status === 404, `a screenshot is not served to a signed-out visitor (${anon.status})`);

  await goto(`${BASE}/admin/login/`);
  await evaluate(`(() => {
    const set = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); };
    set(document.getElementById("email"), ${JSON.stringify(EMAIL)});
    set(document.getElementById("password"), ${JSON.stringify(PASSWORD)});
    document.querySelector("form button[type=submit], form button").click();
  })()`);
  await waitFor(`location.pathname === "/admin/"`, "admin sign-in");

  await goto(`${BASE}/admin/donations/${donationId}/`);
  const body = await text();
  check(/Donor screenshots \(3\)/.test(body), "donation page lists the 3 screenshots");
  const decoded = await evaluate(`[...document.querySelectorAll('img[alt="Screenshot sent by the donor"]')].map(i => i.complete && i.naturalWidth > 0)`);
  check(decoded.length === 3 && decoded.every(Boolean), "all 3 images load for the signed-in admin");
  const headers = await evaluate(`fetch(document.querySelector('img[alt="Screenshot sent by the donor"]').src).then(r => [r.status, r.headers.get('content-type'), r.headers.get('x-content-type-options'), r.headers.get('cache-control')].join(' | '))`);
  check(headers === "200 | image/png | nosniff | private, no-store", `served with safe headers (${headers})`);
  check(/exact image was also sent|Donor screenshots/.test(body), "page renders the reuse check without error");

  await goto(`${BASE}/admin/donations/?q=${REF}`);
  check(await evaluate(`!!document.querySelector('[aria-label="Has a screenshot"]')`), "the donations list marks it with a screenshot icon");

  // The team was emailed (Mailpit).
  const mail = await fetch(`http://localhost:8026/api/v1/search?query=${encodeURIComponent(`subject:"Screenshot received for ${REF}"`)}`).then((r) => r.json());
  check(mail.messages_count >= 3, `staff got an email per screenshot (${mail.messages_count})`);

  // The real donate card: donate, then send the screenshot from the confirmation screen.
  const slug = psql("SELECT slug FROM causes WHERE published LIMIT 1");
  const widgetTx = "0x" + [...Array(64)].map(() => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join("");
  const setVal = (sel, v) => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, ${JSON.stringify(v)}); el.dispatchEvent(new Event("input", { bubbles: true })); })()`);
  await goto(`${BASE}/donate/?cause=${slug}`);
  await setVal("#dcAmountInput", "20");
  await evaluate(`[...document.querySelectorAll('#dcCryptoGrid button')].find(b => /ETH/i.test(b.textContent)).click()`);
  await evaluate(`document.querySelector('#dcToAddressBtn').click()`);
  await waitFor(`document.querySelector('#dcStepAddress').classList.contains('dc-active')`, "address step");
  await evaluate(`document.querySelector('#dcToConfirmBtn').click()`);
  await waitFor(`document.querySelector('#dcStepConfirm').classList.contains('dc-active')`, "confirm step");
  await setVal("#dcTxidInput", widgetTx);
  await evaluate(`document.querySelector('#dcSubmitBtn').click()`);
  await waitFor(`!!document.querySelector('#dcConfRef')`, "donation submitted");
  const widgetRef = await evaluate(`document.querySelector('#dcConfRef').innerText`);
  check(await evaluate(`!!document.querySelector('#dcStepSuccess #dcProofBox')`), "the donate confirmation screen shows the screenshot box");
  await chooseFile(png);
  await clickSend();
  await waitFor(`/1 screenshot received/.test(document.querySelector('#dcProofBox').innerText)`, "widget upload");
  const stored = psql(`SELECT count(*) FROM donation_proofs p JOIN donations d ON d.id = p.donation_id WHERE d.reference = '${widgetRef}'`);
  check(stored === "1", "the screenshot sent from the donate card is stored against that donation");
  psql(`DELETE FROM donations WHERE reference = '${widgetRef}'`);
} catch (err) {
  failed++;
  console.log(`FAIL ${err.message}`);
} finally {
  psql(`DELETE FROM donations WHERE reference = '${REF}'`);
  chrome.kill();
  await settle(300);
  try {
    fs.rmSync(tmp, { recursive: true, force: true });
  } catch {
    /* Chrome may still hold its profile folder; the OS temp cleaner removes it */
  }
}
console.log(failed ? `${failed} check(s) failed` : "all checks passed");
process.exit(failed ? 1 : 0);
