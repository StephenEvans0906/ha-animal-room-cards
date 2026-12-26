// R5 copy: the same steps, but each phone keeps its own sync memory (fishroom/sync-state.json) between syncs, as a real phone does.
// The D1 original dropped it with keep(), so every sync ran with no last-sync base and the 3-way field join could not work.
// DATA repro (Leaflitter, owner-only HA sync): phone 1 sets a bin's Line in Edit Bin; phone 2 (or the dashboard card) edits
// the same bin's Notes in Edit Bin a few minutes later. After the sync the Line, Generation and Selected For are gone:
// Leaflitter's sync keeps the newer bin record whole (roomlink.js leaflitter.sync mergeTanks: null), Siphon joins tanks field by field.
//   REPO=<checkout> node leaf-sync-line.js
const path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r5wA");
const NB = require(path.join(REPO, "test/iso-boot.js"));
const FS = require(path.join(REPO, "app/www/store.js")), SY = require(path.join(REPO, "app/www/sync.js")), RL = require(path.join(REPO, "apps/shared/roomlink.js"));
const J = JSON.stringify, P = JSON.parse, tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));
function fakeConn() { const L = { "todo.isopods": [], "todo.isopod_log": [], "todo.isopod_supplies": [], "todo.isopod_deleted": [] }; let n = 0;
  return { L, async call(m) { if (m.type === "todo/item/list") return { items: (L[m.entity_id] || []).map((x) => ({ ...x })) }; const l = L[m.target.entity_id], d = m.service_data;
    if (m.service === "add_item") l.push({ uid: `ha${++n}`, summary: d.item, status: "needs_action", description: d.description || "" });
    else if (m.service === "remove_item") { for (const u of [].concat(d.item)) { const i = l.findIndex((x) => x.uid === u); if (i >= 0) l.splice(i, 1); } }
    else { const i = l.findIndex((x) => x.uid === d.item); const it = { ...l[i] }; if (d.rename != null) it.summary = d.rename; if (d.description != null) it.description = d.description; if (d.status) it.status = d.status; l[i] = it; } return null; } }; }
async function sync(files, conn) { const E = SY.make(RL.APPS.leaflitter.sync); const mem = {}; for (const [k, v] of Object.entries(files)) if (k.startsWith("fishroom/")) mem[k.slice(9)] = v; const store = await new FS.Store(FS.memoryBackend(mem)).load(); const r = await E.runSync({ conn, store, review: false }); for (const [k, v] of Object.entries(mem)) files[`fishroom/${k}`] = v; return r.status; }
const keep = (f) => Object.fromEntries(Object.entries(f).filter(([k]) => k.startsWith("fishroom/") && !/before-/.test(k)));
const bin = (f, n) => P(P(f["fishroom/tanks.json"]).find((x) => x.summary === n).description);
(async () => {
  const conn = fakeConn();
  const a = await NB.boot();
  await a.card._script("isopod_add", { species: "Dairy Cow #1", count: "60" }); await tick(80);
  let f1 = keep(a.files), f2 = {};
  await sync(f1, conn); await sync(f2, conn);
  // phone 1: Edit Bin -> Line A, F2, Selected For High White (the form's own save)
  const p1 = await NB.boot({ files: { ...f1 } });
  await p1.click('[data-open="Dairy Cow #1"]');
  const ed = p1.$$("button").find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn"); await p1.click(ed, 80);
  p1.type("#ed_line", "line a"); p1.type("#ed_gen", "f2"); p1.type("#ed_selFor", "High White"); await p1.click("#edsave", 200);
  f1 = keep(p1.files);
  console.log("phone 1 after Edit Bin:", J((({ line, gen, selFor }) => ({ line, gen, selFor }))(bin(f1, "Dairy Cow #1"))), "|", p1.toast());
  // phone 2, a few minutes later: Edit Bin -> Notes
  const p2 = await NB.boot({ files: { ...f2 }, now: "2026-12-24T10:05:00" });
  await p2.click('[data-open="Dairy Cow #1"]');
  const ed2 = p2.$$("button").find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn"); await p2.click(ed2, 80);
  const nt = p2.$("#ed_notes") || p2.$("#ed_note"); if (nt) p2.type(nt, "moved to the top shelf"); await p2.click("#edsave", 200);
  f2 = keep(p2.files);
  console.log("phone 2 after Edit Bin:", J({ notes: bin(f2, "Dairy Cow #1").notes }), "|", p2.toast());
  console.log("syncs:", await sync(f1, conn), await sync(f2, conn), await sync(f1, conn), await sync(f2, conn));
  const b1 = bin(f1, "Dairy Cow #1"), b2 = bin(f2, "Dairy Cow #1"), ha = P(conn.L["todo.isopods"][0].description);
  console.log("after the syncs: phone 1", J({ line: b1.line, gen: b1.gen, selFor: b1.selFor }), "| phone 2", J({ line: b2.line }), "| HA", J({ line: ha.line }), "| notes:", J([b1.notes, b2.notes, ha.notes]));
  const ok = b1.line === "Line A" && b2.line === "Line A" && b2.gen === "F2" && b1.notes === "moved to the top shelf" && b2.notes === b1.notes;
  console.log(ok ? "ok: the Line is kept" : "FAIL: phone 1's Line, Generation and Selected For are gone on both phones and in Home Assistant; only phone 2's note is kept");
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
