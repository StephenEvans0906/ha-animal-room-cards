// Edit Entry giving an Added / Count another animal (test113): the African River bichir. A voice Added of "Delhezi" (no fx,
// it made that row) edited to "Endlicher's Bichir" used to be moved onto "Bichir (Fettuccine)" (the voice rule: the
// names share "bichir"), leaving Delhezi at 0. Now the Row picker (FishLogic.editRowInfo, the rule fish_edit follows)
// defaults to renaming the row the entry made (same id), else a new row; an existing row only when picked (or named
// exactly); a row the entry made that is left empty goes; the toast says what happened.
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
  w.FishLogic = FishLogic;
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

const BI = "Bichir (Fettuccine)", DZ = "Delhezi (Polypterus delhezi)", EB = "Endlicher's Bichir";
const tank = (ls) => rec("African River", { id: "af", name: "African River", group: "Fish", wcDays: 0, livestock: ls, equipmentList: [] });
const voice = (x = {}) => rec("2026-12-13 · African River · Added · Delhezi (Polypterus delhezi) · 1", { id: "ha-1", type: "added", date: "2026-12-13", tankId: "af", what: DZ, count: 1, source: "ha", ts: 1, ...x });
const LS = () => [{ name: BI, count: 1, base: { rid: "r-af-bichirfettuccine", n: 1, ids: [], own: [] } }, { name: DZ, count: 1 }];
const rows = (h) => P(h.st.lists.tanks[0].description).livestock.map((x) => [x.name, x.count]);
const rid = (h, n) => (P(h.st.lists.tanks[0].description).livestock.find((x) => x.name === n) || {}).base?.rid;
const entry = (h) => P(h.st.lists.log.find((x) => P(x.description).id === "ha-1").description);
const pick = (h) => { const el = h.$("le_into"); return el && !el.closest("label").hidden ? { v: el.value, opts: [...el.options].map((o) => o.textContent) } : null; };
const openEdit = async (h) => {
  if (!h.$("ov")) { h.R.querySelector("[data-open]").click(); await tick(); }
  h.R.querySelector('[data-editlog="u-ha-1"]').click(); await tick();
};
const typeWhat = (h, v) => h.set("le_what", v, "input");
const save = async (h) => { h.$("lesave").click(); await tick(200); };

(async () => {
  // the owner's case, default: the row is renamed (keeps its id); Fettuccine untouched
  {
    const h = await boot({ tanks: [tank(LS())], log: [voice()] });
    await openEdit(h);
    assert.strictEqual(pick(h), null, "no Row picker until What or Tank changes");
    typeWhat(h, EB);
    assert.deepStrictEqual(pick(h), { v: "rename", opts: [`Rename This Row To ${EB}`, `New Row: ${EB}`, `Keep On ${DZ}`, `Add To ${BI}`] });
    typeWhat(h, DZ); assert.strictEqual(pick(h), null, "back to the old name: hidden");
    typeWhat(h, EB);
    await save(h);
    assert.ok(h.last().endsWith(`· Renamed Row ${DZ} → ${EB}`), h.last());
    assert.deepStrictEqual(rows(h), [[BI, 1], [EB, 1]]);
    assert.strictEqual(rid(h, EB), "r-af-delhezipolypterusdelhezi", "same row id (photos stay)");
    assert.deepStrictEqual([entry(h).what, entry(h).rid, entry(h).into], [EB, "r-af-delhezipolypterusdelhezi", undefined], "Row is not saved on the entry");
  }
  // picked by hand: onto Fettuccine; the emptied Delhezi row (made only by this entry) goes
  {
    const h = await boot({ tanks: [tank(LS())], log: [voice()] });
    await openEdit(h); typeWhat(h, EB); h.set("le_into", BI, "change");
    await save(h);
    assert.ok(h.last().includes(`· Moved 1 From ${DZ} To ${BI} · ${DZ} Row Removed`), h.last());
    assert.ok(h.last().includes(`${BI} Now 2`), h.last());
    assert.deepStrictEqual(rows(h), [[BI, 2]]);
  }
  // New Row: a separate row, the empty one goes
  {
    const h = await boot({ tanks: [tank(LS())], log: [voice()] });
    await openEdit(h); typeWhat(h, EB); h.set("le_into", "new", "change"); await save(h);
    assert.ok(h.last().includes(`· Moved 1 From ${DZ} To New Row ${EB} · ${DZ} Row Removed`), h.last());
    assert.deepStrictEqual(rows(h), [[BI, 1], [EB, 1]]);
    assert.notStrictEqual(rid(h, EB), "r-af-delhezipolypterusdelhezi");
  }
  // an entry the app logged (fx.made): renamed by default too
  {
    const ls = [{ name: BI, count: 1, base: { rid: "r-af-bichirfettuccine", n: 1, ids: [], own: [] } }, { name: DZ, count: 1, base: { rid: "r-af-delhezi", n: null, ids: [], made: true } }];
    const h = await boot({ tanks: [tank(ls)], log: [voice({ source: "app", rid: "r-af-delhezi", row: DZ, fx: { tank: "af", row: DZ, to: 1, made: true } })] });
    await openEdit(h); typeWhat(h, EB); assert.strictEqual(pick(h).v, "rename"); await save(h);
    assert.deepStrictEqual(rows(h), [[BI, 1], [EB, 1]]); assert.strictEqual(rid(h, EB), "r-af-delhezi");
  }
  // an Added onto a row that was there (not made by it): New Row by default, never the similar-named row
  {
    const ls = [{ name: "Neon Tetra", count: 10 }, { name: "Ember Tetra", count: 6 }];
    const l = rec("x", { id: "ha-1", type: "added", date: "2026-12-13", tankId: "af", what: "Neon Tetra", count: 2, source: "app", ts: 1, row: "Neon Tetra", fx: { tank: "af", row: "Neon Tetra", from: 8, to: 10 } });
    const h = await boot({ tanks: [tank(ls)], log: [l] });
    await openEdit(h); typeWhat(h, "Green Neon");
    assert.deepStrictEqual(pick(h), { v: "new", opts: ["New Row: Green Neon", "Keep On Neon Tetra", "Add To Ember Tetra"] }, "no rename for a row it didn't make");
    typeWhat(h, "ember tetra"); assert.strictEqual(pick(h).v, "Ember Tetra", "its exact name (any case) picks that row");
    await save(h);
    assert.deepStrictEqual(rows(h), [["Neon Tetra", 8], ["Ember Tetra", 8]]);
    assert.ok(h.last().includes("· Moved 2 From Neon Tetra To Ember Tetra"), h.last());
  }
  // an old voice entry whose row has other entries is not "made" by it: no rename offered
  {
    const h = await boot({ tanks: [tank(LS())], log: [voice(), rec("y", { id: "ha-2", type: "loss", date: "2026-12-14", tankId: "af", what: DZ, count: 0, source: "ha", ts: 2 })] });
    await openEdit(h); typeWhat(h, EB); assert.strictEqual(pick(h).v, "new");
  }
  // the scripts' own default (no Row sent: voice, older builds) is the same; a Row that isn't there is refused
  {
    const lists = { tanks: [tank(LS())], log: [voice()], supplies: [], deleted: [] };
    const r = FishLogic.fishEdit(lists, { id: "ha-1", changes: { what: EB } }, { now: 2e12 });
    assert.strictEqual(r.result.did, `Renamed Row ${DZ} → ${EB}`);
    const r2 = FishLogic.fishEdit(lists, { id: "ha-1", changes: { what: EB }, into: "Guppies" }, { now: 2e12 });
    assert.strictEqual(r2.result.ok, false); assert.strictEqual(r2.result.error, "⚠️ No Guppies Row To Add To");
  }
  assert.ok(/test113/.test(read("AGENTS.md")));
  console.log("test113 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
