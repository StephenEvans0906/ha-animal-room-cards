// Quick Tips and Title Case (test119): the app's first-run Quick Tips (5 cards, Next / Done, Skip) show once on this phone
// after a tank exists, are remembered (fishroom/pref.tipsSeen) and open again from Backup & Phone Data → Show Quick Tips;
// the dashboard card has none. The daily screens show facts, not how-to (the removed sentences are gone). And a scan of
// the main page, a tank popup, Edit Tank, Money and the forms: every button, label, heading, chip, option and aria-label is
// Title Case (units and user data allowed); a sentence among them (4+ words ending in . ? or !) is skipped: it is
// sentence case (AGENTS.md rule 4, test505).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const { Store, memoryBackend } = require("../app/www/store.js");
const LocalHass = require("../app/www/localhass.js");
const FishLogic = require("../app/www/fishlogic.js");
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();

async function bootApp(files, build) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.fetch = async (u) => { if (String(u) === "build.json" && build !== undefined) return { json: async () => build }; throw new Error("x"); };
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; }, async mkdir() {} } } };
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(250);
  return { w, files, $: (id) => w.document.getElementById(id) };
}

async function boot(lists, { now = "2026-12-21T12:00:00", pro = null, gate = false } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  const RD = w.Date, t0 = RD.now(), fixed = new RD(now).getTime();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  // the same clock in Node too: the log rules (LocalHass + FishLogic) run here and date new entries by it
  const ND = global.__realDate || (global.__realDate = global.Date), n0 = ND.now();
  global.Date = class extends ND { constructor(...a) { if (a.length) super(...a); else super(fixed + ND.now() - n0); } static now() { return fixed + ND.now() - n0; } };
  if (pro !== null) w.SiphonPro = { active: pro };
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const local = LocalHass.createLocalHass(st, FishLogic);
  const h = { w, st, toasts: [], pro: [] };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  w.document.addEventListener("siphon-pro", (e) => h.pro.push(e.detail.why));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false, ...(gate ? { pro_gate: true } : {}) });
  w.document.body.appendChild(card); card.hass = local.hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R, $: (id) => R.getElementById(id), M: w.ARC.MONEY,
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    set: (id, v, ev = "change") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    tap: async (sel) => { const el = R.querySelector(sel); assert.ok(el, `${sel} is there`); el.click(); await tick(); },
    label: () => sq(R.querySelector(".mlabel").textContent),
    sum: () => (R.querySelector(".msum") ? R.querySelector(".msum").textContent.replace(/\s+/g, "") : null),
    count: () => sq(R.querySelector(".mcount") && R.querySelector(".mcount").textContent),
    rows: () => [...R.querySelectorAll(".mbody .mtable .mrow:not(.mthead)")].map((r) => [...r.children].map((c) => sq((c.querySelector(".ma-x") || c).textContent))),
    lines: () => [...R.querySelectorAll("#ov .logline")].map((l) => sq(l.textContent)),
  });
  return h;
}


// words allowed to start lowercase: units and short abbreviations
const UNITS = new Set(["gal", "L", "in", "cm", "mL", "drops", "pumps", "capfuls", "tsp", "g", "tablets", "pH", "dGH", "dKH", "ppm", "e.g.", "vs", "d", "mo", "kg", "lb", "oz"]);
const isSentence = (t) => /[.?!]["”)]?$/.test(t) && t.split(/\s+/).filter((x) => /[A-Za-z]/.test(x)).length >= 4;
function scan(root, userWords) {
  const bad = [];
  const words = (t) => t.replace(/\([^)]*e\.g\.[^)]*\)/g, "").split(/[\s/·:,()"“”]+/).filter((w) => /^[a-z]/.test(w) && !UNITS.has(w) && !userWords.has(w));
  root.querySelectorAll("button, label, h1, h2, h3, .sect, .sect2, .mtitle, .elabel, option, .badge, .mchip, .rfl, .tstat, .lsgone, .mthead span, [aria-label]").forEach((el) => {
    const own = el.tagName === "LABEL" ? [...el.childNodes].filter((c) => c.nodeType === 3 || (c.nodeType === 1 && c.tagName === "SPAN" && !c.querySelector("input,select"))).map((c) => c.textContent).join(" ") : el.tagName === "SELECT" ? "" : el.textContent;
    // a sentence (4+ words ending in . ? or !) is sentence case, not Title Case (AGENTS.md rule 4; test505 checks those)
    for (const t of [sq(own), sq(el.getAttribute("aria-label") || "")]) { if (isSentence(t)) continue; const w = words(t); if (w.length) bad.push(`${el.tagName.toLowerCase()}#${el.id}: "${t.slice(0, 70)}" (${w.join(", ")})`); }
  });
  return bad;
}

(async () => {
  // ---------- Quick Tips ----------
  {
    const T = rec("Big", { id: "big", name: "Big", group: "Fish", livestock: [] });
    const files = { "fishroom/tanks.json": J([T]) };
    const { $, w } = await bootApp(files);
    await tick(800);
    assert.ok(!$("tips").classList.contains("hidden"), "shown with a tank, the first time");
    assert.strictEqual($("tiptitle").textContent, "Tap A Tank To Log"); assert.strictEqual($("tipstep").textContent, "Quick Tips · 1 Of 5");
    assert.strictEqual($("tipnext").textContent, "Next"); assert.ok(!$("tipskip").classList.contains("hidden"));
    const seen = [$("tiptitle").textContent];
    for (let k = 0; k < 4; k++) { $("tipnext").click(); seen.push($("tiptitle").textContent); }
    assert.deepStrictEqual(seen, ["Tap A Tank To Log", "Counts Come From Your Log", "Water Tests", "Equipment & Reminders", "Money"]);
    assert.strictEqual($("tipnext").textContent, "Done"); assert.ok($("tipskip").classList.contains("hidden"), "the last one: Done only");
    $("tipnext").click(); assert.ok($("tips").classList.contains("hidden"), "Done closes");
    assert.strictEqual(w.localStorage.getItem("fishroom/pref.tipsSeen"), "1", "remembered on this phone");
    // opened again from Backup & Phone Data
    $("dataopen").click(); await tick(); $("tipsopen").click(); await tick();
    assert.ok(!$("tips").classList.contains("hidden") && $("tiptitle").textContent === "Tap A Tank To Log", "Show Quick Tips opens them again");
    $("tipskip").click(); assert.ok($("tips").classList.contains("hidden"), "Skip closes");
  }
  {
    // no tank yet: not shown; the first tank added shows them; Skip remembers too, and once seen they don't come back
    const { $, w } = await bootApp({});
    await tick(800); assert.ok($("tips").classList.contains("hidden"), "not before a tank exists");
    const card = $("cardhost").querySelector("fish-room-card");
    const ok = await card._script("fish_tank_update", { add: true, tank: "First", changes: { group: "Fish", livestock: [] } }); assert.ok(ok.ok, J(ok));
    w.document.dispatchEvent(new w.CustomEvent("hass-notification", { detail: { message: "✅ Added First" } })); await tick(700);
    assert.ok(!$("tips").classList.contains("hidden"), "shown once the first tank exists");
    $("tipskip").click(); assert.strictEqual(w.localStorage.getItem("fishroom/pref.tipsSeen"), "1");
    w.SiphonTips.maybe(); assert.ok($("tips").classList.contains("hidden"), "not again");
  }
  // the dashboard card: no tour anywhere in it
  {
    const h = await boot({ tanks: [rec("Big", { id: "big", name: "Big", group: "Fish", livestock: [] })] });
    assert.ok(!h.R.getElementById("tips") && !/Quick Tips/.test(h.R.innerHTML));
  }
  // ---------- daily screens: facts, not how-to ----------
  const T = rec("Big", { id: "big", name: "Big", group: "Fish", wcDays: 7, livestock: [{ name: "Neon", count: 10 }, { name: "Old", count: 0 }], equipmentList: [{ name: "FX4", kind: "canister", every: 60, last: "2026-11-01" }], doses: [{ what: "Easy Green", amount: 2, unit: "mL", every: 7 }] });
  const Sh = rec("Rack", { id: "rk", name: "Rack", group: "Shrimp", wcDays: 7, livestock: [{ name: "Fire Red", count: 30 }] });
  const L = (d, k) => rec(`e${k}`, { id: `x${k}`, sortKey: Date.parse(d.date) + k, ...d });
  const h = await boot({ tanks: [T, Sh], log: [L({ type: "sale", date: "2026-12-10", tankId: "rk", what: "Fire Red", count: 5, price: 20, cat: "Shrimp", buyer: "Sam" }, 1), L({ type: "wc", date: "2026-12-15", tankId: "big", pct: 20 }, 2)] });
  const how = /Tap one to log|Tap For Details|✏️ Edit to (add|pick|set)|Edit To Add|Tap 📊 Test to log|Counts come from the log|Tap a plant for/;
  assert.strictEqual(sq(h.R.querySelector(".head .muted").textContent), "2 Tanks");
  assert.ok(!how.test(h.R.textContent), "main page");
  [...h.R.querySelectorAll("[data-open]")][0].click(); await tick();
  assert.ok(!how.test(h.$("ov").textContent), "tank popup: " + (h.$("ov").textContent.match(how) || [])[0]);
  // ⓘ by Livestock: the one line, inline
  assert.ok(!h.$("lsinfotxt")); assert.strictEqual(h.$("lsinfo").getAttribute("aria-expanded"), "false");
  h.$("lsinfo").click(); await tick();
  assert.strictEqual(sq(h.$("lsinfotxt").textContent), "Counts come from your log: Added, Birth, Loss, Sale and Count entries. ✏️ Edit sets one by hand.");
  h.$("lsinfo").click(); await tick(); assert.ok(!h.$("lsinfotxt"));
  // ---------- Title Case scan ----------
  const user = new Set(["Neon", "Old", "Fire", "Red", "Big", "Rack", "Sam", "e1", "e2"]);
  const all = [];
  const look = (tag) => { for (const b of scan(h.R, user)) all.push(`${tag}: ${b}`); };
  look("tank popup");
  h.$("lsgone").click(); await tick(); look("moved / sold out");
  for (const ev of ["wc", "test", "loss", "sale", "count", "added", "filter", "dose", "treat", "expense", "trim"]) { h.set("ev", ev); await tick(); look(`log ${ev}`); }
  h.$("editbtn").click(); await tick(); look("edit tank");
  h.$("close").click(); await tick();
  look("main page");
  await h.tap("#moneyopen"); look("money"); await h.tap('[data-mtab="item"]'); look("money item"); await h.tap('[data-mview="txn"]'); look("money transactions");
  h.$("close").click(); await tick();
  await h.tap("#buyopen"); look("purchase"); h.$("close").click(); await tick();
  await h.tap("#saleopen"); look("sale"); h.$("close").click(); await tick();
  const app = new JSDOM(read("app/www/index.html")).window.document;
  for (const b of scan(app, new Set())) all.push(`app: ${b}`);
  assert.deepStrictEqual(all, [], "Title Case:\n" + all.join("\n"));
  assert.ok(/test119/.test(read("AGENTS.md")));
  console.log("test119 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
