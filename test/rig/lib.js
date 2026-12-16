const { chromium } = require("playwright");
const path = require("path");
const WWWDIR = path.join(__dirname, "../../app/www");
const http = require("http"), fs = require("fs");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css" };
const serve = () => new Promise((res) => { const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split("?")[0]); if (p === "/") p = "/index.html";
  if (p === "/build.json") { r.writeHead(200, { "content-type": "application/json" }); return r.end(JSON.stringify({ number: Number(process.env.BUILD || 12), commit: "abcdef123456", date: "2026-12-15" })); }
  fs.readFile(path.join(WWWDIR, p), (e, d) => { if (e) { r.writeHead(404); return r.end("no"); } r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "text/plain", "cache-control": "no-store" }); r.end(d); }); });
  srv.listen(0, "127.0.0.1", () => res(srv)); });
exports.start = async ({ width = 360, height = 780, fresh = true } = {}) => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, timezoneId: process.env.TZID || "America/Chicago" });
  await ctx.addInitScript({ path: path.join(__dirname, "init.js") });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/build\.json|Failed to load resource/.test(m.text())) errors.push("console: " + m.text()); });
  const srv = await serve();
  await page.goto(`http://127.0.0.1:${srv.address().port}/`); await page.waitForTimeout(400);
  const h = { browser: { close: async () => { await browser.close(); srv.close(); } }, ctx, page, errors };
  // helpers that reach into the card's shadow root
  h.R = (sel) => page.locator("fish-room-card").locator(sel);
  h.shot = (name) => page.screenshot({ path: path.join(process.cwd(), "shots", name + ".png"), fullPage: false });
  h.toast = async () => page.evaluate(() => { const t = document.getElementById("toast"); return t.classList.contains("hidden") ? "" : document.getElementById("toasttext").textContent; });
  h.wait = (ms) => page.waitForTimeout(ms);
  h.dump = () => page.evaluate(() => { const c = document.querySelector("fish-room-card"); if (!c) return "no card"; const R = c.shadowRoot; const ov = R.getElementById("ov") || R;
    return [...ov.querySelectorAll("button,input,select,textarea,[data-open]")].filter((e) => e.offsetParent !== null).map((e) => `${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""}${[...e.attributes].filter((a) => a.name.startsWith("data-")).map((a) => `[${a.name}=${a.value}]`).join("")} "${(e.textContent || e.placeholder || "").trim().slice(0, 40)}"${e.type && e.tagName === "INPUT" ? " type=" + e.type : ""}`).join("\n"); });
  // layout checks: anything sticking out of the screen, clipped text, small tap targets
  h.layout = (label) => page.evaluate((label) => { const out = []; const W = window.innerWidth;
    const roots = [document]; const c = document.querySelector("fish-room-card"); if (c && c.shadowRoot) roots.push(c.shadowRoot);
    for (const root of roots) for (const e of root.querySelectorAll("*")) {
      if (!(e instanceof HTMLElement) || e.offsetParent === null) continue;
      const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const cs = getComputedStyle(e);
      const name = `${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""}.${String(e.className).slice(0, 30)} "${(e.textContent || "").trim().slice(0, 30)}"`;
      if (r.right > W + 1 || r.left < -1) { let p = e, scroller = false; while ((p = p.parentElement || (p.getRootNode() && p.getRootNode().host))) { const o = getComputedStyle(p).overflowX; if (o === "auto" || o === "scroll" || o === "hidden") { scroller = true; break; } } if (!scroller) out.push(`${label}: off-screen ${name} ${Math.round(r.left)}..${Math.round(r.right)}`); }
      if ((e.tagName === "BUTTON" || e.tagName === "LABEL") && e.scrollWidth > e.clientWidth + 1 && cs.overflow !== "visible") out.push(`${label}: clipped text ${name}`);
      if ((e.tagName === "BUTTON" || e.tagName === "SELECT" || (e.tagName === "INPUT" && !/checkbox|radio|file/.test(e.type))) && (r.height < 36)) out.push(`${label}: small tap target ${name} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    if (document.scrollingElement.scrollWidth > W + 1) out.push(`${label}: page scrolls sideways (${document.scrollingElement.scrollWidth} > ${W})`);
    return out; }, label);
  return h;
};
