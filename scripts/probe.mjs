// Headless geometry probe (T-031): renders a live and a local URL in a private headless Chrome at
// exact viewport widths and diffs every element under a selector (tag.class, top, left, size, font,
// colours). Independent of the user's Chrome window, so 1440 and 390 work as the spec says (doc 03).
//   node scripts/probe.mjs <live-url> <local-url> <selector> [width ...]
//   e.g. node scripts/probe.mjs "https://donatecrypto.co/cause/?id=x" http://localhost:3000/cause/x/ .dccp-root 1440 390
// Prints the doc heights and the first differing elements; exits 1 if anything differs.
// SHOT=<dir> saves a viewport screenshot of each page per width. EVAL='<js expression>' prints that expression's value on both pages instead; ROWS=a-b prints rows a..b.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const [liveUrl, localUrl, sel = "body", ...w] = process.argv.slice(2);
const widths = w.length ? w.map(Number) : [1440, 390];
const CHROME = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((p) => fs.existsSync(p));
if (!CHROME || !liveUrl || !localUrl) throw new Error("usage: node scripts/probe.mjs <live-url> <local-url> <selector> [width ...] (needs Chrome)");

const profile = fs.mkdtempSync(path.join(os.tmpdir(), "dc-probe-"));
const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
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

const SIG = `(() => {
  const root = document.querySelector(${JSON.stringify(sel)});
  if (!root) return { doc: document.documentElement.scrollHeight, sig: [] };
  const sig = [root, ...root.querySelectorAll('*')].filter((e) => !e.closest('svg') && e.getClientRects().length
      && !['dcg-part', 'dcg-after'].includes(e.className)).map((e) => {
    const r = e.getBoundingClientRect(), c = getComputedStyle(e);
    return [e.tagName + '.' + (typeof e.className === 'string' ? e.className.split(' ')[0] : ''), Math.round(r.top + scrollY), Math.round(r.left),
      Math.round(r.width) + 'x' + Math.round(r.height), c.fontFamily.split(',')[0].replace(/["']/g, '').replace(/^__|_[0-9a-f]+$|Fallback.*/g, ''),
      c.fontSize, c.fontWeight, c.color, c.backgroundColor, (e.childElementCount ? '' : e.textContent.trim().slice(0, 24))].join(' ');
  });
  return { doc: document.documentElement.scrollHeight, sig };
})()`;

async function measure(url, width) {
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  await send("Page.enable", {}, sessionId);
  await send("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 }, sessionId);
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] }, sessionId);
  const loaded = new Promise((r) => {
    const t = setInterval(() => {
      if (events.some((e) => e.sessionId === sessionId && e.method === "Page.loadEventFired")) {
        clearInterval(t);
        r();
      }
    }, 100);
  });
  await send("Page.navigate", { url }, sessionId);
  await Promise.race([loaded, new Promise((r) => setTimeout(r, 30000))]);
  await send("Runtime.evaluate", { expression: "document.fonts.ready", awaitPromise: true }, sessionId);
  await new Promise((r) => setTimeout(r, 1500));
  const { result } = await send("Runtime.evaluate", { expression: process.env.EVAL ? `({doc:0,sig:[String(${process.env.EVAL})]})` : SIG, returnByValue: true }, sessionId);
  if (process.env.SHOT) {
    const { data } = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false }, sessionId);
    fs.mkdirSync(process.env.SHOT, { recursive: true });
    fs.writeFileSync(path.join(process.env.SHOT, `${new URL(url).hostname.replace(/W/g, "_")}-${width}.png`), Buffer.from(data, "base64"));
  }
  await send("Target.closeTarget", { targetId });
  return result.value;
}

let bad = 0;
try {
  for (const width of widths) {
    const [L, O] = [await measure(liveUrl, width), await measure(localUrl, width)];
    const diffs = [];
    for (let i = 0; i < Math.max(L.sig.length, O.sig.length); i++) if (L.sig[i] !== O.sig[i]) diffs.push(i);
    console.log(`@${width}: doc live ${L.doc} / ours ${O.doc} · elements ${L.sig.length} / ${O.sig.length} · ${diffs.length} differ`);
    const show = process.env.ROWS ? process.env.ROWS.split("-").map(Number) : null;
    if (show) for (let i = show[0]; i <= show[1]; i++) console.log(`  #${i}
    live: ${L.sig[i]}
    ours: ${O.sig[i]}`);
    else for (const i of diffs.filter((i) => !process.env.SKIP || !process.env.SKIP.split(",").includes(String(i))).slice(0, Number(process.env.N ?? 6))) console.log(`  #${i}\n    live: ${L.sig[i]}\n    ours: ${O.sig[i]}`);
    if (diffs.length || L.doc !== O.doc) bad++;
  }
} finally {
  ws.close();
  chrome.kill();
  // Chrome may still hold the profile for a moment on Windows; a leftover temp dir is harmless.
  setTimeout(() => {
    try {
      fs.rmSync(profile, { recursive: true, force: true });
    } catch {}
  }, 1500);
}
process.exitCode = bad ? 1 : 0;
