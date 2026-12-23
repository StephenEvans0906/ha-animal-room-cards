// Isopod Phase I7 (test256): 🔍 Search over bins and the log with edit / delete from the results (✕ on a bin opened from a
// result goes back to the search), Show More on Recent, the colony size chart from counts, photos (bin banner + tile
// thumbnail + an entry's photo, keyed by the bin's id so a rename keeps them; deleting an entry deletes its photos), and the
// model cached between renders.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only", url: "https://localhost/" });
const w = dom.window;
const RealDate = w.Date, t0 = RealDate.now(), fixed = Date.parse("2026-12-22T19:00:00Z");
w.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(fixed + RealDate.now() - t0); } static now() { return fixed + RealDate.now() - t0; } };
w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../app/www/isopodlogic.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/isopod-room-card.js"), "utf8"));
// IndexedDB isn't in jsdom: the photo store is replaced by an in-memory one with the same calls (as test207 does), but it
// refuses keys the real store refuses
const realValid = w.ARC.photos.validKey;
const mem = []; let nid = 1;
Object.assign(w.ARC.photos, {
  available: () => true,
  list: async (k) => mem.filter((x) => x.key === k).sort((a, b) => b.at - a.at),
  add: async (k, data) => { if (!realValid(k)) throw new Error("that photo has nowhere to go"); mem.push({ id: nid++, key: k, data, at: nid }); },
  resize: async () => "data:image/png;base64,iVBORw0KGgo=",
  remove: async (id) => { const i = mem.findIndex((x) => x.id === id); if (i >= 0) mem.splice(i, 1); },
  removeMany: async (ids) => { ids.forEach((id) => { const i = mem.findIndex((x) => x.id === id); if (i >= 0) mem.splice(i, 1); }); return ids.length; },
});
const J = JSON.stringify;
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const sq = (t) => String(t || "").replace(/\s+/g, " ").trim();
const evs = [];
for (let i = 1; i <= 20; i++) evs.push({ uid: `l${i}`, summary: `Dec ${i} · Rubber Ducky · Note · day ${i}`, status: "needs_action", description: J({ type: "event", id: `e${i}`, date: `2026-12-${String(i).padStart(2, "0")}`, sortKey: i, species: "Rubber Ducky", event: "Note", note: `day ${i}` }) });
evs.push({ uid: "c1", summary: "Nov 1 · Rubber Ducky · Count Update 10", status: "needs_action", description: J({ type: "event", id: "c1", date: "2026-11-01", sortKey: 0.1, species: "Rubber Ducky", event: "Count Update", qty: "10" }) });
evs.push({ uid: "c2", summary: "Dec 1 · Rubber Ducky · Count Update 40", status: "needs_action", description: J({ type: "event", id: "c2", date: "2026-12-01", sortKey: 0.5, species: "Rubber Ducky", event: "Count Update", qty: "40" }) });
evs.push({ uid: "z1", summary: "Dec 3 · Zebra · Mold / Mites · springtails everywhere", status: "needs_action", description: J({ type: "event", id: "z1", date: "2026-12-03", sortKey: 3, species: "Zebra", event: "Mold / Mites", note: "springtails everywhere" }) });
const data = {
  "todo.isopods": [
    { uid: "b1", summary: "Rubber Ducky", status: "needs_action", description: J({ id: "bin-rd", count: 40, care: { name: "Cubaris sp." } }) },
    { uid: "b2", summary: "Zebra", status: "needs_action", description: J({ care: {}, notes: "from the expo" }) },
  ],
  "todo.isopod_log": evs, "todo.isopod_notes": [],
};

(async () => {
  const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c);
  const toasts = []; c.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  c.hass = { states: {}, connection: {
    subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: data[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); },
    sendMessagePromise: async (m) => (m.service === "get_items" ? { response: { [m.target.entity_id]: { items: data[m.target.entity_id] } } } : { response: { ok: true, summary: "ok" } }) },
    callService: async (dm, sv, d) => { const l = data[d.entity_id]; if (sv === "remove_item") { const i = l.findIndex((x) => x.uid === d.item); if (i >= 0) l.splice(i, 1); } if (sv === "update_item") { const it = l.find((x) => x.uid === d.item); if (d.description) it.description = d.description; } } };
  await tick();
  const R = c.shadowRoot, $ = (id) => R.getElementById(id);

  // model cache: the same object while nothing changed
  assert.strictEqual(c._model(), c._model(), "cached");

  // 🔍 Search
  $("searchbtn").click(); await tick();
  assert.ok($("sq"), "search box");
  $("sq").value = "springtail"; $("sq").dispatchEvent(new w.Event("input", { bubbles: true })); await tick();
  let txt = sq(R.getElementById("ov").textContent);
  assert.ok(/Log \(1\)/.test(txt) && /springtails everywhere/.test(txt) && !/Bins \(/.test(txt), txt);
  $("sq").value = "EXPO"; $("sq").dispatchEvent(new w.Event("input", { bubbles: true })); await tick();
  assert.ok(/Bins \(1\)/.test(sq(R.getElementById("ov").textContent)), "a bin found by its notes, case ignored");
  // a result opens its bin; ✕ goes back to the search with the words kept
  R.querySelector('.srow[data-open="Zebra"]').click(); await tick();
  assert.ok(/Zebra/.test(sq(R.querySelector(".mtitle").textContent)));
  $("close").click(); await tick();
  assert.ok($("sq") && $("sq").value === "EXPO", "back to the search");
  // edit and delete straight from the results
  $("sq").value = "day 7"; $("sq").dispatchEvent(new w.Event("input", { bubbles: true })); await tick();
  assert.ok(R.querySelector('[data-editlog="l7"]') && R.querySelector('[data-del="l7"]'), "✏️ / ✕ on a result");
  R.querySelector('[data-del="l7"]').click(); await tick(); R.querySelector('[data-del="l7"]').click(); await tick(80);
  assert.ok(!data["todo.isopod_log"].some((x) => x.uid === "l7"), "deleted from the results");
  $("sq").value = "zzz"; $("sq").dispatchEvent(new w.Event("input", { bubbles: true })); await tick();
  assert.ok(/Nothing Found For “zzz”/.test(sq(R.getElementById("ov").textContent)));
  $("close").click(); await tick();

  // Show More on Recent, the colony size chart
  [...R.querySelectorAll(".tile")].find((t) => t.dataset.open === "Rubber Ducky").click(); await tick();
  const lines = () => R.querySelectorAll("#ov .logline").length;
  assert.strictEqual(lines(), 12, "12 at first");
  assert.ok(/Showing The Newest 12 Of 21/.test(sq(R.getElementById("ov").textContent)));
  $("recentmore").click(); await tick();
  assert.strictEqual(lines(), 21);
  assert.ok(R.querySelector("svg.grow") && /10 → 40 Since Nov 1/.test(sq(R.getElementById("ov").textContent)), "colony size chart");

  // photos: the bin's banner and tile, keyed by its id; an entry's photo; deleting the entry deletes it
  await c._phSave(c._binKey(c._model().bins.find((b) => b.summary === "Rubber Ducky")), {}); await tick(60);
  assert.strictEqual(mem[0].key, "tank:iso-bin-rd"); assert.ok(realValid(mem[0].key));
  assert.ok(R.querySelector('.phbanner[data-thumb="tank:iso-bin-rd"] img'), "banner");
  const ek = c._entryKey(JSON.parse(evs.find((x) => x.uid === "l20").description));
  assert.strictEqual(ek, "row:iso-bin-rd:e20"); assert.ok(realValid(ek));
  assert.ok(R.querySelector(`.phbtn[data-photo="${ek}"]`), "📷 on an entry");
  await c._phSave(ek, {}); await tick(60);
  R.querySelector('[data-del="l20"]').click(); await tick(); R.querySelector('[data-del="l20"]').click(); await tick(120);
  assert.ok(!mem.some((x) => x.key === ek), "the entry's photo went with it");
  assert.ok(/Its Photo Deleted Too/.test(toasts[toasts.length - 1]), toasts[toasts.length - 1]);
  $("close").click(); await tick();
  assert.ok(R.querySelector('.tile [data-thumb="tank:iso-bin-rd"] img'), "tile thumbnail");
  // a bin without an id gets one before its first photo
  [...R.querySelectorAll(".tile")].find((t) => t.dataset.open === "Zebra").click(); await tick();
  const realPick = c._phPick; let picked = ""; c._phPick = (k) => { picked = k; };
  $("binphoto").click(); await tick(60);
  const zid = JSON.parse(data["todo.isopods"][1].description).id;
  assert.ok(zid && picked === `tank:iso-${zid}` && realValid(picked), picked);
  c._phPick = realPick;
  console.log("test256 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
