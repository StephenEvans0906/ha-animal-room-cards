// Livestock list tidy-up and capitalized names (test118): rows at 0 hidden behind "▸ N Moved, Sold Or Lost" (aria-expanded;
// open only while the popup is; Edit Tank still lists them); a long name wraps under its first line (one block beside the
// photo); livestock names saved capitalized everywhere (titleName: "BN pleco" → "BN Pleco"), plants and supplies not.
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

let n = 0;
const L = (d) => { n++; return rec(`e ${n}`, { id: `x${n}`, sortKey: Date.parse(d.date) + n, ...d }); };
const logs = (h) => h.st.lists.log.map((x) => P(x.description));
const tankOf = (h, id) => h.st.lists.tanks.map((x) => P(x.description)).find((t) => t.id === id);
const names = (h, id) => (tankOf(h, id).livestock || []).map((x) => x.name);
const openTank = async (h, name) => { [...h.R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); };
const lsRows = (h) => [...h.R.querySelectorAll(".modal .kv.lsrow")].map((x) => sq(x.querySelector(".lsn").textContent));

(async () => {
  // ---------- 1. rows at 0: hidden; "▸ N Moved, Sold Or Lost" shows them; closing the popup hides them again ----------
  {
    const T = rec("Essie's", { id: "es", name: "Essie's", group: "Fish", livestock: [{ name: "Spotted Congo Puffer (Essie)", count: 1 }, { name: "Congo Tetra", count: 0 }, { name: "Cherry Barbs", count: 0 }, { name: "Upside-down Catfish", count: 8 }] });
    const h = await boot({ tanks: [T] });
    assert.ok(!sq(h.R.querySelector("[data-open]").textContent).includes("Congo Tetra"), "not on the tile");
    await openTank(h, "Essie's");
    assert.deepStrictEqual(lsRows(h), ["Spotted Congo Puffer (Essie)", "Upside-down Catfish"]);
    const b = h.$("lsgone");
    assert.strictEqual(sq(b.textContent), "▸ 2 Moved, Sold Or Lost"); assert.strictEqual(b.getAttribute("aria-expanded"), "false");
    b.click(); await tick();
    assert.strictEqual(h.$("lsgone").getAttribute("aria-expanded"), "true"); assert.strictEqual(sq(h.$("lsgone").textContent), "▾ 2 Moved, Sold Or Lost");
    const out = [...h.R.querySelectorAll("#lsgonelist .kv")];
    assert.deepStrictEqual(out.map((x) => sq(x.textContent)), ["Congo Tetra0 · Moved, Sold Or Lost", "Cherry Barbs0 · Moved, Sold Or Lost"]);
    assert.ok(out.every((x) => x.classList.contains("muted")), "muted, as before");
    h.$("lsgone").click(); await tick(); assert.ok(!h.$("lsgonelist"), "tap again hides");
    h.$("lsgone").click(); await tick(); h.$("close").click(); await tick(); await openTank(h, "Essie's");
    assert.ok(!h.$("lsgonelist") && h.$("lsgone").getAttribute("aria-expanded") === "false", "only while the popup is open");
    // Edit Tank still lists them (to remove one)
    h.$("editbtn").click(); await tick();
    assert.deepStrictEqual([...h.R.querySelectorAll("#rows_ls .erow .r-name")].map((x) => x.value), ["Spotted Congo Puffer (Essie)", "Congo Tetra", "Cherry Barbs", "Upside-down Catfish"]);
    h.$("close").click(); await tick();
    // the row stays in the data: a later Added lands on it
    await openTank(h, "Essie's"); h.set("ev", "added"); await tick(); h.set("f_what_sel", "Congo Tetra"); await tick(); h.$("f_count").value = "2"; await h.tap("#logbtn"); await tick(200);
    assert.strictEqual(tankOf(h, "es").livestock.find((x) => x.name === "Congo Tetra").count, 2);
    assert.ok(lsRows(h).includes("Congo Tetra"), "back in the list"); assert.strictEqual(sq(h.$("lsgone").textContent), "▸ 1 Moved, Sold Or Lost");
  }
  // ---------- 2. a long name is one block beside the photo, the count at the top right ----------
  {
    const T = rec("Big", { id: "big", name: "Big", group: "Fish", livestock: [{ name: "Upside-down Catfish Grow-outs From Essie's Big Tank", count: 8 }] });
    const h = await boot({ tanks: [T] }); await openTank(h, "Big");
    const kv = h.R.querySelector(".modal .kv.lsrow");
    assert.ok(kv.firstElementChild.classList.contains("lsname") && kv.querySelector(".lsname > .lsn"), "the name is its own block");
    const css = h.R.querySelector("style").textContent;
    assert.ok(/\.lsname \{ display: flex; align-items: flex-start; gap: 6px; \}/.test(css) && /\.kv\.lsrow \{ align-items: flex-start; \}/.test(css));
  }
  // ---------- 3. capitalized names: Edit Tank, Log Something, Purchase, Sale (animals only), Edit Entry, Money rename ----------
  {
    const T = rec("Big", { id: "big", name: "Big", group: "Fish", livestock: [{ name: "neon tetra", count: 10 }] });
    const h = await boot({ tanks: [T] }); h.w.FishLogic = FishLogic;
    assert.strictEqual(FishLogic.titleName("  BN   pleco "), "BN Pleco");
    assert.strictEqual(FishLogic.titleName("bichir (fettuccine)"), "Bichir (Fettuccine)");
    assert.strictEqual(FishLogic.titleName("upside-down catfish"), "Upside-down Catfish");
    // Edit Tank: an old lowercase row is renamed (its history comes along), a new row typed lowercase is saved capitalized
    await openTank(h, "Big"); h.$("editbtn").click(); await tick();
    h.R.querySelector("[data-addrow='ls']").click(); const nr = h.R.querySelector("#rows_ls .erow:last-child"); nr.querySelector(".r-name").value = "BN pleco"; nr.querySelector(".r-count").value = "1";
    h.$("edsave").click(); await tick(300);
    assert.deepStrictEqual(names(h, "big"), ["Neon Tetra", "BN Pleco"], h.last());
    assert.strictEqual(tankOf(h, "big").livestock[0].count, 10, "the renamed row keeps its number");
    // Log Something: a new kind typed lowercase
    h.set("ev", "added"); await tick(); h.set("f_what_sel", "__other__"); await tick(); h.$("f_what").value = "otocinclus catfish"; h.$("f_count").value = "3"; await h.tap("#logbtn"); await tick(200);
    assert.ok(names(h, "big").includes("Otocinclus Catfish")); assert.strictEqual(logs(h).find((d) => d.type === "added" && /tocinclus/.test(d.what)).what, "Otocinclus Catfish");
    // a Loss typed with the row's name in lowercase: saved capitalized, on that row
    h.set("ev", "loss"); await tick(); h.set("f_what_sel", "__other__"); await tick(); h.$("f_what").value = "neon tetra"; h.$("f_count").value = "1"; await h.tap("#logbtn"); await tick(200);
    if (h.$("dym_yes")) { await h.tap("#dym_yes"); await tick(200); }
    assert.strictEqual(logs(h).find((d) => d.type === "loss").what, "Neon Tetra"); assert.strictEqual(tankOf(h, "big").livestock[0].count, 9);
    h.$("close").click(); await tick();
    // Sale: an animal capitalized; a plant left as typed
    await h.tap("#saleopen"); if (h.$("swhat_sel")) { h.set("swhat_sel", "__other__"); await tick(); } h.$("swhat").value = "java moss"; h.set("scat", "Plants"); h.$("sprice").value = "5"; await h.tap("#ssave"); await tick(200);
    assert.ok(logs(h).some((d) => d.type === "sale" && d.what === "java moss"), J(logs(h).filter((d) => d.type === "sale")));
    // Purchase of supplies: left as typed
    await h.tap("#buyopen"); h.set("bfor", ""); await tick(); h.set("bcat", "Food"); await tick(); h.$("bwhat").value = "repashy soilent green"; h.$("bprice").value = "12"; await h.tap("#bsave"); await tick(200);
    assert.ok(logs(h).some((d) => d.type === "expense" && d.what === "repashy soilent green"));
  }
  // ---------- 4. Edit Entry and the rules here (the app and the dashboard): a livestock name saved capitalized ----------
  {
    const T = rec("Big", { id: "big", name: "Big", group: "Fish", livestock: [{ name: "Neon", count: 10 }] });
    const st = await new Store(memoryBackend({})).load(); st.lists.tanks = [T]; st.lists.log = []; await st.saveList("tanks"); await st.saveList("log");
    let r = await FishLogic.runScript(st, "fish_log", { tank: "big", type: "added", what: "cardinal tetra", count: 4, as_new: true }); assert.ok(r.ok);
    const P1 = (x) => P(x.description);
    assert.ok(P1(st.lists.tanks[0]).livestock.some((x) => x.name === "Cardinal Tetra"), "the row it made");
    const id = P1(st.lists.log[0]).id;
    r = await FishLogic.runScript(st, "fish_edit", { id, changes: { what: "green neon" }, into: "rename" }); assert.ok(r.ok, J(r));
    assert.strictEqual(P1(st.lists.log[0]).what, "Green Neon"); assert.ok(P1(st.lists.tanks[0]).livestock.some((x) => x.name === "Green Neon"));
    r = await FishLogic.runScript(st, "fish_tank_update", { tank: "big", changes: { livestock: [{ name: "neon", count: 10 }, { name: "green neon", count: 4 }] } }); assert.ok(r.ok, J(r));
    assert.deepStrictEqual(P1(st.lists.tanks[0]).livestock.map((x) => x.name), ["Neon", "Green Neon"]);
  }
  assert.ok(/test118/.test(read("AGENTS.md")));
  console.log("test118 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
