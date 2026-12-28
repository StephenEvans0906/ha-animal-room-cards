// test3605 (R11 finding 14): with the shared look kit, a log row's ✕ comes back as the kit's line icon with its name after
// "Tap Again To Delete" times out (5 seconds), exactly as a redraw draws it; and the "⚠️ Can't Show This One" row (an entry
// that fails to draw) has a ✕ with a name ("Delete This Entry"), since the kit's icon is hidden from screen readers.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot(); await seed(h); await h.render(); await h.tick(150);
  await h.tap(h.$("nav_log"), 200);
  const uid = h.R("[data-del]").dataset.del, b = () => h.R(`[data-del="${uid}"]`);
  const face = () => ({ svg: !!b().querySelector("svg"), text: h.sq(b().textContent), cls: b().className.split(/\s+/).filter((c) => c !== "on").sort().join(" "), name: b().getAttribute("aria-label") });
  const drawn = face();
  assert.ok(drawn.svg && /^Delete /.test(drawn.name), `drawn: the kit's ✕ icon, named (${JSON.stringify(drawn)})`);
  b().click(); await h.tick(100);
  assert.ok(/Tap Again To Delete/.test(b().textContent) && /^Tap Again To Delete /.test(b().getAttribute("aria-label")), "one tap: Tap Again To Delete");
  await h.tick(5300);
  const after = face();
  assert.deepStrictEqual(after, drawn, `5 seconds later: as it was drawn (${JSON.stringify(after)})`);
  h.card()._render(); await h.tick(100);
  assert.deepStrictEqual(face(), drawn, "and as a redraw draws it");
  // the row for an entry that can't be drawn
  const c = h.card(), real = c._formatLog;
  c._formatLog = () => { throw new Error("odd entry"); };
  const div = h.w.document.createElement("div");
  div.innerHTML = c._logList("todo.fish_log", [{ uid: "bad1", summary: "Odd", description: "{}", _d: {} }]);
  c._formatLog = real;
  const x = div.querySelector('[data-del="bad1"]');
  assert.ok(div.textContent.includes("Can't Show This One") && x, "the Can't Show This One row has its ✕");
  h.w.APPKIT.kitify(div);
  assert.ok(x.querySelector("svg") && x.getAttribute("aria-label") === "Delete This Entry", `its ✕ has a name with the kit (${x.getAttribute("aria-label")})`);
  console.log("test3605 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
