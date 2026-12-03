// End-to-end check of the store UI in headless Chrome: checkout -> order page -> proof upload ->
// admin review -> paid -> processing -> shipped -> delivered, plus the access rules.
//   node scripts/e2e.mjs            (needs `npm run dev` on :3110 and a seeded DB; writes ONE test order)
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const BASE = process.env.BASE ?? "http://localhost:3110";
const env = fs.readFileSync(path.resolve(import.meta.dirname, "../.env.local"), "utf8");
const cred = env.match(/->\s*(\S+)\s*\/\s*(\S+)/);
if (!cred) throw new Error("admin login not found in the first line of .env.local");
const [, ADMIN, PASSWORD] = cred;

const CHROME = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"].find((p) => fs.existsSync(p));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "store-e2e-"));
const png = path.join(tmp, "proof.png");
fs.writeFileSync(png, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82, 1, 2, 3, 4, 5, 6, 7, 8]));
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
  await settle(800);
}
const waitFor = async (expr, what, ms = 15000) => {
  for (let t = 0; t < ms; t += 150) {
    if (await evaluate(expr).catch(() => false)) return;
    await settle(150);
  }
  throw new Error(`timed out waiting for: ${what}\npage says: ${(await evaluate("document.body.innerText")).slice(0, 400)}`);
};
const SET = `const set=(n,v)=>{const el=document.querySelector('[name="'+n+'"]');Object.getOwnPropertyDescriptor(el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}))};`;
const clickButton = (label) => evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(label)})).click()`);
const text = () => evaluate("document.body.innerText");

let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? "OK  " : "FAIL"} ${what}`);
  if (!ok) failed++;
};

try {
  // 1. Checkout
  await goto(`${BASE}/`);
  await evaluate(`(()=>{${SET} set('qty_mug','2'); document.querySelector('input[name=paymentMethod][value=btc]').click(); set('name','Ada Buyer'); set('email','ada@example.test'); set('line1','1 Main St'); set('city','Austin'); set('postal','78701');})()`);
  await clickButton("Place order");
  await waitFor(`location.pathname.startsWith('/order/')`, "redirect to the order page");
  const orderUrl = await evaluate("location.href");
  const orderId = new URL(orderUrl).pathname.split("/")[2];
  let t = await text();
  check(/Order S-/.test(t) && /PENDING PAYMENT/.test(t), "checkout creates an order and lands on its page");
  check(/Pay [\d.]+ BTC/.test(t) && (await evaluate("!!document.querySelector('.qr svg')")), "order page shows the BTC amount and a QR code");
  check(/\$30\.00/.test(t), "total is computed on the server ($25.00 + $5.00 shipping)");

  // 2. Access rules
  const noToken = await evaluate(`fetch(${JSON.stringify(`/order/${orderId}/`)}).then(r=>r.status)`);
  check(noToken === 404, "order page without the link token is 404");
  const badToken = await evaluate(`fetch(${JSON.stringify(`/order/${orderId}/?t=1.${"A".repeat(43)}`)}).then(r=>r.status)`);
  check(badToken === 404, "order page with a forged token is 404");

  // 3. Upload proof
  const { root } = await send("DOM.getDocument", {}, S);
  const { nodeId } = await send("DOM.querySelector", { nodeId: root.nodeId, selector: 'input[type="file"]' }, S);
  await send("DOM.setFileInputFiles", { files: [png], nodeId }, S);
  await clickButton("Upload proof");
  await waitFor(`/PAYMENT SUBMITTED/.test(document.body.innerText)`, "status to become PAYMENT SUBMITTED");
  check(true, "proof upload moves the order to PAYMENT SUBMITTED (page refreshed itself)");
  const proofPath = await evaluate(`fetch('/order/${orderId}/proof/x/?t=').then(r=>r.status)`);
  check(proofPath === 404, "proof route refuses without access");

  // 4. Admin gate, then sign in
  await goto(`${BASE}/admin/orders/${orderId}/`);
  check((await evaluate("location.pathname")) === "/admin/login/", "admin pages redirect to sign-in when signed out");
  await evaluate(`(()=>{${SET} set('id',${JSON.stringify(ADMIN)}); set('password','wrong-password');})()`);
  await clickButton("Sign in");
  await waitFor(`/Wrong ID or password/.test(document.body.innerText)`, "wrong-password message");
  check(true, "wrong password is refused");
  await evaluate(`(()=>{${SET} set('id',${JSON.stringify(ADMIN)}); set('password',${JSON.stringify(PASSWORD)});})()`);
  await clickButton("Sign in");
  await waitFor(`location.pathname==='/admin/'`, "admin home");
  check(true, "admin signs in");

  // 5. Review and fulfil
  await goto(`${BASE}/admin/orders/${orderId}/`);
  t = await text();
  check(/Payment proofs/.test(t) && /Expected payment/.test(t) && (await evaluate("!!document.querySelector('img[alt=\"Payment proof\"]')")), "admin sees the frozen payment details and the proof image");
  const imgOk = await evaluate(`fetch(document.querySelector('img[alt="Payment proof"]').src).then(r=>r.status+' '+r.headers.get('content-type')+' '+r.headers.get('x-content-type-options'))`);
  check(imgOk === "200 image/png nosniff", `proof is served to the admin with safe headers (${imgOk})`);
  await clickButton("Accept payment");
  await waitFor(`/PAID/.test(document.querySelector('h1').innerText)`, "PAID");
  check(true, "accept moves the order to PAID");
  await clickButton("Start processing");
  await waitFor(`/PROCESSING/.test(document.querySelector('h1').innerText)`, "PROCESSING");
  await evaluate(`(()=>{${SET} set('carrier','DHL'); set('tracking','TRK123');})()`);
  await clickButton("Mark shipped");
  await waitFor(`/SHIPPED/.test(document.querySelector('h1').innerText)`, "SHIPPED");
  check(true, "processing -> shipped with carrier and tracking");
  await clickButton("Mark delivered");
  await waitFor(`/DELIVERED/.test(document.querySelector('h1').innerText)`, "DELIVERED");
  check(true, "shipped -> delivered");

  // 6. Payment methods screen
  await goto(`${BASE}/admin/payments/`);
  t = await text();
  check(/Payment methods/.test(t) && /Bitcoin/.test(t), "payment methods screen lists the methods");
  await evaluate(`(()=>{${SET} set('price','95000');})()`);
  await clickButton("Update price");
  await waitFor(`/Price updated/.test(document.body.innerText)`, "price update message");
  check(true, "coin price update works");
  await evaluate(`document.querySelector('details').open = true`);
  await evaluate(`(()=>{const f=[...document.querySelectorAll('form')].find(f=>f.querySelector('[name=password]')); const el=f.querySelector('[name=password]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'not-my-password'); el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await clickButton("Save changes");
  await waitFor(`/password isn't right/.test(document.body.innerText)`, "bad password message");
  check(true, "detail edit with the wrong password is refused");
} catch (err) {
  failed++;
  console.log(`FAIL ${err.message}`);
} finally {
  chrome.kill();
  await settle(300);
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(failed ? `${failed} check(s) failed` : "all checks passed");
process.exit(failed ? 1 : 0);
