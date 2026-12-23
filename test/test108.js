// Log Something (test108): switching what is being logged starts the new kind clean: every box but the date is as a fresh
// form of that kind draws it, for every pair of kinds, and switching back doesn't bring old values back. The Sale and
// Purchase forms keep what's typed when their tank, category or "Not Arrived Yet" changes (it's the same entry).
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

const TANK = rec("Rack A", { id: "ra", name: "Rack A", group: "Shrimp", livestock: [{ name: "Fire Red", count: 10 }, { name: "Blue Dream", count: 4 }], doses: [{ what: "Prime" }] });

(async () => {
  const h = await boot({ tanks: [TANK] });
  [...h.R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes("Rack A")).click(); await tick();
  const kinds = [...h.$("ev").options].map((o) => o.value);
  assert.ok(kinds.length > 8 && kinds.includes("sale") && kinds.includes("count") && kinds.includes("test"), kinds.join());
  const boxes = () => [...h.R.querySelectorAll("#ov [id^='f_'], #ov #fnote")].filter((el) => ["INPUT", "SELECT", "TEXTAREA"].includes(el.tagName) && el.type !== "hidden");
  const snap = () => Object.fromEntries(boxes().map((el) => [el.id, el.type === "checkbox" ? el.checked : el.value]));
  const pick = async (k) => { h.set("ev", k); await tick(); };
  // what a fresh form of each kind looks like
  const fresh = {};
  for (const k of kinds) { await pick("note"); await pick(k); fresh[k] = snap(); }
  // fill everything in one kind, switch to another: it is exactly as fresh (only the date is kept)
  let pairs = 0;
  for (const a of kinds) {
    for (const b of kinds) {
      if (a === b) continue;
      await pick(a);
      for (const el of boxes()) {
        if (el.tagName === "SELECT") { el.value = el.options[el.options.length - 1].value; el.dispatchEvent(new h.w.Event("change", { bubbles: true })); await tick(5); }
      }
      for (const el of boxes()) {
        if (el.tagName === "SELECT") continue;
        if (el.type === "checkbox") el.checked = !el.checked; else el.value = "7";
      }
      h.$("fdate").value = "2026-12-01";
      await pick(b);
      assert.deepStrictEqual(snap(), fresh[b], `${a} → ${b}: a fresh ${b}`);
      assert.strictEqual(h.$("fdate").value, "2026-12-01", `${a} → ${b}: the date is kept`);
      pairs++;
    }
  }
  assert.strictEqual(pairs, kinds.length * (kinds.length - 1));
  // the owner's case: a sale typed, then Count, then back to Sale: nothing comes back
  await pick("sale"); h.set("f_what_sel", "Fire Red"); await tick(); h.$("f_count").value = "3"; h.$("f_price").value = "12"; h.$("f_buyer").value = "Jamie"; h.$("fnote").value = "porch";
  await pick("count"); assert.strictEqual(h.$("f_count").value, "", "Count's How Many Now is empty"); assert.strictEqual(h.$("fnote").value, "");
  await pick("sale"); assert.deepStrictEqual(snap(), fresh.sale, "no old sale values");
  h.$("close").click(); await tick();

  // the Sale and Purchase forms keep what's typed (the same entry): tank, category, Not Arrived Yet
  await h.tap("#buyopen");
  h.set("bwhat_sel", "Fire Red"); await tick(); h.$("bqty").value = "40"; h.$("bprice").value = "80"; h.$("bnote").value = "box";
  h.$("border").checked = true; h.$("border").dispatchEvent(new h.w.Event("change"));
  assert.deepStrictEqual([h.$("bqty").value, h.$("bprice").value, h.$("bnote").value], ["40", "80", "box"], "the order toggle keeps them");
  h.set("bcat", "Equipment"); await tick();
  assert.deepStrictEqual([h.$("bqty").value, h.$("bprice").value, h.$("bnote").value], ["40", "80", "box"], "a category change keeps them");
  h.$("close").click(); await tick();
  await h.tap("#saleopen"); h.$("sqty").value = "3"; h.$("sprice").value = "9"; h.$("sbuyer").value = "Sam";
  h.set("sfor", ""); await tick();
  assert.deepStrictEqual([h.$("sqty").value, h.$("sprice").value, h.$("sbuyer").value], ["3", "9", "Sam"], "a tank change keeps them");

  // Reptiles and Isopods: a new kind starts clean too
  assert.ok(/s\.ev = e\.target\.value; s\.fpick = null; this\._skipIds = \/\^\(fg\|fprey\|fpick\|fq\|fnote\)\$\//.test(read("cards/reptile-room-card.js")));
  assert.ok(/s\.ev = e\.target\.value; this\._skipIds = \/\^\(qty\|fnote\)\$\//.test(read("cards/isopod-room-card.js")));
  console.log("test108 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
