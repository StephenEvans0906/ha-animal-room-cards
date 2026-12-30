// Big text: quick tiles keep their places and + Log keeps off the values (test5932; s-shrimp at 200% text, low vision, and
// s-betta, Dec 30 2026: the tank page's tiles moved about between visits as jobs came due and counts changed, so they
// couldn't be found by place; the floating "+ Log" covered card values and tank-row statuses).
//  1. Siphon's tank page tiles are always Water Change, Fed, Test, Top Off, Dose…, whatever is due or logged most
//  2. Corkbark's animal page tiles keep one order too (Rule 0)
//  3. at 150% text or more the shared kit marks the page (data-k-bigtext): + Log shows only its icon (Siphon, Corkbark and
//     Leaflitter, one CSS rule in apps/shared/appkit.js), and Siphon's tank page has none (its tiles and Log tab do that)
const assert = require("assert");
const { rig, tank, J } = require("./r6s-rig.js");
(async () => {
  const day = (n) => { const d = new Date("2026-12-20T12:00:00"); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
  const log = (id, d) => ({ uid: `l-${Math.random().toString(36).slice(2)}`, summary: d.type, status: "needs_action", description: J({ v: 1, updated: 1, tankId: id, ...d }) });
  const T = [tank("u-a", "Calm", { feedDays: 1, testDays: 30, topDays: 30, dimL: 20, dimW: 10 }), tank("u-b", "Busy", { feedDays: 1, testDays: 1, topDays: 1, dimL: 20, dimW: 10 })];
  // Busy: fed today, test and top off overdue, and a long history of top offs and tests (the old order put those first)
  const L = [log("b", { type: "feed", date: day(0), sortKey: 1 }), ...Array.from({ length: 8 }, (_, i) => log("b", { type: "topoff", gal: 1, date: day(10 + i), sortKey: 10 + i })), ...Array.from({ length: 6 }, (_, i) => log("b", { type: "test", p_ph: 7, date: day(20 + i), sortKey: 30 + i })),
    log("a", { type: "wc", pct: 30, date: day(1), sortKey: 50 })];
  const R = await rig({ "fishroom/tanks.json": J(T), "fishroom/log.json": J(L) }, true), h = R.h, c = R.c;
  const tiles = async (uid) => { Object.assign(c()._state, { open: uid, modal: null, ttab: "overview" }); await h.render(); return h.RA(".tpage > .k-pills > *, .tpage .k-q6 > *").map((b) => h.sq(b.textContent)); };
  const calm = await tiles("u-a"), busy = await tiles("u-b");
  assert.ok(calm.length >= 4, J(calm));
  assert.deepStrictEqual(calm.slice(0, 4), ["Water Change", "Fed", "Test", "Top Off"], `Calm: the card's order (${J(calm)})`);
  assert.deepStrictEqual(busy.slice(0, 4), calm.slice(0, 4), `Busy (test and top off due, most logged): the same places (${J(busy)})`);
  console.log("ok - Siphon: the tank page's tiles keep one order");
  // 3. big text (Siphon)
  const host = c(), fab = () => h.R("#tpfab");
  assert.ok(!host.hasAttribute("data-k-bigtext"), "normal text: not marked");
  host.style.fontSize = "32px"; await h.render();
  assert.ok(host.hasAttribute("data-k-bigtext"), "200% text: the card is marked");
  const css = [...h.root().querySelectorAll("style")].map((s) => s.textContent).join("\n") + [...(h.root().adoptedStyleSheets || [])].map((s) => [...s.cssRules].map((r) => r.cssText).join("\n")).join("\n");
  assert.ok(/:host\(\[data-k-bigtext\]\) \.xfab \.xl \{ display: none; \}/.test(css), "Siphon: + Log's word is hidden at big text");
  assert.ok(/:host\(\[data-k-bigtext\]\) \.xfab\.tpx \{ display: none; \}/.test(css), "Siphon: the tank page's + Log is off at big text");
  assert.ok(fab() && fab().classList.contains("tpx"), "(the tank page's + Log is the .tpx one)");
  host.style.fontSize = ""; await h.render();
  assert.ok(!host.hasAttribute("data-k-bigtext"), "back to normal text: unmarked");
  const kit = require("fs").readFileSync(require("path").join(__dirname, "../apps/shared/appkit.js"), "utf8");
  assert.ok(/\[data-k-bigtext\] \.k-fab \.k-fab-l, :host\(\[data-k-bigtext\]\) \.k-fab \.k-fab-l \{ display: none; \}/.test(kit), "the kit hides + Log's word at big text (Corkbark, Leaflitter)");
  console.log("ok - Siphon: big text marks the card, + Log is its icon and off the tank page");
  // 2 and 3: Corkbark
  {
    const { boot } = require("./reptile-app-rig.js");
    const k = await boot();
    await k.addAnimal("Noodle", {});
    const a = Object.values(k.R.model.byId).find((x) => x.name === "Noodle");
    const order = async () => { await k.click('[data-act="tab"][data-t="animals"]'); await k.click(`[data-act="animal"][data-id="${a.id}"]`); return k.$$(".qgrid > *").map((b) => b.textContent.replace(/\s+/g, " ").trim()); };
    const before = await order();
    // a few notes and a care entry logged: the old order moved the most-logged job forward
    // (through More: with no photo yet, Add A Photo holds the last tile and Note is under More; test1322)
    for (let i = 0; i < 4; i++) { await k.click('.qgrid [data-act="log"][data-kind="more"]'); await k.click('#sheethost [data-act="pickk"][data-v="note"]'); k.fill("f_note", `note ${i}`); await k.click('[data-act="save"]'); }
    assert.strictEqual(k.R.model.byId[a.id].logs.filter((l) => l.d.type === "note").length, 4, "four notes logged");
    const after = await order();
    assert.ok(before.length >= 3, JSON.stringify(before));
    assert.deepStrictEqual(after, before, `Corkbark: the animal page's tiles keep their places (${JSON.stringify(before)} → ${JSON.stringify(after)})`);
    // big text: the page is marked by the kit
    k.w.document.documentElement.style.fontSize = "32px"; k.w.APPKIT.bigText(k.w.document.documentElement);
    assert.ok(k.w.document.documentElement.hasAttribute("data-k-bigtext"), "Corkbark: 200% text marks the page");
    console.log("ok - Corkbark: the tiles keep one order; big text marks the page");
  }
  console.log("test5932 passed");
  process.exit(0);
})().catch((e) => { console.log("FAIL", e && e.stack || e); process.exit(1); });
