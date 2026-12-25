// Tank Journal in Chromium (Playwright): every page of a one-tank and an all-tanks journal (store photos, sample data)
// drawn from its SVG (white Letter page, not blank, photos shown whole, every text measured by the browser's own
// Helvetica twin and found to fit where the engine put it, no heading left alone at a page's foot); the PDF read back
// by pdftoppm when it's installed (a page per page, drawn); the card's Tank Journal popup at phone widths (no sideways
// scroll, tap targets, the page preview shown) and its Download PDF saving a real PDF.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawnSync } = require("child_process");
const X = require("./journal-fixtures.js");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const J = JSON.stringify;
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

(async () => {
  let chromium = null; try { ({ chromium } = require("playwright")); } catch (e) {}
  let browser = null; if (chromium) { try { browser = await chromium.launch(); } catch (e) { browser = null; } }
  if (!browser && process.env.CI) throw new Error("test412: Chromium must be installed in CI (see .github/workflows/test.yml)");
  if (!browser) { console.log("test412: Chromium not available, skipped"); console.log("test412 ok"); return; }
  const errors = [];
  try {
    // ---- 1. the pages, drawn by Chromium from the SVG ----
    const p = await browser.newPage({ viewport: { width: 612, height: 792 } });
    p.on("pageerror", (e) => errors.push(e.message));
    await p.setContent("<!DOCTYPE html><body style='margin:0'></body>");
    await p.addScriptTag({ content: read("cards/journal.js") });
    const ALL = { cover: true, summary: true, livestock: true, losses: true, water: true, maint: true, money: true, photos: true, notes: true };
    for (const [name, data, opts] of [["one", { today: X.today, tanks: [X.betta()], money: X.money(), keptBy: "Stephen" }, { period: "year", show: ALL }],
      ["all", { today: X.today, tanks: [X.betta(), X.axolotl()], money: X.money() }, { period: "all", show: ALL }]]) {
      const res = await p.evaluate(async ({ data, opts }) => {
        const JN = window.ARC.journal, doc = JN.build(data, opts), out = { pages: doc.pages.length, bad: [], fontOk: false };
        // the browser's Helvetica twin (Arial / Liberation Sans) measures what the engine measured
        const cv = document.createElement("canvas"), x = cv.getContext("2d");
        const fam = ["Helvetica", "Arial", "Liberation Sans"].find((f) => document.fonts.check(`12px "${f}"`) && (() => { x.font = `100px "${f}"`; const a = x.measureText("Wjm").width; x.font = "100px monospace"; return Math.abs(a - x.measureText("Wjm").width) > 1; })());
        out.fontOk = !!fam;
        for (let i = 0; i < doc.pages.length; i++) {
          document.body.innerHTML = JN.svg(doc, i);
          const svg = document.querySelector("svg"), imgs = [...svg.querySelectorAll("image")];
          await Promise.all(imgs.map((im) => new Promise((res) => { const t = new Image(); t.onload = t.onerror = res; t.src = im.getAttribute("href"); })));
          for (const im of imgs) {
            const t = new Image(); t.src = im.getAttribute("href"); await t.decode().catch(() => {});
            const w = +im.getAttribute("width"), h = +im.getAttribute("height");
            if (Math.abs(w / h - t.naturalWidth / t.naturalHeight) > 0.01) out.bad.push(`page ${i + 1}: photo drawn at another shape`);
          }
          if (fam) for (const o of doc.pages[i].ops.filter((q) => q.t === "text")) {
            x.font = `${o.bold ? "bold " : ""}${o.size}px "${fam}"`;
            const real = x.measureText(JN.unwin(o.s)).width + (o.ls || 0) * Math.max(0, o.s.length - 1), mine = JN.width(o.s, o.size, o.bold) + (o.ls || 0) * Math.max(0, o.s.length - 1);
            if (Math.abs(real - mine) > Math.max(1.2, mine * 0.03)) out.bad.push(`page ${i + 1}: "${JN.unwin(o.s)}" measures ${real.toFixed(1)} here, ${mine.toFixed(1)} in the PDF`);
            const left = o.align === "right" ? o.x - real : o.align === "center" ? o.x - real / 2 : o.x;
            if (left < 52 || left + real > 612 - 52) out.bad.push(`page ${i + 1}: "${JN.unwin(o.s)}" past the margin`);
          }
          // no heading at the foot of a page with nothing under it
          const ops = doc.pages[i].ops, heads = ops.filter((o) => o.t === "text" && ((o.size === 18 && o.bold) || (o.size === 8.2 && o.color === JN.COLORS.accent)));
          for (const h of heads) if (!ops.some((o) => (o.t === "text" ? o.y : o.y || o.y1 || 0) > h.y + 6 && (o.t !== "text" || o.y < 748) && !(o.t === "line" && o.y1 === 748))) out.bad.push(`page ${i + 1}: "${JN.unwin(h.s)}" alone at the foot`);
          // drawn: a white page with ink on it
          const sh = document.createElement("canvas"); sh.width = 306; sh.height = 396; const g = sh.getContext("2d");
          const blob = new Blob([document.body.innerHTML], { type: "image/svg+xml" }), url = URL.createObjectURL(blob), im = new Image();
          await new Promise((res) => { im.onload = res; im.onerror = res; im.src = url; }); g.drawImage(im, 0, 0, 306, 396);
          const d = g.getImageData(0, 0, 306, 396).data; let ink = 0; for (let k = 0; k < d.length; k += 4) if (d[k] < 200) ink++;
          const corner = g.getImageData(2, 2, 1, 1).data;
          if (corner[0] < 250 || corner[1] < 250 || corner[2] < 250) out.bad.push(`page ${i + 1}: not a white page`);
          if (ink < 300) out.bad.push(`page ${i + 1}: looks blank (${ink})`);
        }
        return out;
      }, { data, opts });
      assert.deepStrictEqual(res.bad, [], `${name}: pages drawn right`);
      assert.ok(res.pages >= 4, `${name}: ${res.pages} pages`);
      if (!res.fontOk) console.log("test412: no Helvetica twin font here; text widths not compared");
    }
    // ---- 2. the PDF itself, read back by poppler (when it's installed) ----
    const pp = spawnSync("pdftoppm", ["-v"], { encoding: "utf8" });
    if (!pp.error) {
      const win = {}; new Function("window", read("cards/journal.js"))(win);
      const mk = win.ARC.journal.make({ today: X.today, tanks: [X.betta(), X.axolotl()], money: X.money() }, { period: "year" });
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jn-")), f = path.join(dir, "j.pdf");
      fs.writeFileSync(f, Buffer.from(mk.base64, "base64"));
      const r = spawnSync("pdftoppm", ["-r", "20", "-png", f, path.join(dir, "p")], { encoding: "utf8" });
      assert.strictEqual(r.status, 0, `poppler reads it: ${r.stderr}`);
      assert.ok(!/error/i.test(r.stderr || ""), `no poppler errors: ${r.stderr}`);
      assert.strictEqual(fs.readdirSync(dir).filter((x) => x.endsWith(".png")).length, mk.pages, "a picture per page");
      fs.rmSync(dir, { recursive: true, force: true });
    } else console.log("test412: pdftoppm not installed; the PDF wasn't read back");

    // ---- 3. the card's popup at phone widths, and Download PDF ----
    const tanks = [rec("The Jungle", { id: "j", name: "The Jungle With A Rather Long Name For A Tank", group: "Fish", volume: 29, volumeUnit: "gal", started: "2025-11-06", wcDays: 7, livestock: [{ name: "Neon Tetra", count: 12 }], waterParams: [{ k: "no3", lo: 0, hi: 20 }] })];
    const log = [rec("t", { id: "t1", tankId: "j", type: "test", p_no3: 12, date: "2026-12-20", sortKey: 1 }), rec("t", { id: "t2", tankId: "j", type: "test", p_no3: 18, date: "2026-11-20", sortKey: 2 })];
    const DATA = { "todo.fish_tanks": tanks, "todo.fish_log": log, "todo.fish_notes": [], "todo.fish_supplies": [], "todo.fish_deleted": [] };
    for (const [W, Z] of [[320, 100], [360, 130], [412, 100], [800, 150]]) {
      const ctx = await browser.newContext({ viewport: { width: W, height: 800 }, isMobile: true, hasTouch: true, acceptDownloads: true });
      const q = await ctx.newPage(); q.on("pageerror", (e) => errors.push(`${W}: ${e.message}`));
      await q.setContent(`<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html{-webkit-text-size-adjust:${Z}%;text-size-adjust:${Z}%} body{margin:0;font-family:sans-serif}</style></head><body></body></html>`);
      for (const f of ["", ".guide", ".share", ".journal", ".calc", ".extras"]) await q.addScriptTag({ content: read(`dist/ha-animal-room-cards${f}.js`) }); // the bundle and its chunks (build/lazy.js)
      await q.evaluate((DATA) => { document.addEventListener("hass-notification", (e) => { window.__lastToast = e.detail.message; }); const c = document.createElement("fish-room-card"); c.setConfig({}); document.body.appendChild(c);
        c.hass = { states: {}, connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: DATA[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async () => ({ response: { ok: true } }) }, callService: async () => {} }; }, DATA);
      await q.waitForTimeout(250);
      const R = (sel) => q.locator("fish-room-card").locator(sel);
      await R("[data-open]").first().click(); await q.waitForTimeout(100);
      await R("#jnbtn").click(); await q.waitForTimeout(300);
      for (const per of ["year", "custom"]) {
        await R(`[data-jnper="${per}"]`).click(); await q.waitForTimeout(200);
        const bad = await q.evaluate((W) => {
          const out = [], Rt = document.querySelector("fish-room-card").shadowRoot, ov = Rt.getElementById("ov");
          if (document.scrollingElement.scrollWidth > W + 1) out.push("page scrolls sideways");
          if (ov.scrollWidth > ov.clientWidth + 1) out.push(`popup scrolls sideways ${ov.scrollWidth}>${ov.clientWidth}`);
          for (const b of ov.querySelectorAll("button")) { const r = b.getBoundingClientRect(); if (!r.width) continue; if (r.height < 36) out.push(`small tap target "${b.textContent.trim()}" ${Math.round(r.height)}`); if (b.scrollWidth > b.clientWidth + 1) out.push(`button text cut "${b.textContent.trim()}"`); }
          const sv = Rt.querySelector(".jnprev svg"), r = sv && sv.getBoundingClientRect();
          if (!r || r.width < 150 || r.right > W + 1) out.push(`preview ${r ? Math.round(r.width) : 0} wide`);
          else if (Math.abs(r.width / r.height - 612 / 792) > 0.01) out.push("preview stretched");
          return out;
        }, W);
        assert.deepStrictEqual(bad, [], `${W}px @${Z}% ${per}`);
      }
      if (W === 360) {
        await R('[data-jnper="year"]').click(); await q.waitForTimeout(200);
        const dl = q.waitForEvent("download");
        await R("#jndl").click();
        const d = await dl, buf = fs.readFileSync(await d.path());
        assert.strictEqual(d.suggestedFilename(), "siphon-journal-the-jungle-2026-so-far.pdf");
        assert.ok(buf.slice(0, 8).toString("latin1") === "%PDF-1.4", "Download PDF saves a real PDF");
        await q.waitForTimeout(100);
        assert.ok(/^✅ Downloaded siphon-journal-/.test(await q.evaluate(() => window.__lastToast)), "the download says so");
      }
      await ctx.close();
    }
  } finally { await browser.close(); }
  assert.deepStrictEqual(errors, [], "no page errors");
  console.log("test412 ok");
})().catch((e) => { console.error(e); process.exit(1); });
