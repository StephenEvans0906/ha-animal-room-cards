// Isopod Phase I4 (test253): layout at 320 / 360 / 412 / 800 px and 100-200% text in Chromium (as test52 does for the
// fish card): no sideways scrolling, header and quick buttons not cut, long bin names wrap, weekly cells fit, the Money popup's
// chips use the grove's gold, not Home Assistant's blue. Also the Title Case and facts-not-how-to wording (jsdom).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const SHARED = read("cards/shared.js"), ISO = read("app/www/isopodlogic.js") + "\n" + read("cards/isopod-room-card.js");

const long = "Cubaris Sp. Rubber Ducky Extra Long Name From The Breeder";
const bins = [long, "Zebra / Chocolate Zebra Mix", "Panda King", "Dairy Cow"].map((n, i) => ({ uid: `b${i}`, summary: n, status: i % 2 ? "completed" : "needs_action", description: J({ count: 1234567, countNote: "", last_care: "2026-12-15", protein: "2026-12-07", problem: i === 0 ? "Dec 20: white fuzz on the leaf litter" : "", care: { looks: "Bright orange with white speckles, small and smooth", difficulty: "Intermediate; slow" } }) }));
const weeks = ["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07", "2026-12-14"].map((wk, i) => ({ uid: `w${i}`, summary: `Week of ${wk}`, status: "needs_action", description: J({ type: "week", week: wk, done: bins.map((b) => b.summary), missed: [] }) }));
const evs = [];
for (let i = 0; i < 14; i++) evs.push({ uid: `e${i}`, summary: `Dec ${i + 1} · ${long} · Sold 10 · $35 · → Somebody With A Long Name`, status: "needs_action", description: J({ type: "event", id: `e${i}`, date: `2026-12-${String(i + 1).padStart(2, "0")}`, sortKey: 1000 + i, species: long, event: i % 2 ? "Sold" : "Bought", qty: "10", price: "35", buyer: "Somebody With A Long Name", cat: "Isopods" }) });
const DATA = { "todo.isopods": bins, "todo.isopod_log": [...weeks, ...evs], "todo.isopod_notes": [] };

(async () => {
  // ---- wording (jsdom) ----
  {
    const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window;
    w.eval(SHARED); w.eval(ISO);
    const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c);
    c.hass = { states: {}, connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: DATA[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async () => ({ response: { ok: true } }) }, callService: async () => {} };
    await tick();
    const R = c.shadowRoot;
    const words = [];
    const scan = (where) => {
      for (const el of R.querySelectorAll("button:not(.tile):not(.mitem), label, .sect, .sect2, .tstat, option, .kv > span:first-child")) if (!el.closest(".logline")) words.push([where, el.textContent.replace(/\s+/g, " ").trim()]);
      for (const el of R.querySelectorAll("input[placeholder], textarea[placeholder]")) words.push([where, el.getAttribute("placeholder")]);
    };
    scan("main");
    [...R.querySelectorAll("[data-open]")][0].click(); await tick(); scan("bin");
    for (const ev of [...R.getElementById("ev").options].map((o) => o.value)) { R.getElementById("ev").value = ev; R.getElementById("ev").dispatchEvent(new w.Event("change", { bubbles: true })); await tick(10); scan(`log ${ev}`); }
    R.getElementById("editbtn").click(); await tick(); scan("edit");
    R.getElementById("edcancel").click(); await tick(); R.getElementById("close").click(); await tick();
    R.getElementById("addbtn").click(); await tick(); scan("add"); R.getElementById("close").click(); await tick();
    const data = new Set(bins.map((b) => b.summary));
    const okLower = /^(of|the|a|an|and|or|to|in|on|for|at|by|with|from|vs|e\.g\.|ct|x|×)$/;
    const bad = words.filter(([, t]) => t && !data.has(t) && !/^Dec \d|^\$|·/.test(t) && t.split(/\s+/).some((wd) => /^[a-z]/.test(wd) && !okLower.test(wd)));
    assert.deepStrictEqual(bad, [], "Title Case on buttons, labels, headings and placeholders");
    const all = R.innerHTML;
    for (const how of ["Care research runs", "History fills in", "Edit to add", "e.g."]) assert.ok(!all.includes(how), `no how-to text: ${how}`);
    assert.ok(!/Care research runs/.test(ISO) && !/History fills in/.test(ISO) && !/Edit to add/.test(ISO), "how-to sentences gone from the card");
  }

  // ---- measured in Chromium ----
  let chromium = null; try { ({ chromium } = require("playwright")); } catch (e) {}
  let browser = null; if (chromium) { try { browser = await chromium.launch(); } catch (e) { browser = null; } }
  if (!browser && process.env.CI) throw new Error("test253: Chromium must be installed in CI");
  if (!browser) { console.log("test253: Chromium not available, skipped the measured part"); console.log("test253 ok"); return; }
  const bad = [];
  try {
    for (const W of [320, 360, 412, 800]) for (const Z of [100, 150, 200]) {
      const ctx = await browser.newContext({ viewport: { width: W, height: 800 }, isMobile: true, hasTouch: true }); const p = await ctx.newPage();
      await p.setContent(`<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html{-webkit-text-size-adjust:${Z}%;text-size-adjust:${Z}%} body{margin:0;font-family:sans-serif}</style></head><body></body></html>`);
      await p.addScriptTag({ content: SHARED }); await p.addScriptTag({ content: ISO });
      await p.evaluate((DATA) => { const c = document.createElement("isopod-room-card"); c.setConfig({}); document.body.appendChild(c);
        c.hass = { states: {}, connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: DATA[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async () => ({ response: { ok: true } }) }, callService: async () => {} }; }, DATA);
      await p.waitForTimeout(250);
      const at = `${W}px@${Z}%`;
      const check = (label) => p.evaluate(([label, W]) => {
        const out = [], R = document.querySelector("isopod-room-card").shadowRoot, ov = R.getElementById("ov");
        if (document.scrollingElement.scrollWidth > W + 1) out.push(`${label}: page ${document.scrollingElement.scrollWidth} wide`);
        if (ov && ov.scrollWidth > ov.clientWidth + 1) out.push(`${label}: popup scrolls sideways ${ov.scrollWidth}>${ov.clientWidth}`);
        for (const b of R.querySelectorAll(".hbtns button, .quick .qb, .foot button, #logbtn")) if (b.offsetParent && b.scrollWidth > b.clientWidth + 1) out.push(`${label}: button text cut "${b.textContent.trim()}"`);
        for (const t of R.querySelectorAll(".tile")) if (t.scrollWidth > t.clientWidth + 1) out.push(`${label}: tile spills "${t.querySelector(".tname").textContent.trim()}"`);
        for (const t of R.querySelectorAll(".mtitle, .wk")) if (t.scrollWidth > t.clientWidth + 1) out.push(`${label}: ${t.className} spills`);
        for (const b of R.querySelectorAll(".quick .qb")) if (b.getBoundingClientRect().height < 44) out.push(`${label}: quick button under 44px`);
        return out; }, [label, W]);
      bad.push(...await check(`${at} home`));
      await p.evaluate(() => document.querySelector("isopod-room-card").shadowRoot.querySelector("[data-open]").click()); await p.waitForTimeout(100);
      bad.push(...await check(`${at} bin`));
      await p.evaluate(() => document.querySelector("isopod-room-card").shadowRoot.getElementById("close").click());
      await p.evaluate(() => document.querySelector("isopod-room-card").shadowRoot.getElementById("moneyopen").click()); await p.waitForTimeout(150);
      bad.push(...await check(`${at} money`));
      // the chips picked in Money are the grove's gold, not Home Assistant's (unset here, so they would be see-through)
      bad.push(...await p.evaluate((at) => { const out = [], R = document.querySelector("isopod-room-card").shadowRoot;
        for (const el of R.querySelectorAll(".segb.on, .mchip.on")) { const bg = getComputedStyle(el).backgroundColor; if (bg !== "rgb(201, 164, 92)") out.push(`${at}: ${el.className} is ${bg}`); }
        if (!R.querySelector(".segb.on, .mchip.on")) out.push(`${at}: no picked chip in Money`);
        return out; }, at));
      await ctx.close();
    }
  } finally { await browser.close(); }
  assert.deepStrictEqual(bad, [], bad.join("\n"));
  console.log("test253 ok");
})().catch((e) => { console.error(e); process.exit(1); });

// ---- names and Edit Bin (jsdom): names saved capitalized, rename takes the log along, starter size / price editable,
// a title and the research home from the card config, toasts of another year say the year ----
(async () => {
  await new Promise((r) => setTimeout(r, 0));
  const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.eval(SHARED); w.eval(ISO);
  const data = {
    "todo.isopods": [{ uid: "b1", summary: "Rubber Ducky", status: "needs_action", description: J({ count: 10, care: {} }) }, { uid: "b2", summary: "Zebra", status: "needs_action", description: J({ care: {} }) }],
    "todo.isopod_log": [
      { uid: "l1", summary: "Dec 9 · Rubber Ducky · Bought 10 · $80", status: "needs_action", description: J({ type: "event", id: "e1", date: "2026-12-09", sortKey: 1, species: "Rubber Ducky", event: "Bought", qty: 10, price: 80 }) },
      { uid: "l2", summary: "Dec 9 · Rubber Ducky · Added · ~10", status: "needs_action" },
      { uid: "l3", summary: "Week of Dec 7 · Care · 2/2 bins done", status: "needs_action", description: J({ type: "week", week: "2026-12-07", done: ["Rubber Ducky", "Zebra"], missed: [] }) },
      { uid: "l4", summary: "Dec 9 · Zebra · Protein", status: "needs_action", description: J({ type: "event", id: "e4", date: "2026-12-09", sortKey: 2, species: "Zebra", event: "Protein" }) },
    ],
    "todo.isopod_notes": [],
  };
  const calls = [], toasts = [];
  const c = w.document.createElement("isopod-room-card"); c.setConfig({ title: "🌙 The Grove", home: "Garage shelf, 65-70°F" }); w.document.body.appendChild(c);
  c.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  c.hass = { states: {}, connection: {
    subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: data[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); },
    sendMessagePromise: async (m) => { if (m.service === "get_items") return { response: { [m.target.entity_id]: { items: data[m.target.entity_id] } } }; calls.push(m); return { response: { ok: true, summary: m.service === "isopod_log" ? "Dec 30 · Zebra · Protein" : "ok", id: "x1" } }; } },
    callService: async (dm, sv, d) => { calls.push({ dm, sv, d }); if (sv === "update_item") { const it = data[d.entity_id].find((x) => x.uid === d.item); if (d.rename) it.summary = d.rename; if (d.description) it.description = d.description; } } };
  await tick();
  const R = c.shadowRoot, $ = (id) => R.getElementById(id);
  assert.ok(R.querySelector(".title").textContent.includes("🌙 The Grove"), "title from the config");
  // Add: the name is saved capitalized
  $("addbtn").click(); await tick(); $("newname").value = "  orange   koi "; $("addgo").click(); await tick();
  assert.strictEqual(calls.find((x) => x.service === "isopod_add").service_data.species, "Orange Koi");
  // Research: the config's home goes along
  [...R.querySelectorAll("[data-open]")].find((b) => b.dataset.open === "Zebra").click(); await tick();
  $("rr").click(); await tick();
  assert.strictEqual(J(calls.find((x) => x.service === "isopod_research").service_data), J({ species: "Zebra", home: "Garage shelf, 65-70°F" }));
  // a toast for an entry dated last year says the year
  $("ev").value = "Note"; $("ev").dispatchEvent(new w.Event("change", { bubbles: true })); await tick();
  $("fnote").value = "old note"; $("fdate").value = "2025-12-30"; $("logbtn").click(); await tick(60);
  assert.ok(toasts.some((t) => /Dec 30, 2025 · Zebra/.test(t)), toasts.join(" | "));
  $("close").click(); await tick();
  // Edit Bin: rename (capitalized) with its log, week records and old lines; starter size and price
  [...R.querySelectorAll("[data-open]")].find((b) => b.dataset.open === "Rubber Ducky").click(); await tick();
  $("editbtn").click(); await tick();
  $("ed_name").value = "zebra"; $("edsave").click(); await tick();
  assert.ok(/Already A Bin Named Zebra/.test(toasts[toasts.length - 1]), "a name another bin has is refused");
  $("ed_name").value = "rubber ducky (cubaris)"; $("ed_starterSize").value = "10"; $("ed_starterPrice").value = "1,080"; $("edsave").click(); await tick(80);
  const bin = data["todo.isopods"][0], bd = JSON.parse(bin.description);
  assert.strictEqual(bin.summary, "Rubber Ducky (Cubaris)");
  assert.strictEqual(J([bd.starterSize, bd.starterPrice]), J([10, 1080]));
  const lg = Object.fromEntries(data["todo.isopod_log"].map((x) => [x.uid, x]));
  assert.strictEqual(JSON.parse(lg.l1.description).species, "Rubber Ducky (Cubaris)"); assert.strictEqual(lg.l1.summary, "Dec 9 · Rubber Ducky (Cubaris) · Bought 10 · $80");
  assert.strictEqual(lg.l2.summary, "Dec 9 · Rubber Ducky (Cubaris) · Added · ~10", "an old line moves too");
  assert.strictEqual(J(JSON.parse(lg.l3.description).done), J(["Rubber Ducky (Cubaris)", "Zebra"]), "weekly history follows");
  assert.strictEqual(JSON.parse(lg.l4.description).species, "Zebra", "other bins untouched");
  assert.ok(/Renamed From Rubber Ducky · 3 Log Entries Moved/.test(toasts[toasts.length - 1]), toasts[toasts.length - 1]);
  assert.ok(R.querySelector(".mtitle").textContent.includes("Rubber Ducky (Cubaris)"), "the popup stays open on the renamed bin");
  console.log("test253 names ok");
})().catch((e) => { console.error(e); process.exit(1); });
