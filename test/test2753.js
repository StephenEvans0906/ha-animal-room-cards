// Leaflitter labels, trips and the Available List (Duet D6 #9, #11, #15, D7 #3, #6, #7, #10, D3 #11):
// a label's QR opens the app itself (leaflitter://colony/<id>, no internet; old https labels still open); an older bin with
// no id gets one when its label sheet opens, so it has a QR; a label for a colony removed on this phone says so; a label
// link while a form has typed text asks first (Keep Typing keeps it); the Colonies tiles say nothing is Due or Overdue on
// a trip day (Back is the first day home); the Available List never takes a price from a sale; Android backups leave out
// the sync memory.
const { boot, tick, check, done, read } = require("./iso-boot");
const J = JSON.stringify, P = JSON.parse;
(async () => {
  const bin = (name, o = {}) => ({ uid: `u-${name}`, summary: name, status: "needs_action", description: J({ added: "2026-12-01", last_care: "2026-12-01", protein: "2026-12-01", calcium: "2026-11-01", count: "60", v: 1, ...o }) });
  const a = await boot({ files: { "fishroom/tanks.json": J([bin("Rubber Ducky", { id: "bin-rd" }), bin("Zebra")]), "fishroom/log.json": "[]", "fishroom/deleted.json": J([{ uid: "d1", summary: "bin-old", status: "needs_action", description: J({ id: "bin-old", list: "bins", deleted: 1, summary: "Orange Cream", v: 1 }) }]) } });
  const L = a.w.ARC.ISOLABEL, C = a.card, s = C._state;
  // 1. the QR link
  const F = L.facts(C, C._model().bins.find((b) => b.summary === "Rubber Ducky"));
  check(F.url === "leaflitter://colony/bin-rd", `the label's QR opens the app itself (${F.url})`);
  check(L.qr(F.url).version <= 4, "and it's a small code");
  check(L.idFromUrl("https://stephenevans0906.github.io/ha-animal-room-cards/leaflitter/c/#bin-rd") === "bin-rd", "a label printed before still opens");
  // 2. a bin with no id: opening its label gives it one
  await a.tab("colonies"); await a.click('[data-open="Zebra"]');
  L.open(C, ["Zebra"]); await tick(300);
  const z = P(a.lists().tanks.find((x) => x.summary === "Zebra").description);
  check(!!z.id && a.$$(".isolbl-qr").length === 1 && !/No QR/.test(a.$("#isolblov").textContent), `the old bin got an id and its label a QR (${z.id})`);
  L.close(C); await tick(60);
  // 3. a removed colony's label
  a.w.IsoApp.openLink("leaflitter://colony/bin-old"); await tick(60);
  check(/That Label's Colony \(Orange Cream\) Was Removed From This Phone/.test(a.toast()), `a removed colony's label says so (${a.toast()})`);
  a.w.IsoApp.openLink("leaflitter://colony/bin-nope"); await tick(60);
  check(/That Label's Colony Isn't On This Phone/.test(a.toast()), "an unknown one as before");
  // 4. a label link while Edit Bin has typed notes: asked first
  await a.click('[data-open="Zebra"]');
  const ed = a.$$("button").find((x) => x.id === "editbtn" || /✏️ Edit$/.test(x.textContent.trim())); await a.click(ed, 80);
  check(s.editing === "Zebra", "Edit Bin is open");
  a.type("#ed_notes", "moved to the top shelf");
  a.w.IsoApp.openLink("leaflitter://colony/bin-rd"); await tick(80);
  const D = a.w.document;
  check(!D.getElementById("appsheet").classList.contains("hidden") && /Open Rubber Ducky\?/.test(D.getElementById("sheett").textContent) && s.editing === "Zebra", "it asks before dropping what's typed");
  const tall = (id) => { const b = D.getElementById(id); return b && /btn/.test(b.className); };
  check(tall("lkgo") && tall("lkno"), "both answers are full buttons");
  D.getElementById("lkno").click(); await tick(80);
  check(s.editing === "Zebra" && a.$("#ed_notes").value === "moved to the top shelf" && /Kept What You Typed/.test(a.toast()), `Keep Typing keeps the form (${a.toast()})`);
  a.w.IsoApp.openLink("leaflitter://colony/bin-rd"); await tick(80);
  D.getElementById("lkgo").click(); await tick(100);
  check(s.open === "Rubber Ducky" && !s.editing && /Discarded Changes/.test(a.toast()), `Open goes to the colony and says so (${a.toast()})`);
  // nothing typed: straight there
  await a.click("#close"); await a.click('[data-open="Zebra"]');
  a.w.IsoApp.openLink("leaflitter://colony/bin-rd"); await tick(80);
  check(s.open === "Rubber Ducky" && D.getElementById("appsheet").classList.contains("hidden"), "with nothing typed it opens at once");

  // 5. a trip day: the Colonies tiles say nothing is due (Thu Dec 24, trip Dec 23 – Back Dec 26)
  const sit = (o) => J({ v: 1, owner: { name: "Sam", phone: "" }, backup: { name: "", phone: "" }, vet: { name: "", phone: "" }, notes: "", itemNotes: {}, skip: [], ...o });
  const files = (o) => ({ "fishroom/tanks.json": J([bin("Rubber Ducky", { id: "bin-rd" })]), "fishroom/log.json": "[]", "fishroom/sitter.json": sit(o) });
  const t = await boot({ files: files({ from: "2026-12-23", to: "2026-12-26", away: true }) });
  await t.tab("colonies");
  const tile = () => t.$('.tile[data-open="Rubber Ducky"], .iso-app .nmb.k-row[data-open="Rubber Ducky"], .iso-app .k-pcard[data-open="Rubber Ducky"]').textContent;
  check(!/Overdue|Due|Needs Tending/.test(tile()) && /With The Sitter/.test(tile()), `a trip day: no Due or Overdue on the tile (${tile().replace(/\s+/g, " ")})`);
  const h = await boot({ files: files({ from: "2026-12-20", to: "2026-12-24", away: true }) });
  await h.tab("colonies");
  const tile2 = h.$('.tile[data-open="Rubber Ducky"], .iso-app .nmb.k-row[data-open="Rubber Ducky"], .iso-app .k-pcard[data-open="Rubber Ducky"]').textContent;
  check(/Overdue/.test(tile2) && !/With The Sitter/.test(tile2), "Back (Dec 24) is the first day home: care shows as due again");
  check(h.w.IsoRoom.awayNow("2026-12-23") && !h.w.IsoRoom.awayNow("2026-12-24"), "the trip is Leave through the day before Back");
  const day = await boot({ files: files({ from: "2026-12-24", to: "2026-12-24", away: true }) });
  check(!!day.w.IsoRoom.awayNow("2026-12-24"), "a day trip (Leave = Back) is that one day");

  // 6. the Available List: no price from a sale
  const v = await boot();
  await v.card._script("isopod_add", { species: "Rubber Ducky", count: "95" });
  await v.card._script("isopod_log", { species: "Rubber Ducky", event: "Sold", quantity: "10", price: "15", buyer: "Friend" });
  await v.card._script("isopod_add", { species: "Zebra", count: "80" });
  await v.card._script("isopod_log", { species: "Zebra", event: "Sold", quantity: "1", price: "250", buyer: "Whole Colony" }); await tick(100);
  const rows = v.w.ARC.ISOSELL.lines(v.card, { parsed: v.card._model().parsed });
  check(rows.every((x) => x.price == null && x.size === 10), `no line takes its price or size from a sale (${J(rows.map((x) => [x.line, x.size, x.price]))})`);
  const rd = v.lists().tanks.find((x) => x.summary === "Rubber Ducky"); const d = P(rd.description); d.sell = { price: 50, size: 12 }; await v.card._hass.callService("todo", "update_item", { entity_id: "todo.isopods", item: rd.uid, description: J(d) }); await tick(100);
  const rows2 = v.w.ARC.ISOSELL.lines(v.card, { parsed: v.card._model().parsed }), r2 = rows2.find((x) => x.line === "Rubber Ducky");
  check(r2 && r2.price === 50 && r2.size === 12, "a price the keeper set for the line is used");

  // 7. Android backups leave out the sync memory (Siphon's and Corkbark's rule)
  const dx = read("apps/isopod/native/android/res/xml/data_extraction_rules.xml"), bx = read("apps/isopod/native/android/res/xml/backup_rules.xml");
  check((dx.match(/path="fishroom\/sync-state\.json"/g) || []).length === 2 && /path="fishroom\/sync-state\.json"/.test(bx), "cloud backup, phone-to-phone transfer and old Android backups leave out sync-state.json");
  done("test2753");
})().catch((e) => { console.error(e); process.exit(1); });
