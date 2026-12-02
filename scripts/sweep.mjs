// Responsive sweep (T-041, QA-10…QA-12): one URL per template, live vs local, at 390 / 768 / 1024 / 1440.
// For each page and width it reports both document heights and any horizontal overflow (document wider
// than the viewport, plus the widest offending elements). A row FAILs when local overflows and live
// doesn't, or when the heights differ by more than TOL percent (default 1).
//   node scripts/sweep.mjs [filter] [width ...]      (needs `npm run dev`; WIDTHS default 390 768 1024 1440)
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const LIVE = "https://donatecrypto.co";
const LOCAL = process.env.LOCAL ?? "http://localhost:3000";
// [label, live path or null (no live page), local path, known height difference (doc 09 id)]
const PAGES = [
  ["home", "/", "/"],
  ["donate", null, "/donate/?cause=adult-literacy-network"],
  ["causes", "/causes/", "/causes/"],
  ["category", "/causes/education/", "/causes/education/"],
  ["cause", "/cause/?id=adult-literacy-network", "/cause/adult-literacy-network/"],
  ["dbc", "/donate-by-country/", "/donate-by-country/"],
  ["post", "/2023/08/21/crypto-doneren-nederland/", "/donate-by-country/crypto-doneren-nederland/"],
  ["impact", "/impact/", "/impact/"],
  ["guides", "/guides/", "/guides/"],
  ["guide", "/guides/how-to-donate-bitcoin/", "/guides/how-to-donate-bitcoin/"],
  ["about", "/about/", "/about/"],
  ["vet", "/how-we-vet-causes/", "/how-we-vet-causes/"],
  ["editorial", "/editorial-policy/", "/editorial-policy/"],
  ["nonprofits", "/for-nonprofits/", "/for-nonprofits/"],
  ["faq", "/faq/", "/faq/"],
  ["contact", "/contact/", "/contact/"],
  ["privacy", "/privacy-policy/", "/privacy-policy/"],
  ["track", null, "/track/"],
  // Live's 404 also prints Astra's stock theme header + footer (BUG-02, not copied, D-20): heights differ by design.
  ["404", "/no-such-page-qa/", "/no-such-page-qa/", "BUG-02"],
];
const args = process.argv.slice(2);
const filter = args.find((a) => !/^\d+$/.test(a));
const widths = args.filter((a) => /^\d+$/.test(a)).map(Number);
const WIDTHS = widths.length ? widths : [390, 768, 1024, 1440];
const TOL = Number(process.env.TOL ?? 1);
const pages = PAGES.filter(([l]) => !filter || filter.split(",").includes(l));

const CHROME = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((p) => fs.existsSync(p));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "dc-sweep-"));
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
const loaded = new Set();
ws.addEventListener("message", (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  } else if (msg.method === "Page.loadEventFired") loaded.add(msg.sessionId);
});
const send = (method, params = {}, sessionId) =>
  new Promise((resolve, reject) => {
    const n = ++id;
    pending.set(n, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
    ws.send(JSON.stringify({ id: n, method, params, sessionId }));
  });

const MEASURE = `(() => {
  const vw = document.documentElement.clientWidth;
  const off = [];
  for (const e of document.body.querySelectorAll('*')) {
    const r = e.getBoundingClientRect();
    if (!r.width || r.right <= vw + 1) continue;
    // Clipped by an ancestor that hides overflow: not visible, not scrollable.
    let p = e.parentElement, clipped = false;
    while (p && p !== document.body) {
      const o = getComputedStyle(p).overflowX;
      if (o !== 'visible' && p.getBoundingClientRect().right <= vw + 1) { clipped = true; break; }
      p = p.parentElement;
    }
    if (clipped || getComputedStyle(e).position === 'fixed') continue;
    off.push([Math.round(r.right - vw), e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\\s+/)[0] : '')]);
  }
  off.sort((a, b) => b[0] - a[0]);
  return { h: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, vw, off: off.slice(0, 3).map(([d, s]) => s + ' +' + d) };
})()`;

async function measure(url, width) {
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  try {
    await send("Page.enable", {}, sessionId);
    await send("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 }, sessionId);
    // Pages measured in parallel are background tabs; emulate focus so rAF / observers run as in a real window.
    await send("Emulation.setFocusEmulationEnabled", { enabled: true }, sessionId);
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] }, sessionId);
    await send("Page.navigate", { url }, sessionId);
    for (let i = 0; i < 300 && !loaded.has(sessionId); i++) await new Promise((r) => setTimeout(r, 100));
    await send("Runtime.evaluate", { expression: "document.fonts.ready", awaitPromise: true }, sessionId);
    await new Promise((r) => setTimeout(r, 1500));
    return (await send("Runtime.evaluate", { expression: MEASURE, returnByValue: true }, sessionId)).result.value;
  } finally {
    await send("Target.closeTarget", { targetId });
  }
}

const jobs = [];
for (const [label, live, local, known] of pages)
  for (const w of WIDTHS) jobs.push({ label, w, known, live: live && LIVE + live, local: LOCAL + local });
// Four pages at a time.
const queue = [...jobs];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let j; (j = queue.shift()); ) {
      [j.l, j.r] = await Promise.all([j.local ? measure(j.local, j.w) : null, j.live ? measure(j.live, j.w) : null]);
    }
  }),
);

let failed = 0;
for (const j of jobs) {
  const { l, r } = j;
  const lo = l.sw > l.vw, ro = r ? r.sw > r.vw : false;
  const dh = r ? ((l.h - r.h) / r.h) * 100 : 0;
  const bad = (lo && !ro) || (!j.known && Math.abs(dh) > TOL);
  if (bad) failed++;
  console.log(
    `${bad ? "FAIL" : j.known && Math.abs(dh) > TOL ? "KNWN" : "OK  "} ${j.label.padEnd(11)} ${String(j.w).padStart(4)}  local ${String(l.h).padStart(6)}${r ? `  live ${String(r.h).padStart(6)}  Δ ${dh.toFixed(1).padStart(5)}%` : "  (no live page)"}` +
      `  overflow ${lo ? `local ${l.sw - l.vw}px [${l.off.join(", ")}]` : "local 0"}${r ? (ro ? ` · live ${r.sw - r.vw}px [${r.off.join(", ")}]` : " · live 0") : ""}${j.known ? `  (${j.known})` : ""}`,
  );
}
ws.close();
chrome.kill();
setTimeout(() => {
  try {
    fs.rmSync(profile, { recursive: true, force: true });
  } catch {}
}, 1500);
process.exitCode = failed ? 1 : 0;
