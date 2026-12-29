// Your Own Species in the app (test4701): a species search with no match offers ➕ Add Your Own Species and ✉️ Suggest It
// To Us (the guide, the tank page's Find Species, Edit Tank's picker, Will It Fit?, the Stocking Planner, the guided
// setup); the form (#ownspov, full screen) starts with the typed name, refuses with Title Case toasts and saves to the
// phone; the new species then shows in search marked ⭐ Your Species, links to a livestock row like a built-in, opens in
// the guide with its care card, Edit and Suggest It To Us, and Will It Fit? judges it. Edit keeps the id; Delete asks
// first (naming the rows that use it, which stay), has Undo, and the row falls back to not linked. Android Back closes
// the form; every button toasts.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const EXTRA = ["app/www/plant-data.js", "app/www/plants.js", "app/www/guide.js", "app/www/planner.js", "app/www/ownspecies.js"];
const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };

(async () => {
  const h = await boot({ extra: EXTRA, before: (w) => { w.SIPHON_FEEDBACK_EMAIL = "siphon.app.help@gmail.com"; } });
  const { w, R, RA, sq, tick } = h;
  const D = w.document, ov = () => D.getElementById("ownspov");
  const type = async (el, v) => { el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); await tick(); };
  const tapIn = async (sel) => { const b = ov().querySelector(sel); assert.ok(b, `${sel} in the form`); b.click(); await tick(80); };
  const toasts = []; const t0 = h.toast; const seen = () => { const t = h.toast(); if (t && toasts[toasts.length - 1] !== t) toasts.push(t); return t; };
  ok(await h.send("fish_tank_update", { add: true, tank: "Living Room", changes: { group: "Fish", volume: 20, volumeUnit: "gal", size: "20 gal", livestock: [{ name: "Qwerty Glimmerfish", count: 3 }, { name: "Neon Tetra", count: 10, species: "neon-tetra" }] } }));
  await tick(150);
  const O = w.ARC.OWNSP; assert.ok(O, "loaded");
  const card = h.card(), s = card._state;

  // ---- the guide: Your Species (empty), then a search with no match ----
  await h.tap("#appmenu"); await h.tap("#sgdopen");
  assert.strictEqual(s.modal, "spguide");
  assert.ok(RA("h3.sgdh").some((x) => sq(x.textContent) === "Your Species"), "Your Species section");
  assert.ok(R('.sgdbody [data-ownadd=""]') && R('.sgdbody [data-ownsug=""]'), "Add Your Own Species and Suggest It To Us side by side");
  await type(R("#sgdq"), "qwerty glimmerfish");
  assert.ok(/Nothing in the guide matches/.test(sq(R("#sgdres").textContent)));
  const add = R('#sgdres [data-ownadd="qwerty glimmerfish"]'), sug = R('#sgdres [data-ownsug="qwerty glimmerfish"]');
  assert.ok(add && /Add Your Own Species$/.test(sq(add.textContent)) && sug && /Suggest It To Us$/.test(sq(sug.textContent)), "no match: the two buttons");
  assert.ok(/min-height:48px/.test(add.getAttribute("style")), "48px targets");
  add.click(); await tick(80);
  assert.ok(ov() && O.isOpen(), "the form opens");
  assert.strictEqual(ov().getAttribute("role"), "dialog"); assert.strictEqual(sq(D.getElementById("ostitle").textContent), "Add Your Own Species");
  assert.strictEqual(D.getElementById("os_n").value, "qwerty glimmerfish", "the typed name");
  assert.ok(D.querySelector("fish-room-card").hasAttribute("inert") || [...D.body.children].some((e) => e !== ov() && e.hasAttribute("inert")), "the page behind is inert");
  // labels: every input has one
  for (const el of ov().querySelectorAll("input, select, textarea")) assert.ok(el.closest("label") || el.getAttribute("aria-label"), `labelled: ${el.id}`);
  for (const b of ov().querySelectorAll("button")) assert.ok(sq(b.textContent) || b.getAttribute("aria-label"), "every button says what it does");
  assert.ok(/\.oschip\{[^}]*min-height:48px/.test(D.getElementById("ownspstyle").textContent) && /\.osbtn\{[^}]*min-height:48px/.test(D.getElementById("ownspstyle").textContent), "48px chips and buttons");
  assert.ok(/flex-wrap:wrap/.test(D.getElementById("ownspstyle").textContent), "rows wrap (360 px, 200% text)");
  // a refusal: a half range
  D.getElementById("os_n").value = "Qwerty Glimmerfish";
  D.getElementById("os_t_lo").value = "74"; D.getElementById("os_t_lo").dispatchEvent(new w.Event("input", { bubbles: true }));
  await tapIn("[data-ossave]");
  assert.strictEqual(h.toast(), "⚠️ Not Saved: Temperature Needs Both Low And High, Or Neither");
  assert.ok(O.isOpen(), "stays open on a refusal");
  // fill it in: kind and water chips, temperament, a flag
  D.getElementById("os_t_hi").value = "80"; D.getElementById("os_ph_lo").value = "6.5"; D.getElementById("os_ph_hi").value = "7.5";
  D.getElementById("os_sz").value = "2"; D.getElementById("os_tank").value = "20"; D.getElementById("os_school").value = "6";
  D.getElementById("os_note").value = "Shimmers.";
  D.getElementById("os_note").dispatchEvent(new w.Event("input", { bubbles: true }));
  await tapIn('[data-osset="temp"][data-osv="peaceful"]');
  assert.strictEqual(ov().querySelector('[data-osset="temp"][data-osv="peaceful"]').getAttribute("aria-checked"), "true");
  assert.strictEqual(D.getElementById("os_t_hi").value, "80", "what was typed survives a redraw");
  await tapIn('[data-osflag="tiny"]');
  assert.strictEqual(ov().querySelector('[data-osflag="tiny"]').getAttribute("aria-pressed"), "true");
  assert.ok(!ov().querySelector("#os_sg_lo"), "no salinity for freshwater");
  await tapIn('[data-osset="w"][data-osv="brackish"]'); assert.ok(ov().querySelector("#os_sg_lo"), "salinity for brackish");
  await tapIn('[data-osset="w"][data-osv="fresh"]');
  await tapIn("[data-ossave]");
  assert.strictEqual(h.toast(), "✅ Added Qwerty Glimmerfish To Your Species");
  assert.ok(!ov() && !O.isOpen(), "closed");
  const mine = O.all(); assert.strictEqual(mine.length, 1);
  const id = mine[0].id;
  assert.strictEqual(JSON.stringify([mine[0].t, mine[0].ph, mine[0].sz, mine[0].tank, mine[0].school, mine[0].temp, mine[0].tiny, mine[0].note]), JSON.stringify([[74, 80], [6.5, 7.5], 2, 20, 6, "peaceful", true, "Shimmers."]));
  assert.ok(JSON.parse(w.localStorage.getItem("fishroom/species.own")).list.length === 1, "kept on this phone");
  // the guide shows its page: care card, Your Species, Edit, Suggest It To Us
  assert.strictEqual(sq(R("#mtitle").textContent), "Qwerty Glimmerfish", "its guide page");
  assert.ok(/⭐ Your Species: the values you entered/.test(sq(R(".spcard").textContent)), "the care card says whose values");
  assert.ok(R(`.sgdbody [data-ownedit="${id}"]`) && R(`.sgdbody [data-ownsp="${id}"]`), "Edit and Suggest It To Us on its page");
  assert.ok(RA("h3.sgdh").some((x) => sq(x.textContent) === "Good Tankmates"), "tankmates worked out for it");
  // back to the home: listed under Your Species, and found by search, marked
  assert.strictEqual(await h.back(), true);
  assert.ok(R(`#sgdres [data-sgdgo="sp:${id}"]`) || R(`.sgdbody [data-sgdgo="sp:${id}"]`), "listed");
  await type(R("#sgdq"), "glimmerfish");
  const it = R(`#sgdres [data-sgdgo="sp:${id}"]`); assert.ok(it && /⭐ Your Species/.test(sq(it.textContent)), "search: marked Your Species");
  await type(R("#sgdq"), "neon");
  assert.ok(R("#sgdres .ownnm") && /Not Listed\?/.test(sq(R("#sgdres .ownnm").textContent)), "under results: Not Listed? with the same two");
  h.card()._state.modal = null; h.card()._state.sgd = null; await h.render();

  // ---- the tank page: the row links to it like a built-in ----
  const t = card._model().tanks.find((x) => x.name === "Living Room");
  assert.ok(card._spSuggest(t).some((o) => o.m.id === id), "the row's name matches it");
  s.open = t.uid; await h.render();
  const chip = R('[data-spfind="Qwerty Glimmerfish"]'); assert.ok(chip, "Find Species on the unlinked row");
  chip.click(); await tick(80);
  await type(R("#spfq"), "Qwerty Glimmerfish");
  const pick = R(`#spfres [data-spfset="${id}"]`); assert.ok(pick && /⭐ Your Species/.test(sq(pick.textContent)), "offered, marked");
  pick.click(); await tick(300);
  assert.ok(/Qwerty Glimmerfish/.test(h.toast()), h.toast());
  const row = () => h.recs("tanks").find((x) => x.summary === "Living Room").d.livestock.find((x) => x.name === "Qwerty Glimmerfish");
  assert.strictEqual(row().species, id, "linked");
  await h.render();
  assert.ok(R(`[data-spinfo="${id}"]`), "the care card chip");
  // a name not in the guide from Find Species: the form, then back in the box ready to pick
  ok(await h.send("fish_tank_update", { tank: t.id, changes: { livestock: [...h.recs("tanks").find((x) => x.summary === "Living Room").d.livestock, { name: "Zzyzx Snail", count: 1 }] } }));
  await tick(150); s.open = card._model().tanks.find((x) => x.name === "Living Room").uid; await h.render();
  R('[data-spfind="Zzyzx Snail"]').click(); await tick(80);
  await type(R("#spfq"), "Zzyzx Snail");
  assert.ok(/Not In The Guide/.test(sq(R("#spfres").textContent)));
  R('#spfres [data-ownadd="Zzyzx Snail"]').click(); await tick(80);
  assert.strictEqual(D.getElementById("os_n").value, "Zzyzx Snail");
  await tapIn('[data-osset="g"][data-osv="Snail"]');
  // Android Back closes it (nothing saved)
  assert.strictEqual(await h.back(), true); assert.ok(!O.isOpen(), "Back closes the form");
  assert.strictEqual(O.all().length, 1, "nothing saved by Back");
  R('#spfres [data-ownadd="Zzyzx Snail"]').click(); await tick(80);
  await tapIn("[data-oscancel]"); assert.strictEqual(h.toast(), "✅ Cancelled: Not Added");
  R('#spfres [data-ownadd="Zzyzx Snail"]').click(); await tick(80);
  await tapIn('[data-osset="g"][data-osv="Snail"]'); await tapIn("[data-ossave]");
  assert.strictEqual(h.toast(), "✅ Added Zzyzx Snail To Your Species");
  const snail = O.all().find((x) => x.n === "Zzyzx Snail"); assert.strictEqual(snail.g, "Snail");
  assert.strictEqual(R("#spfq").value, "Zzyzx Snail", "back in the search box");
  assert.ok(R(`#spfres [data-spfset="${snail.id}"]`), "ready to pick");

  // ---- Will It Fit? judges it ----
  const res = card._fitRun(card._model().tanks.find((x) => x.name === "Living Room"), id, 6);
  assert.ok(res && res.s.id === id && ["good", "know", "bad"].includes(res.verdict), "Will It Fit? runs on it");
  const bully = O.put(O.check({ n: "Huge Biter", g: "Fish", w: "fresh", t: ["74", "80"], ph: ["6.5", "7.5"], sz: "14", tank: "125", temp: "aggressive", pred: true }, { unit: "F" }).ok);
  const r2 = card._fitRun(card._model().tanks.find((x) => x.name === "Living Room"), bully.id, 1);
  assert.strictEqual(r2.verdict, "bad", "a predator with neons: a conflict");

  // ---- Suggest It To Us: the email app, else the text with Copy ----
  w.__openUrl = (u) => { w.__opened = u; };
  card._state.modal = null; await h.render();
  O.suggest(card, O.formOf(O.get(id), "F"));
  await tick(40);
  assert.strictEqual(h.toast(), "✉️ Opening Email…");
  assert.ok(w.__opened.startsWith("mailto:siphon.app.help@gmail.com?subject=Species%20Suggestion%3A%20Qwerty%20Glimmerfish"), w.__opened.slice(0, 80));
  const body = decodeURIComponent(w.__opened.split("&body=")[1]);
  assert.ok(/Common Name: Qwerty Glimmerfish/.test(body) && /Temperature: 74–80 °F/.test(body) && /Group Minimum: 6/.test(body) && /Notes: Shimmers\./.test(body), body);
  assert.ok(!/Living Room|Neon|tank:|Build/.test(body), "nothing else from the phone");
  await tick(1600); // still showing: no email app opened → the text with Copy
  assert.ok(O.isOpen() && sq(D.getElementById("ostitle").textContent) === "Suggest It To Us", "the text shows");
  assert.ok(/siphon\.app\.help@gmail\.com/.test(sq(ov().textContent)) && /Common Name: Qwerty Glimmerfish/.test(ov().querySelector("#osmailtext").textContent));
  let copied = ""; w.ARC.copyText = async (x) => { copied = x; };
  await tapIn("[data-oscopy]");
  assert.strictEqual(h.toast(), "📋 Copied: Paste It Into Any Email"); assert.ok(/^To: siphon\.app\.help@gmail\.com\nSubject: Species Suggestion: Qwerty Glimmerfish/.test(copied));
  assert.strictEqual(await h.back(), true); assert.ok(O.isOpen() && D.getElementById("os_n"), "Back: the form");
  assert.strictEqual(await h.back(), true); assert.ok(!O.isOpen(), "Back again: closed");
  // an email app that opens (Siphon goes to the background): no text sheet
  O.suggest(card, { n: "Quiet One" });
  Object.defineProperty(D, "hidden", { configurable: true, get: () => true }); D.dispatchEvent(new w.Event("visibilitychange"));
  await tick(1600); delete D.hidden;
  assert.ok(!O.isOpen(), "the email app opened: nothing more");
  // opening fails: the text straight away
  w.__openUrl = () => { throw new Error("no app"); };
  O.suggest(card, { n: "Quiet One" }); await tick(40);
  assert.strictEqual(h.toast(), "⚠️ Couldn't Open An Email App: Copy The Text Instead"); assert.ok(O.isOpen() && ov().querySelector("#osmailtext"));
  O.close(); w.__openUrl = (u) => { w.__opened = u; };

  // ---- Edit keeps the id; Delete asks first, keeps the row, Undo ----
  O.open(card, { edit: id }); await tick();
  assert.strictEqual(sq(D.getElementById("ostitle").textContent), "Edit Your Species");
  assert.strictEqual(D.getElementById("os_t_lo").value, "74");
  D.getElementById("os_n").value = "Glimmer Tetra"; await tapIn("[data-ossave]");
  assert.strictEqual(h.toast(), "✅ Saved Changes To Glimmer Tetra");
  assert.strictEqual(O.get(id).n, "Glimmer Tetra"); assert.strictEqual(row().species, id, "the link stays");
  O.open(card, { edit: id }); await tick();
  await tapIn("[data-osdel]");
  const conf = ov().querySelector(".osconfirm"); assert.ok(conf && conf.getAttribute("role") === "alertdialog");
  assert.ok(/Delete Glimmer Tetra\?/.test(sq(conf.textContent)) && /1 livestock row in Living Room uses it\. They stay, just without its care info and checks\./.test(sq(conf.textContent)), sq(conf.textContent));
  await tapIn("[data-osdelno]"); assert.strictEqual(h.toast(), "✅ Kept: Nothing Deleted"); assert.ok(O.get(id));
  await tapIn("[data-osdel]"); await tapIn("[data-osdelyes]");
  assert.strictEqual(h.toast(), "✅ Deleted Glimmer Tetra");
  assert.ok(!O.get(id) && !w.SpeciesData.byId(id), "gone from the guide");
  assert.strictEqual(row().species, id, "the livestock row is kept as it was");
  s.open = card._model().tanks.find((x) => x.name === "Living Room").uid; await h.render();
  assert.ok(R('[data-spfind="Qwerty Glimmerfish"]') && !R(`[data-spinfo="${id}"]`), "falls back to not linked (Find Species)");
  assert.ok(card._fitRun(card._model().tanks.find((x) => x.name === "Living Room"), "neon-tetra", 2), "the checks still run without it");
  console.log("ok - test4701: Your Own Species in the app");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
