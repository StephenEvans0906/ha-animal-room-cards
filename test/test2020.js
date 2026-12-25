// Cause Of Loss (test2020): Log Something's Loss has optional Cause chips (Disease, Old Age, Jumped, Water Quality,
// Aggression, New Arrival, Unknown, Other): one tap picks, a second tap clears, none is needed. The entry keeps `cause`,
// Recent and the summary say it, Edit Entry has a Cause select (Not Set for older losses), and a Dead On Arrival loss is
// a New Arrival. An older loss with no cause still shows and edits as before.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot(); await seed(h);
  const { R, RA, card } = h;
  const tank = () => card()._model().tanks.find((t) => t.name === "Black Rose");
  const losses = () => h.recs("log").filter((x) => x.d.type === "loss");
  const form = async (ev) => { Object.assign(card()._state, { open: tank().uid, ttab: "log", modal: null, logSheet: false, ev }); card()._skipIds = null; await h.render(); };
  await form("loss");
  const chips = RA("[data-lcause]");
  assert.deepStrictEqual(chips.map((b) => b.textContent), ["Disease", "Old Age", "Jumped", "Water Quality", "Aggression", "New Arrival", "Unknown", "Other"], "the cause chips");
  assert.ok(/Cause \(Optional\)/.test(R("#lcausel").textContent), "labelled optional");
  assert.ok(chips.every((b) => b.getAttribute("aria-pressed") === "false"), "none picked at first");
  // no cause: logs as before
  R("#f_count").value = "1"; await h.tap("#logbtn", 250);
  let e = losses().slice(-1)[0];
  assert.ok(e && e.d.cause == null, `no cause needed: ${e && e.description}`);
  assert.ok(/^✅ Logged: .*Loss/.test(h.toast()), `toast: ${h.toast()}`);
  // a cause: one tap picks, another chip replaces it, a second tap clears, then pick Jumped
  await form("loss");
  await h.tap('[data-lcause="disease"]'); assert.strictEqual(R('[data-lcause="disease"]').getAttribute("aria-pressed"), "true");
  await h.tap('[data-lcause="age"]'); assert.strictEqual(R('[data-lcause="disease"]').getAttribute("aria-pressed"), "false"); assert.strictEqual(R('[data-lcause="age"]').getAttribute("aria-pressed"), "true");
  await h.tap('[data-lcause="age"]'); assert.ok(RA("[data-lcause]").every((b) => b.getAttribute("aria-pressed") === "false"), "a second tap clears");
  await h.tap('[data-lcause="jumped"]');
  R("#f_count").value = "2"; R("#fnote").value = "Lid gap"; await h.tap("#logbtn", 250);
  e = losses().slice(-1)[0];
  assert.strictEqual(e.d.cause, "jumped", `cause saved: ${e.description}`);
  assert.ok(/ · Jumped$/.test(e.summary), `summary: ${e.summary}`);
  assert.ok(/Jumped/.test(h.toast()), `toast says it: ${h.toast()}`);
  assert.strictEqual(card()._state.lossCause, null, "the chips start clean after a log");
  await form("loss");
  assert.ok(RA("[data-lcause]").every((b) => b.getAttribute("aria-pressed") === "false"), "clean form");
  assert.ok(h.sq(R("#tp-log").textContent).includes("Loss · Ember Tetras · 2 · Jumped"), "Recent: · Jumped");
  // Edit Entry: a Cause select
  const f = card()._editFields(e.d).map((x) => x[0]); assert.ok(f.includes("cause"), `edit fields: ${f}`);
  const opts = card()._editOptions("cause", e.d).map((x) => x[1]); assert.strictEqual(JSON.stringify(opts.slice(0, 2)), JSON.stringify(["Not Set", "Disease"]));
  const old = losses()[0];
  Object.assign(card()._state, { editLog: old.uid, editLogEid: "todo.fish_log" }); await h.render();
  assert.strictEqual(R("#le_cause").value, "", "an older loss shows Not Set");
  R("#le_cause").value = "age"; await h.tap("#lesave", 300);
  const old2 = losses().find((x) => x.d.id === old.d.id);
  assert.strictEqual(old2.d.cause, "age", `edited: ${old2.description}`);
  assert.ok(/✅ Saved/.test(h.toast()), h.toast());
  assert.strictEqual(tank().livestock.find((x) => x.name === "Ember Tetras").count, 9, "counts unchanged by a cause edit (12 - 1 - 2)");
  // a Move Out is not a loss: no Cause in Edit Entry
  assert.ok(!card()._editFields({ type: "loss", move: "out" }).some((x) => x[0] === "cause"), "no cause on a move");
  // an older loss with no cause shows as before (no extra words)
  assert.ok(!/Not Set/.test(card()._formatLog({ _d: { type: "loss", date: "2026-12-01", what: "Neon", count: 1 } }, { hideTank: true })));
  // Dead On Arrival: logged as a New Arrival
  assert.ok(/note: "Dead On Arrival", extra: \{ orderId: d\.id, cause: "new" \}/.test(require("fs").readFileSync(require("path").join(__dirname, "../cards/animal-room-cards.js"), "utf8")), "DOA is New Arrival");
  console.log("test2020 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
