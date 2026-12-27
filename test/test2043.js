// Away Dates screen and round trips (test2043): More → Away Dates opens a full-screen page (title focused); Add A Trip's
// form has Leave / Back dates, a note and Which Tanks? chips (Whole Room, or tanks; 48px), refuses bad dates with a
// toast, saves with Undo; Edit keeps the trip's id; Delete needs a second tap; Android Back closes the form first, then
// the screen. The Pet Sitter Sheet's dates (and tanks) come from the next trip unless dates set for it already overlap.
// The trip is on the tank records: Edit Tank's Save keeps it, Full Backup → restore keeps it, an older backup without it
// imports, and the Home Assistant sync merge keeps the phone's trip when the other side changed something else.
const assert = require("assert");
const { boot, seed, tick } = require("./app-boot.js");
const G = require("./ds-gen.js");
const EXTRA = ["cards/journal.js", "app/www/habits.js", "app/www/sitter.js", "app/www/sitter-siphon.js", "app/www/away.js", "app/www/cycling.js"];
const onPhone = (files) => Object.fromEntries(Object.entries(files).map(([k, v]) => [/^fishroom\//.test(k) ? k : `fishroom/${k}`, v]));

(async () => {
  const h = await boot({ pro: false, extra: EXTRA });
  await seed(h);
  const { w, $ } = h, D = w.document, c = h.card(), A = w.ARC.AWAY;
  const wait = async (fn, what, ms = 3000) => { for (let i = 0; i < ms / 20; i++) { if (fn()) return; await tick(20); } throw new Error(`waited for ${what}`); };
  const ov = () => D.getElementById("awayov");
  const q = (sel) => D.querySelector(`#awayov ${sel}`);
  const qa = (sel) => [...D.querySelectorAll(`#awayov ${sel}`)];
  const tap = async (el, ms = 120) => { if (typeof el === "string") el = q(el); if (!el) throw new Error("nothing to tap"); el.click(); await tick(ms); };
  const typeIn = (id, v) => { const el = D.getElementById(id); el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); };
  const raws = () => h.recs("tanks").map((x) => x.d);

  // More → Away Dates (free)
  await h.tap($("nav_more"));
  const row = $("morehome").querySelector('[data-more="away"]');
  assert.ok(row && /Away Dates/.test(row.textContent) && /Mark A Trip So Nothing Shows Late/.test(row.textContent), row && row.textContent);
  assert.ok(!/PRO/.test(row.textContent), "free");
  row.click(); await wait(ov, "the screen");
  assert.strictEqual(D.getElementById("awtitle").textContent, "Away Dates");
  assert.strictEqual(D.activeElement, D.getElementById("awtitle"), "focus on the title");
  assert.strictEqual(ov().getAttribute("role"), "dialog"); assert.strictEqual(ov().getAttribute("aria-modal"), "true");
  assert.ok(/No Trips Yet/.test(ov().textContent));
  assert.strictEqual(q("[data-awclose]").getAttribute("aria-label"), "Close");
  // Add A Trip: the form, Whole Room picked
  await tap("[data-awnew]");
  assert.strictEqual(q("#awft").textContent, "Add A Trip");
  assert.strictEqual(D.activeElement, D.getElementById("aw_from"));
  assert.strictEqual(q("#aw_from").value, "2026-12-21"); assert.strictEqual(q("#aw_to").value, "2026-12-27");
  const chips = () => qa(".awchip").map((b) => `${b.textContent}${b.getAttribute("aria-pressed") === "true" ? "*" : ""}`).join("|");
  assert.strictEqual(chips(), "Whole Room*|Black Rose|Murder Bowl|Lotl Lounge");
  assert.ok(/\.awchip\{min-height:48px;min-width:48px/.test(D.getElementById("awaystyle").textContent), "48px chips");
  // Back: the form first
  assert.strictEqual(await h.back(), true); assert.ok(ov() && !q("#awft"), "Back: to the list");
  await tick(500); // (a second tap on the same button within half a second is the same tap)
  await tap("[data-awnew]");
  // bad dates: refused, the typing kept
  typeIn("aw_from", "2026-12-28"); typeIn("aw_to", "2026-12-26"); typeIn("aw_note", "Grandma's");
  await tap("[data-awsave]", 200);
  assert.strictEqual(h.toast(), "⚠️ Not Saved: The Back Date Is Before The Leave Date");
  assert.strictEqual(q("#aw_note").value, "Grandma's", "kept");
  typeIn("aw_to", "2027-01-02");
  // pick two tanks (Whole Room goes off), then one off again
  await tap('[data-awtank="black-rose"]'); await tap('[data-awtank="murder-bowl"]');
  assert.strictEqual(chips(), "Whole Room|Black Rose*|Murder Bowl*|Lotl Lounge");
  assert.strictEqual(D.activeElement, q('[data-awtank="murder-bowl"]'), "focus stays on the chip");
  await tick(500); await tap('[data-awtank="murder-bowl"]'); await tap('[data-awtank="lotl-lounge"]');
  assert.strictEqual(chips(), "Whole Room|Black Rose*|Murder Bowl|Lotl Lounge*");
  assert.strictEqual(q("#aw_note").value, "Grandma's", "a chip tap keeps the typing");
  await tap("[data-awsave]", 300);
  assert.strictEqual(h.toast(), "✅ Away Dates Saved: Dec 28 – Jan 2");
  assert.ok(!q("#awft") && /Your Trips/.test(ov().textContent), "back on the list");
  assert.strictEqual(h.sq(q(".awtrip").textContent), "Dec 28 – Jan 2 Black Rose, Lotl Lounge · Grandma's · 5 Days Away Edit Delete");
  assert.strictEqual(raws().filter((d) => d.away && d.away.length).map((d) => d.id).sort().join(), "black-rose,lotl-lounge");
  const id = raws().find((d) => d.id === "black-rose").away[0].id;
  // Edit: same id, now the whole room
  await tap(`[data-awedit="${id}"]`);
  assert.strictEqual(q("#awft").textContent, "Edit Trip"); assert.strictEqual(q("#aw_from").value, "2026-12-28");
  await tap("[data-awroom]"); assert.strictEqual(chips(), "Whole Room*|Black Rose|Murder Bowl|Lotl Lounge");
  await tap("[data-awsave]", 300);
  assert.ok(raws().every((d) => d.away.length === 1 && d.away[0].id === id && d.away[0].room === true), "the same trip, every tank");
  // the More row says it
  // Delete: twice
  await tap(`[data-awdel="${id}"]`);
  assert.strictEqual(q(`[data-awdel="${id}"]`).textContent, "Tap Again To Delete");
  assert.ok(raws().every((d) => d.away.length === 1), "not yet");
  await tick(500); await tap(`[data-awdel="${id}"]`, 300);
  assert.strictEqual(h.toast(), "✅ Trip Deleted: Dec 28 – Jan 2");
  assert.ok(raws().every((d) => !d.away.length));
  await h.tap($("toastact"), 300);
  assert.strictEqual(h.toast(), "↩️ Undone: Trip Back");
  assert.ok(raws().every((d) => d.away.length === 1), "Undo puts it back");
  assert.strictEqual(await h.back(), true); assert.ok(!ov(), "Back: closed");

  // the Pet Sitter Sheet: its dates from the trip
  await h.tap($("nav_more"));
  assert.ok(/Next: Dec 28 – Jan 2/.test($("morehome").querySelector('[data-more="away"]').textContent), "the More row names the next trip");
  $("morehome").querySelector('[data-more="sitter"]').click();
  await wait(() => D.getElementById("sitterov"), "the sitter screen");
  assert.strictEqual(D.getElementById("st_from").value, "2026-12-28"); assert.strictEqual(D.getElementById("st_to").value, "2027-01-02");
  w.SitterSheet.back(); await tick(60);
  // a trip for one tank: only that tank picked
  await A.save(c, id, { from: "2026-12-28", to: "2027-01-02", room: false, ids: ["murder-bowl"] }); await tick(80);
  await h.tap($("nav_more")); $("morehome").querySelector('[data-more="sitter"]').click();
  await wait(() => D.getElementById("sitterov"), "the sitter screen");
  const picked = [...D.querySelectorAll("[data-stpick]")].filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.textContent);
  assert.strictEqual(picked.join(), "Murder Bowl");
  // dates the person set for the trip stay theirs
  const el = D.getElementById("st_to"); el.value = "2026-12-31"; el.dispatchEvent(new w.Event("change"));
  D.getElementById("stsave").click(); await wait(() => h.files["fishroom/sitter.json"], "saved"); await tick(60);
  w.SitterSheet.back(); await tick(60);
  await h.tap($("nav_more")); $("morehome").querySelector('[data-more="sitter"]').click();
  await wait(() => D.getElementById("sitterov"), "the sitter screen");
  assert.strictEqual(D.getElementById("st_to").value, "2026-12-31", "kept: they overlap the trip");
  w.SitterSheet.back(); await tick(60);

  // Edit Tank's Save keeps the trip (the form doesn't show it)
  const br = () => raws().find((d) => d.id === "murder-bowl");
  const keep = JSON.stringify(br().away);
  Object.assign(c._state, { open: c._model().tanks.find((x) => x.id === "murder-bowl").uid, modal: null }); await h.render();
  await h.tap("#editbtn", 80);
  const notes = h.R("#ed_notes"); notes.value = "Snails."; notes.dispatchEvent(new w.Event("input", { bubbles: true }));
  await h.tap("#edsave", 400);
  assert.ok(/^✅ Saved/.test(h.toast()), h.toast());
  assert.strictEqual(JSON.stringify(br().away), keep, "Edit Tank keeps away");

  // Full Backup → restore: the same trip, and it still counts
  const lists = Object.fromEntries(["tanks", "log", "supplies", "deleted"].map((k) => [k, h.list(k)]));
  const text = G.exportDoc(lists), p = G.FishStore.parseBackup(text);
  assert.ok(p.ok, p.error);
  const files = {}; await (await G.fresh(files)).importBackup(p);
  const back = JSON.parse((await G.fresh(files)).lists.tanks.find((x) => /murder-bowl/.test(x.description)).description);
  assert.strictEqual(JSON.stringify(back.away), keep, "the round trip keeps it");
  const h2 = await boot({ extra: EXTRA, files: onPhone(files) });
  assert.strictEqual(h2.w.ARC.AWAY.tripsOf(h2.card()).length, 1, "restored trip");
  // an older backup (no away) imports and the app works without trips
  const old = JSON.parse(text);
  old.lists.tanks = old.lists.tanks.map((it) => { const d = JSON.parse(it.description); delete d.away; return { ...it, description: JSON.stringify(d) }; });
  const p2 = G.FishStore.parseBackup(JSON.stringify(old)); assert.ok(p2.ok && !p2.skipped.length, "old backup reads");
  // a broken away value: ignored, the page still draws
  const bad = JSON.parse(text);
  bad.lists.tanks = bad.lists.tanks.map((it) => { const d = JSON.parse(it.description); if (d.id === "murder-bowl") d.away = [{ id: "z", from: "nope" }, 7]; return { ...it, description: JSON.stringify(d) }; });
  const f4 = {}; await (await G.fresh(f4)).importBackup(G.FishStore.parseBackup(JSON.stringify(bad)));
  const h4 = await boot({ extra: EXTRA, files: onPhone(f4) });
  assert.strictEqual(h4.w.ARC.AWAY.tripsOf(h4.card()).length, 0);
  assert.strictEqual(h4.card()._model().tanks.find((x) => x.id === "murder-bowl").statusText, "Water Change Overdue 9d");

  // the Home Assistant sync: a tank changed on both sides keeps the phone's trip and the other side's change
  const SY = require("../app/www/sync.js"), J = JSON.stringify;
  const it = h.list("tanks").find((x) => /"murder-bowl"/.test(x.description));
  const mine = JSON.parse(it.description), was = { ...mine, updated: 100, fat: {} }; delete was.away;
  const empty = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
  const base = SY.baseOf({ ...empty(), tanks: [{ ...it, description: J(was) }] });
  const later = { ...was, wcDays: 14, fat: { wcDays: mine.updated + 4000 }, updated: mine.updated + 5000 };
  const p1 = SY.planSync({ phone: { ...empty(), tanks: [it] }, ha: { ...empty(), tanks: [{ ...it, uid: "ha1", description: J(later) }] }, base });
  const toHA = p1.haOps.find((o) => o.list === "tanks"), m1 = JSON.parse(toHA.description);
  assert.strictEqual(J(m1.away), keep, "the phone's trip survives the merge");
  assert.strictEqual(m1.wcDays, 14, "with the other side's change");
  const p3 = SY.planSync({ phone: { ...empty(), tanks: [{ ...it, description: J(later) }] }, ha: { ...empty(), tanks: [{ ...it, uid: "ha1" }] }, base });
  const toPh = p3.phoneOps.find((o) => o.list === "tanks");
  assert.strictEqual(J(JSON.parse(toPh.description).away), keep, "the other side's trip comes to the phone");
  console.log("test2043 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
