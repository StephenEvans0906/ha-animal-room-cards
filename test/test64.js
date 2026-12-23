// Popups and the phone Back button: one history entry per open popup, Back closes the top layer, ✕ pops the entry.
const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only", url: "https://ha.local/dashboard-reptiles/0" });
const w = dom.window;
w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/animal-room-cards.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/reptile-room-card.js"), "utf8"));
const J = JSON.stringify;
const data = {
  "todo.reptiles": [{ uid: "u2", summary: "Jennie's Ball Python", description: J({ id: "bp_jennie", feedDays: 28 }) }],
  "todo.reptile_log": [], "todo.reptile_freezer": [], "todo.reptile_briefing": [],
};
const hass = { states: {}, connection: { subscribeMessage: (cb, msg) => { setTimeout(() => cb({ items: data[msg.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async () => ({ response: { ok: true } }) }, callService: async () => ({ response: { ok: true } }) };
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const marked = () => !!(w.history.state && w.history.state.arcPopup);
const back = async () => { w.history.back(); await tick(); };
(async () => {
  const startLen = w.history.length, startUrl = w.location.href;
  const R = w.document.createElement("reptile-room-card"); R.setConfig({}); w.document.body.appendChild(R); R.hass = hass;
  await tick();
  const r = R.shadowRoot;
  assert.ok(!marked() && !r.getElementById("ov"), "no popup, no marker");
  // 1. opening a popup pushes exactly one entry, same URL
  r.querySelector("[data-open='u2']").click(); await tick();
  assert.ok(r.getElementById("ov"), "popup open");
  assert.strictEqual(w.history.length, startLen + 1, "one entry pushed");
  assert.ok(marked(), "marker on the entry"); assert.strictEqual(w.location.href, startUrl, "URL unchanged");
  // re-rendering does not push again
  R._render(); R._render(); assert.strictEqual(w.history.length, startLen + 1);
  // 2. Back closes it, the page stays
  await back();
  assert.ok(!r.getElementById("ov"), "Back closed the popup"); assert.ok(!marked()); assert.strictEqual(w.location.href, startUrl);
  assert.strictEqual(R._state.open, null);
  // 3. layers: edit form -> Back returns to the animal popup (still open), second Back closes it
  r.querySelector("[data-open='u2']").click(); await tick();
  r.getElementById("editbtn").click(); await tick();
  assert.ok(R._state.editing, "editing layer");
  // the Reptile card's ✕ leaves everything; give this card the Fish card's layered ✕ so Back's layering is covered
  R._closeTo = function () { if (this._state.editing) { this._state.editing = null; this._render(); return true; } return false; };
  await back();
  assert.ok(!R._state.editing && R._state.open === "u2" && r.getElementById("ov"), "first Back only closes the edit layer");
  assert.ok(marked(), "entry put back for the layer underneath");
  await back();
  assert.ok(!r.getElementById("ov") && R._state.open == null, "second Back closes the popup");
  delete R._closeTo;
  // 4. Back leaves unrelated state alone
  R._state.somethingElse = 7;
  r.querySelector("[data-open='u2']").click(); await tick(); await back();
  assert.strictEqual(R._state.somethingElse, 7);
  // 5. ✕ pops the entry so no second Back is needed
  const len0 = w.history.length;
  r.querySelector("[data-open='u2']").click(); await tick();
  r.getElementById("close").click(); await tick();
  assert.ok(!r.getElementById("ov") && !marked(), "✕ closed it and removed the marker");
  assert.ok(w.history.length <= len0 + 1, "no extra entry left to step back through");
  // a later popstate (nothing open) does nothing
  w.dispatchEvent(new w.PopStateEvent("popstate")); assert.ok(!r.getElementById("ov"));
  // 6. unsaved-edit guard: Back refuses, popup stays, entry is back
  const guarded = { n: 0 };
  R._backdropClose = () => { guarded.n++; return false; };
  r.querySelector("[data-open='u2']").click(); await tick();
  await back();
  assert.strictEqual(guarded.n, 1, "guard asked once");
  assert.ok(r.getElementById("ov") && R._state.open === "u2", "popup stays open");
  assert.ok(marked(), "marker re-pushed so the next Back is guarded again");
  delete R._backdropClose;
  await back();
  assert.ok(!r.getElementById("ov"), "Back works once the guard allows it");
  // 7. ?animal= link opens a popup with the marker, URL cleaned
  w.history.pushState(null, "", "/dashboard-reptiles/0?animal=loki"); w.dispatchEvent(new w.CustomEvent("location-changed")); await tick();
  assert.ok(r.getElementById("ov") && marked(), "link popup has the marker");
  assert.strictEqual(w.location.search, "");
  await back(); assert.ok(!r.getElementById("ov"));
  // 8. the Android app flag adds no entries
  w.ARC.appBack = true;
  const len1 = w.history.length;
  r.querySelector("[data-open='u2']").click(); await tick();
  assert.strictEqual(w.history.length, len1, "app mode: no history entry"); assert.ok(!marked());
  r.getElementById("close").click(); w.ARC.appBack = false;
  // 9. disconnect removes the listener
  R.remove(); await tick();
  assert.strictEqual(R._arcPushed, false);
  console.log("test64 ok");
})().catch((e) => { console.error(e); process.exit(1); });
