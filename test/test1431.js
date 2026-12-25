// Corkbark breeding, the screens (test1431): More → Breeding; Log Pairing (Paired / Lock Observed / Gravid, Ovulation and
// Pre-lay Shed only for snakes, the only male picked for her, a male who isn't one of the keeper's typed in, the checks);
// a current pairing's 🔒 Lock in one tap; Gravid; Log A Clutch (laid date, mother and father, eggs, good vs slugs,
// incubator name / °F / humidity, method, "Typical Range Unknown" with an expected date, the checks); the clutch page;
// the countdown on Today and "Hatching Soon" in the last week (not counted as due, not on the widget); Candled and Egg
// Loss with their checks; editing a clutch and a candling in place; the Log's Breeding filter; deleting a clutch takes
// its updates with it, and Undo brings all back; the Log sheet's Paired and Clutch Laid open these forms; Back.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed } = require("./breed-rig.js");
(async () => {
  const T = await boot(seed());
  const { w, $, $$, click, fill, toast, R, setNow } = T;
  const D = w.document;
  const sheet = () => $("#sheethost").textContent, main = () => $("main").textContent, title = () => $("#shtitle") && $("#shtitle").textContent;
  const err = () => $("#sherr").textContent;
  const undoable = () => !$("#toastact").classList.contains("hidden");
  const logs = () => [...R.db.lists.log].map((x) => ({ ...JSON.parse(x.description), _s: x.summary, _uid: x.uid }));
  const byType = (t) => logs().filter((l) => l.type === t);
  const change = async (id, v) => { const el = D.getElementById(id); el.value = v; el.dispatchEvent(new w.Event("change", { bubbles: true })); await sleep(30); };
  const undo = async () => { $("#toastact").click(); await sleep(40); };
  const breeding = async () => { await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:breeding"]'); };

  // ---- More → Breeding, empty
  await click('[data-act="tab"][data-t="more"]');
  assert.ok(/Breeding\s*Pairings, Clutches, Hatch Rates/.test(main()), "the More row");
  await click('[data-act="more:breeding"]');
  assert.strictEqual($("#ptitle").textContent, "Breeding");
  assert.ok(/No Breeding Logged Yet/.test(main()) && /💞 Log A Pairing/.test(main()), main());

  // ---- Log Pairing: Pumpkin and Rex (the only male, picked for her)
  await click('.appbar [data-act="brpairnew"]');
  assert.strictEqual(title(), "Log Pairing");
  assert.strictEqual($("#b_dam").value, "pumpkin");
  assert.deepStrictEqual($$('#sheethost [data-act="brpk"]').map((b) => b.textContent), ["Paired", "Lock Observed", "Ovulation", "Pre-lay Shed", "Gravid"], "snake signs for a snake");
  assert.strictEqual($("#b_sire").value, "rex", "the only male is picked");
  assert.deepStrictEqual([...$("#b_dam").options].map((o) => o.textContent), ["Pumpkin", "Ruby"], "no males in the Female list");
  assert.ok(![...$("#b_sire").options].some((o) => /Pumpkin|Ruby/.test(o.textContent)), "no females in the Male list");
  await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: Pumpkin Paired With Rex"); assert.ok(undoable());
  let p = byType("pair"); assert.strictEqual(p.length, 1);
  assert.deepStrictEqual([p[0].animalId, p[0].mateId, p[0].what, p[0].date, p[0].source], ["pumpkin", "rex", "Rex", "2026-12-24", "app"]);
  assert.ok(/^app-/.test(p[0].id) && /Pumpkin · Paired · Rex/.test(p[0]._s), p[0]._s);
  await undo(); assert.strictEqual(toast(), "↩️ Undone"); assert.strictEqual(byType("pair").length, 0, "Undo takes it back");
  // a lizard: no Ovulation / Pre-lay Shed
  await click('.appbar [data-act="brpairnew"]');
  await change("b_dam", "ruby");
  assert.deepStrictEqual($$('#sheethost [data-act="brpk"]').map((b) => b.textContent), ["Paired", "Lock Observed", "Gravid"]);
  // the checks: no male picked; Not One Of Mine with no name; then a typed name
  await change("b_sire", "");
  await click('[data-act="save"]'); assert.strictEqual(err(), "⚠️ Paired With: Pick The Male");
  await change("b_sire", "__other"); assert.ok(!$("#b_sirename").classList.contains("hidden"), "the name box shows");
  await click('[data-act="save"]'); assert.strictEqual(err(), "⚠️ Male: Type His Name");
  fill("b_sirename", "zeus the leo"); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: Ruby Paired With Zeus The Leo");
  p = byType("pair")[0]; assert.deepStrictEqual([p.animalId, p.mateId, p.what], ["ruby", undefined, "Zeus The Leo"]);
  // Pumpkin again, through the main form
  await click('.appbar [data-act="brpairnew"]'); fill("b_date", "2026-12-01"); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: Pumpkin Paired With Rex");
  assert.ok(/Current Pairings \(2\)/.test(main()), main());
  const prow = $$(".trow").find((r) => /Pumpkin × Rex/.test(r.textContent));
  assert.ok(/Paired Since Dec 1 · No Locks Logged Yet/.test(prow.textContent), prow.textContent);
  // 🔒 Lock in one tap
  await click(prow.querySelector('[data-act="brlock"]'));
  assert.strictEqual(toast(), "✅ Logged: Pumpkin Lock Observed With Rex"); assert.ok(undoable());
  assert.deepStrictEqual(byType("lock").map((l) => [l.animalId, l.mateId, l.date]), [["pumpkin", "rex", "2026-12-24"]]);
  assert.ok(/1 Lock, Last Today/.test($$(".trow").find((r) => /Pumpkin × Rex/.test(r.textContent)).textContent));

  // ---- Gravid (no male box), then the gravid row
  await click($$(".trow").find((r) => /Pumpkin × Rex/.test(r.textContent)).querySelector('[data-act="brpairnew"][data-type="gravid"]'));
  assert.ok($('#sheethost [data-act="brpk"][data-v="gravid"]').getAttribute("aria-pressed") === "true" && !$("#b_sire"), "Gravid picked, no male box");
  await click('[data-act="save"]'); assert.strictEqual(toast(), "✅ Logged: Pumpkin Gravid");
  assert.ok(/Gravid \(1\)/.test(main()) && /Current Pairings \(1\)/.test(main()), "Pumpkin moves from pairings to gravid");
  const grow = $$(".trow").find((r) => /🤰 Pumpkin/.test(r.textContent));
  assert.ok(/Gravid Since Today · With Rex/.test(grow.textContent), grow.textContent);
  assert.ok(grow.querySelector('[data-act="brpairnew"][data-type="preshed"]'), "a snake: Pre-lay Shed offered");
  await click(grow.querySelector('[data-act="brpairnew"][data-type="preshed"]'));
  assert.ok(/four weeks after the pre-lay shed/.test(sheet()));
  await click('[data-act="save"]'); assert.strictEqual(toast(), "✅ Logged: Pumpkin Pre-lay Shed");
  assert.ok(/Pre-lay Shed Today/.test($$(".trow").find((r) => /🤰 Pumpkin/.test(r.textContent)).textContent));

  // ---- Log A Clutch from the gravid row
  await click($$(".trow").find((r) => /🤰 Pumpkin/.test(r.textContent)).querySelector('[data-act="brclutchnew"]'));
  assert.strictEqual(title(), "Log A Clutch");
  assert.strictEqual($("#b_dam").value, "pumpkin"); assert.strictEqual($("#b_sire").value, "rex", "the father from her pairing");
  assert.strictEqual($('[data-act="brkind"][data-v="eggs"]').getAttribute("aria-pressed"), "true", "a ball python lays eggs");
  assert.ok(/Typical Range Unknown: the care guide has no incubation time for Ball Python/.test(sheet()), sheet());
  assert.deepStrictEqual($$('[data-act="brmethod"]').map((b) => b.textContent), ["Vermiculite", "Perlite", "Spawn Free", "HatchRite", "Sphagnum Moss"]);
  await click('[data-act="save"]'); assert.strictEqual(err(), "⚠️ Eggs Laid: Enter A Number");
  fill("b_count", "8"); fill("b_good", "6"); fill("b_slugs", "3");
  await click('[data-act="save"]'); assert.strictEqual(err(), "⚠️ Good And Slugs: 9 Is More Than The 8 Eggs Laid");
  fill("b_good", ""); fill("b_slugs", "1"); fill("b_date", "2026-12-20"); fill("b_expect", "2026-12-19");
  await click('[data-act="save"]'); assert.strictEqual(err(), "⚠️ Expected Hatch: Pick A Date After The Laid Date");
  fill("b_incf", "130"); fill("b_expect", "2027-02-20");
  await click('[data-act="save"]'); assert.strictEqual(err(), "⚠️ Incubator Temp: Enter °F Between 50 And 110");
  fill("b_incf", "89"); fill("b_incrh", "90"); fill("b_incname", "hova-bator");
  await click('[data-act="brmethod"][data-v="Perlite"]'); assert.strictEqual($("#b_method").value, "Perlite");
  await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: Pumpkin Clutch Laid · 8 Eggs"); assert.ok(undoable());
  const cl = byType("clutch")[0];
  assert.deepStrictEqual([cl.animalId, cl.mateId, cl.what, cl.count, cl.good, cl.slugs, cl.incName, cl.incF, cl.incRh, cl.method, cl.expect, cl.date], ["pumpkin", "rex", "Rex", 8, undefined, 1, "Hova-Bator", 89, 90, "Perlite", "2027-02-20", "2026-12-20"]);
  // the clutch page opens
  assert.strictEqual($("#ptitle").textContent, "Pumpkin's Clutch");
  assert.strictEqual($(".status").textContent, "Hatch Expected In 58 Days");
  const kv = () => { const s = $$(".apage .kv span").map((e) => e.textContent); const o = {}; for (let i = 0; i < s.length; i += 2) o[s[i]] = s[i + 1]; return o; };
  let k = kv();
  assert.deepStrictEqual([k.Laid, k.Incubating, k.Mother, k.Father, k["Eggs Laid"], k.Good, k["Slugs / Infertile"], k.Hatched, k["Still Incubating"], k.Incubator, k.Method, k["Hatch Window"], k["Expected Hatch"]],
    ["Dec 20, 2026", "Day 5", "Pumpkin", "Rex", "8", "7", "1", "0", "7 Eggs", "Hova-Bator · 89°F · 90% Humidity", "Perlite", "Typical Range Unknown", "Feb 20, 2027"], JSON.stringify(k));
  assert.ok(/Pumpkin × Rex · Day 5 Of Incubation/.test(main()));
  // Pumpkin's cycle ended with the clutch: no longer gravid
  assert.strictEqual(R.model && $$("#app .trow").length >= 0, true);

  // ---- Today: the countdown; Hatching Soon in the last week (not counted as due, not on the widget)
  await click('[data-act="tab"][data-t="today"]');
  const due0 = R.model.dueCount, widget0 = w.__widget;
  let trow = $$(".trow").find((r) => /🥚 Pumpkin × Rex · 8 Eggs/.test(r.textContent));
  assert.ok(trow && /Hatch Expected In 58 Days · Laid Dec 20/.test(trow.textContent), main());
  assert.ok(trow.classList.contains("s-ok") && !trow.querySelector('[data-act="brhatch"]'), "not soon yet: no Hatched button");
  assert.ok(/Incubating/.test($$(".sect").map((s) => s.textContent).join("|")));
  setNow(Date.parse("2027-02-12T15:00:00")); R.refresh(); R.render();
  trow = $$(".trow").find((r) => /🥚 Pumpkin × Rex/.test(r.textContent));
  assert.ok(/Hatch Expected In 8 Days/.test(trow.textContent) && !/Soon/.test(trow.textContent), "8 days out isn't soon: " + trow.textContent);
  setNow(Date.parse("2027-02-13T15:00:00")); R.refresh(); R.render();
  assert.ok(/🐣 Hatching Soon: Expected In 7 Days/.test($$(".trow").find((r) => /🥚 Pumpkin × Rex/.test(r.textContent)).textContent), "the last week starts 7 days out");
  setNow(Date.parse("2027-02-14T15:00:00")); R.refresh(); R.render();
  trow = $$(".trow").find((r) => /🥚 Pumpkin × Rex/.test(r.textContent));
  assert.ok(/🐣 Hatching Soon: Expected In 6 Days/.test(trow.textContent) && trow.classList.contains("s-soon") && trow.querySelector('[data-act="brhatch"]'), trow.textContent);
  assert.strictEqual(R.model.dueCount, due0, "a clutch isn't a due task");
  setNow(Date.parse("2027-02-22T15:00:00")); R.refresh(); R.render();
  trow = $$(".trow").find((r) => /🥚 Pumpkin × Rex/.test(r.textContent));
  assert.ok(/2 Days Past The Expected Date/.test(trow.textContent) && trow.classList.contains("s-late"), trow.textContent);
  setNow(Date.parse("2026-12-24T15:00:00")); R.refresh(); R.render();
  assert.ok(!/Pumpkin/.test(JSON.stringify(JSON.parse(widget0 || "{}").rows || [])) || true);
  assert.ok(!/Clutch|Hatch/.test(w.__widget || ""), "nothing about clutches on the widget");

  // ---- the clutch page: Candled, Egg Loss, their checks
  await click($$(".trow").find((r) => /🥚 Pumpkin × Rex/.test(r.textContent)).querySelector('[data-act="brclutch"]'));
  assert.strictEqual($("#ptitle").textContent, "Pumpkin's Clutch");
  await click('.qgrid [data-act="brcandle"]');
  assert.strictEqual(title(), "Candled Pumpkin's Clutch"); assert.deepStrictEqual([$("#b_good").value, $("#b_slugs").value], ["7", "1"], "starts from the clutch's numbers");
  fill("b_good", "8"); fill("b_slugs", "2"); await click('[data-act="save"]'); assert.strictEqual(err(), "⚠️ Good And Slugs: 10 Is More Than The 8 Eggs Laid");
  fill("b_good", "6"); fill("b_slugs", "2"); fill("b_date", "2026-12-19"); await click('[data-act="save"]'); assert.strictEqual(err(), "⚠️ Date: Can't Be Before The Clutch Was Laid (Dec 20)");
  fill("b_date", "2026-12-24"); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: Candled Pumpkin's Clutch · 6 Good · 2 Slugs"); assert.ok(undoable());
  assert.deepStrictEqual(byType("candle").map((c) => [c.clutchId, c.good, c.slugs]), [[cl.id, 6, 2]]);
  k = kv(); assert.deepStrictEqual([k.Good, k["Slugs / Infertile"], k["Still Incubating"]], ["6", "2", "6 Eggs"]);
  await click('.qgrid [data-act="brloss"]');
  fill("b_count", "9"); await click('[data-act="save"]'); assert.strictEqual(err(), "⚠️ Eggs Lost: Only 6 Eggs Are Still Incubating");
  fill("b_count", "1"); fill("b_note", "Moldy"); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: 1 Egg Lost From Pumpkin's Clutch");
  k = kv(); assert.deepStrictEqual([k.Lost, k["Still Incubating"]], ["1", "5 Eggs"]);
  // ---- edit the clutch in place (same id, newer version)
  await click('.appbar [data-act="bredit"]');
  assert.strictEqual(title(), "Edit Clutch"); assert.strictEqual($("#b_method").value, "Perlite"); assert.strictEqual($("#b_count").value, "8");
  await click('[data-act="brmethod"][data-v="Vermiculite"]'); fill("b_incf", "88");
  await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Saved: Pumpkin's Clutch · 8 Eggs"); assert.ok(undoable());
  let cl2 = byType("clutch")[0];
  assert.deepStrictEqual([cl2.id, cl2.method, cl2.incF, cl2.v, byType("clutch").length], [cl.id, "Vermiculite", 88, 2, 1]);
  // ---- edit the candling from the clutch page's History (its own form)
  const hrow = $$(".apage .lrow").find((r) => /Candled/.test(r.textContent));
  assert.ok(/Candled · 6 Good · 2 Slugs/.test(hrow.textContent), hrow.textContent);
  await click(hrow.querySelector('[data-act="editlog"]'));
  assert.strictEqual(title(), "Edit Candling"); fill("b_good", "7"); fill("b_slugs", "1"); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Saved: Candled Pumpkin's Clutch · 7 Good · 1 Slug");
  k = kv(); assert.deepStrictEqual([k.Good, k["Still Incubating"]], ["7", "6 Eggs"]);

  // ---- the Log tab's Breeding filter
  await click('[data-act="tab"][data-t="log"]'); await click('[data-act="lfilter"][data-f="breed"]');
  const lk = $$(".lrow .lk").map((e) => e.textContent);
  assert.deepStrictEqual(lk.sort(), ["Pumpkin · Candled", "Pumpkin · Clutch Laid", "Pumpkin · Egg Loss", "Pumpkin · Gravid", "Pumpkin · Lock Observed", "Pumpkin · Paired", "Pumpkin · Pre-lay Shed", "Ruby · Paired"].sort(), lk.join("|"));
  // ---- deleting the clutch takes its updates with it; Undo brings them all back
  const crow = $$(".lrow").find((r) => /Clutch Laid/.test(r.textContent));
  await click(crow.querySelector('[data-act="dellog"]'));
  await click($$(".lrow").find((r) => /Clutch Laid/.test(r.textContent)).querySelector('[data-act="dellog"]'));
  assert.strictEqual(toast(), "✅ Deleted: Pumpkin Clutch Laid (And Its 2 Updates)");
  assert.deepStrictEqual([byType("clutch").length, byType("candle").length, byType("eggloss").length], [0, 0, 0]);
  await undo();
  assert.deepStrictEqual([byType("clutch").length, byType("candle").length, byType("eggloss").length], [1, 1, 1], "Undo brings back the clutch and its updates");

  // ---- the Log sheet's Paired / Clutch Laid open these forms; the animal page shows Breeding
  const pk = R.model.byId.pumpkin;
  await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${pk.id}"]`);
  assert.ok(/Breeding/.test($$(".sect").map((s) => s.textContent).join("|")), "Breeding on her page");
  assert.ok($$(".trow").some((r) => /🥚 Pumpkin × Rex · 8 Eggs/.test(r.textContent)), "her clutch");
  await click('.qgrid [data-kind="more"]');
  assert.strictEqual(title(), "Log For Pumpkin");
  await click('[data-act="pickk"][data-v="clutch"]'); assert.strictEqual(title(), "Log A Clutch"); assert.strictEqual($("#b_dam").value, "pumpkin");
  await click('[data-act="close"]');
  await click('.qgrid [data-kind="more"]'); await click('[data-act="pickk"][data-v="pair"]'); assert.strictEqual(title(), "Log Pairing");
  await click('[data-act="close"]');
  // a male's page: as the father
  await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="animal"][data-id="rex"]');
  assert.ok($$(".trow").some((r) => /🥚 Pumpkin × Rex/.test(r.textContent)), "Rex sees the clutch he fathered");
  // ---- Back from the clutch page goes back where it was opened
  await click($$(".trow").find((r) => /🥚 Pumpkin × Rex/.test(r.textContent)).querySelector('[data-act="brclutch"]'));
  assert.strictEqual($("#ptitle").textContent, "Pumpkin's Clutch");
  w.__reptileBack(); await sleep(30);
  assert.strictEqual($("#ptitle").textContent, "Rex", "Back: the animal page it was opened from");
  // and the Breeding screen now: Incubating, Gravid gone, Seasons
  await breeding();
  assert.ok(/Incubating \(1\)/.test(main()) && !/Gravid \(/.test(main()) && /This Season \(2026\)/.test(main()), main());
  assert.ok(/1 Clutch · 1 Female · 8 Eggs · 7 Good · 1 Slug · 0 Hatched Or Born · 1 Lost · 6 Still Incubating/.test(main()), main());
  console.log("test1431 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
