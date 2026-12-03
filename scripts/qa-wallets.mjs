// Wallet toggle rule (D-28): a coin can only be turned on with a valid wallet address; donors see only coins that are on.
// Drives headless Chrome against the LOCAL dashboard. Snapshots the coins table first and restores every coin's
// flag and address byte-for-byte at the end (GL-01: wallet addresses are never changed by tests).
//   node scripts/qa-wallets.mjs            (needs `npm run dev` and Docker Postgres up)
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const BASE = process.env.BASE ?? "http://localhost:3100";
const env = fs.readFileSync(path.resolve(import.meta.dirname, "../.env.local"), "utf8");
const cred = env.match(/Dev dashboard login[^:]*:\s*(\S+@\S+)\s*\/\s*(\S+)/);
if (!cred) throw new Error("dev admin login not found in .env.local (T-001 comment)");
const [, EMAIL, PASSWORD] = cred;
const psql = (sql) => execFileSync("docker", ["exec", "donatecrypto-db", "psql", "-U", "donatecrypto", "-d", "donatecrypto", "-At", "-F", "|", "-c", sql], { encoding: "utf8" }).trim();
const snapshot = psql("SELECT key, enabled, address FROM coins ORDER BY key");
const restore = () => {
  for (const line of snapshot.split("\n")) {
    const [key, enabled, address] = line.split("|");
    psql(`UPDATE coins SET enabled = ${enabled === "t"}, address = '${address.replace(/'/g, "''")}' WHERE key = '${key}'`);
  }
};
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dc-wallet-"));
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
let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? "OK  " : "FAIL"} ${what}`);
  if (!ok) failed++;
};
const COIN = "doge";
const ORIGINAL = snapshot.split("\n").map((l) => l.split("|")).find((r) => r[0] === COIN)[2];
const formOf = (key) => `[...document.querySelectorAll('form')].find(f => f.querySelector('input[name=key]')?.value === ${JSON.stringify(key)})`;
const save = async (key, { on, address, password = PASSWORD }) => {
  await goto(`${BASE}/admin/wallets/`);
  await evaluate(`(() => {
    const f = ${formOf(key)};
    const set = (n, v) => { const el = f.querySelector('[name="' + n + '"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); };
    set("address", ${JSON.stringify(address)});
    set("password", ${JSON.stringify(password)});
    const box = f.querySelector('input[name=enabled]');
    if (box.checked !== ${on}) box.click();
    f.querySelector('button[type=submit], button:not([type])').click();
  })()`);
  await waitFor(`!!(${formOf(key)}).querySelector('[role=status], [role=alert]')`, "form message");
  return evaluate(`(${formOf(key)}).querySelector('[role=status], [role=alert]').innerText`);
};
const donorCoins = async () => {
  await goto(`${BASE}/donate/?cause=${psql("SELECT slug FROM causes WHERE published LIMIT 1")}`);
  return evaluate(`[...document.querySelectorAll('#dcCryptoGrid button')].map(b => b.textContent.trim())`);
};
const row = () => psql(`SELECT enabled, address FROM coins WHERE key = '${COIN}'`);

try {
  await goto(`${BASE}/admin/login/`);
  await evaluate(`(() => {
    const set = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); };
    set(document.getElementById("email"), ${JSON.stringify(EMAIL)});
    set(document.getElementById("password"), ${JSON.stringify(PASSWORD)});
    document.querySelector("form button[type=submit], form button").click();
  })()`);
  await waitFor(`location.pathname === "/admin/"`, "admin sign-in");

  check((await donorCoins()).some((t) => /Dogecoin|DOGE/i.test(t)), "donors see Dogecoin while it is on");

  let msg = await save(COIN, { on: false, address: ORIGINAL });
  check(/is now off/.test(msg) && row().startsWith("f|"), `turning a coin off works (${msg.slice(0, 40)}…)`);
  check(!(await donorCoins()).some((t) => /Dogecoin|DOGE/i.test(t)), "donors no longer see it once it is off");

  msg = await save(COIN, { on: false, address: "" });
  check(row() === "f|", "an off coin may have its address cleared");

  msg = await save(COIN, { on: true, address: "" });
  check(/Enter the Dogecoin wallet address to turn it on/.test(msg) && row() === "f|", `turning on with no address is refused (${msg})`);

  msg = await save(COIN, { on: true, address: "0xd1B4aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" });
  check(/doesn’t look like a Dogecoin address/.test(msg) && row() === "f|", "turning on with another network's address is refused");

  msg = await save(COIN, { on: true, address: ORIGINAL, password: "wrong-password-123" });
  check(/Password is incorrect/.test(msg) && row() === "f|", "a wrong password changes nothing");

  msg = await save(COIN, { on: true, address: ORIGINAL });
  check(/is now on/.test(msg) && row() === `t|${ORIGINAL}`, "turning on with a valid address works");
  check((await donorCoins()).some((t) => /Dogecoin|DOGE/i.test(t)), "donors see it again");

  // The last coin on can't be switched off.
  psql(`UPDATE coins SET enabled = false WHERE key <> '${COIN}'`);
  msg = await save(COIN, { on: false, address: ORIGINAL });
  check(/At least one coin must stay on/.test(msg) && row().startsWith("t|"), "the last enabled coin can't be turned off");

  const mail = await fetch(`http://localhost:8026/api/v1/search?query=${encodeURIComponent("subject:Dogecoin subject:wallet")}`).then((r) => r.json());
  check(mail.messages_count >= 3, `each change sent a security email (${mail.messages_count} found)`);
} catch (err) {
  failed++;
  console.log(`FAIL ${err.message}`);
} finally {
  restore();
  const after = psql("SELECT key, enabled, address FROM coins ORDER BY key");
  check(after === snapshot, "every coin's flag and address are back exactly as they were");
  chrome.kill();
  await settle(300);
  try {
    fs.rmSync(tmp, { recursive: true, force: true });
  } catch {
    /* Chrome may still hold its profile folder */
  }
}
console.log(failed ? `${failed} check(s) failed` : "all checks passed");
process.exit(failed ? 1 : 0);
