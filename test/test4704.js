// Corkbark: Your Own Species and Suggest It To Us, in the app (test4704). The Care Guide's home has Your Species with
// ➕ Add Your Own Species and ✉️ Suggest It To Us; a search with no match offers both (a near match: a quiet "Not
// Listed?" line); the full-screen form checks what's typed (toasts), saves to db.settings.ownSpecies with a toast and
// Undo, and opens its guide page (⭐ Your Species, ✏️ Edit, ✉️ Suggest It To Us, Use These Settings, Compare). In Add An
// Animal, a species the guide doesn't have offers the same; saving comes back to the form with it picked and its
// targets filled, and the animal links to it. Edit, Delete (it says which animals use it; they keep everything) and
// Undo. Suggest opens an email to the app's own support address (config.js feedbackEmail) and, with no email app, shows
// the text with Copy. Android Back closes the text, then the form. In the backup file, and back after a restore.
// Free: no Pro needed. Not synced (the link moves only the lists).
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, sleep } = require("./reptile-app-rig.js");
const WWW = path.join(__dirname, "../apps/reptile/www");
const CFG = fs.readFileSync(path.join(WWW, "config.js"), "utf8");
const MAIL = JSON.parse(CFG.slice(CFG.indexOf("{"), CFG.lastIndexOf("}") + 1)).feedbackEmail;
(async () => {
  const backs = [], copied = [];
  const t = await boot({}, undefined, (w) => {
    w.__guideLoader = async () => { for (const f of ["rguide-data.js", "rguide.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8")); };
    w.Capacitor = { Plugins: { App: { addListener(ev, fn) { if (ev === "backButton") backs.push(fn); return { remove() {} }; }, exitApp() {} }, Clipboard: { async write(o) { copied.push(o.string); } } } };
  });
  const { w, $, click, fill, toast, R } = t, D = w.document;
  const ov = () => D.getElementById("ownspov");
  const type = async (id, v) => { fill(id, v); D.getElementById(id).dispatchEvent(new w.Event("input", { bubbles: true })); await sleep(40); };
  const back = async () => { backs.forEach((f) => f()); await sleep(30); };
  const tap = async (sel) => { const el = D.querySelector(`#ownspov ${sel}`); assert.ok(el, "no " + sel); el.click(); await sleep(40); };
  assert.ok(MAIL && /@/.test(MAIL), "the app has its own support address");
  assert.ok(!R.Gate.isPro(), "free");

  // ---- the Care Guide's home and a search with no match ----
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:guide"]'); await sleep(40);
  assert.ok(/Not In The Guide\?/.test($("main").textContent) && !/Your Species/.test($("main").textContent) && $('main [data-act="ownadd"]') && $('main [data-act="ownsug"]'), "the guide's home: both buttons (no Your Species heading while there are none)");
  await type("g_q", "Cinder Ridge Kingsnake");
  assert.ok(/No Species Found/.test($("#glist").textContent), $("#glist").textContent);
  const add = $('#glist [data-act="ownadd"]'), sug = $('#glist [data-act="ownsug"]');
  assert.ok(add && /Add Your Own Species/.test(add.textContent) && sug && /Suggest It To Us/.test(sug.textContent), "no match: both ways on");
  await type("g_q", "Kingsnake");
  assert.ok(/Not Listed\?/.test($("#glist").textContent) && $('#glist [data-act="ownadd"]'), "near matches: the quiet Not Listed? line");
  await type("g_q", "Cinder Ridge Kingsnake");

  // ---- the form ----
  await click('#glist [data-act="ownadd"]'); await sleep(40);
  assert.ok(ov() && ov().getAttribute("role") === "dialog" && ov().getAttribute("aria-modal") === "true", "a full-screen dialog");
  assert.strictEqual(D.getElementById("ostitle").textContent, "Add Your Own Species");
  assert.strictEqual(D.getElementById("os_n").value, "Cinder Ridge Kingsnake", "the name typed comes along");
  assert.ok($("#app").hasAttribute("inert"), "the app behind is inert");
  for (const id of ["os_sci", "os_day_lo", "os_night_hi", "os_bask_lo", "os_rh_lo", "os_rhN_hi", "os_len_lo", "os_life_hi", "os_diet", "os_feed_baby_lo", "os_feed_adult_hi", "os_prey_grow_lo", "os_prey_adult_hi", "os_encl", "os_temp", "os_note", "os_water_lo"]) assert.ok(D.getElementById(id), "field " + id);
  for (const k of ["g", "hab", "lenU", "uvb", "zone", "lvl"]) assert.ok(ov().querySelector(`[data-osset="${k}"]`), "choice " + k);
  await tap("[data-ossave]"); assert.strictEqual(toast(), "⚠️ Not Saved: Pick A Group");
  await tap('[data-osset="g"][data-osv="Snake"]');
  assert.strictEqual(ov().querySelector('[data-osset="g"][data-osv="Snake"]').getAttribute("aria-checked"), "true");
  fill("os_day_lo", "95"); fill("os_day_hi", "80"); await tap("[data-ossave]");
  assert.strictEqual(toast(), "⚠️ Not Saved: Day Temp: Low Must Not Be Above High");
  await sleep(520); fill("os_day_lo", "78"); fill("os_day_hi", "86"); fill("os_night_lo", "70"); fill("os_night_hi", "75"); fill("os_rh_lo", "40"); fill("os_rh_hi", "60");
  fill("os_feed_adult_lo", "7"); fill("os_feed_adult_hi", "10"); fill("os_feed_baby_lo", "5"); fill("os_feed_baby_hi", "7"); fill("os_prey_grow_lo", "10"); fill("os_prey_grow_hi", "15"); fill("os_prey_adult_lo", "8"); fill("os_prey_adult_hi", "12");
  fill("os_note", "Found at a local expo; calm."); D.getElementById("os_note").dispatchEvent(new w.Event("input", { bubbles: true }));
  await tap('[data-osset="lvl"][data-osv="Beginner"]');
  assert.strictEqual(D.getElementById("os_day_lo").value, "78", "typed values survive a choice tap");
  await tap("[data-ossave]"); await sleep(40);
  assert.strictEqual(toast(), "✅ Added Cinder Ridge Kingsnake To Your Species");
  assert.ok(!$("#toastact").classList.contains("hidden"), "with Undo");
  assert.ok(!ov(), "the form closed");
  const own = R.db.settings.ownSpecies;
  assert.strictEqual(own.length, 1);
  const sp = own[0];
  assert.ok(/^my-cinder-ridge-kingsnake-/.test(sp.id));
  assert.strictEqual(JSON.stringify([sp.g, sp.day, sp.night, sp.rh, sp.feed, sp.prey, sp.lvl, sp.own]), JSON.stringify(["Snake", [78, 86], [70, 75], [40, 60], { baby: [5, 7], adult: [7, 10] }, { grow: [10, 15], adult: [8, 12] }, "Beginner", true]));
  // its guide page
  assert.ok($(".sheet") && /Cinder Ridge Kingsnake/.test($("#shtitle").textContent), "its guide page opened");
  const page = $(".sheet").textContent;
  assert.ok(/⭐ Your Species: the values you entered/.test(page) && /Day Temp78–86 °F/.test(page) && /Feeding \(Adult\)Every 7–10 Days/.test(page), page);
  assert.ok(!/None Needed|Fully Aquatic/.test(page), "nothing claimed that wasn't entered");
  assert.ok($('.sheet [data-act="ownedit"]') && $('.sheet [data-act="ownsugid"]') && $('.sheet [data-act="gapply"]') && $('.sheet [data-act="gcompare"]'));
  await click('.sheet [data-act="close"]');
  await type("g_q", "cinder");
  assert.ok(/Cinder Ridge Kingsnake/.test($("#glist").textContent) && /⭐ Your Species/.test($("#glist").textContent), "search finds it, marked Your Species");
  await type("g_q", "");
  assert.ok(/Your Species/.test($("main").textContent) && $('main [data-act="gshow"][data-id="' + sp.id + '"]'), "listed under Your Species");

  // ---- a duplicate, a built-in name ----
  await click('main [data-act="ownadd"]'); fill("os_n", "ball python"); await tap('[data-osset="g"][data-osv="Snake"]'); await tap("[data-ossave]");
  assert.strictEqual(toast(), "⚠️ Not Saved: Ball Python Is Already In The Guide");
  fill("os_n", "cinder ridge kingsnake"); await sleep(520); await tap("[data-ossave]"); // (after the double-tap guard)
  assert.strictEqual(toast(), "⚠️ Not Saved: You Already Have A Species Called Cinder Ridge Kingsnake");
  await tap("[data-oscancel]"); assert.ok(!ov()); assert.strictEqual(toast(), "✅ Cancelled: Not Added");
  assert.ok(!$("#app").hasAttribute("inert"), "the app is usable again");

  // ---- Add An Animal: a species the guide doesn't have ----
  await click('[data-act="tab"][data-t="animals"]'); await click('main [data-act="addanimal"]');
  fill("a_name", "Smudge"); await type("a_species", "Ember Spot Gecko");
  assert.ok(/Not in the guide yet/.test($("#a_sugg").textContent) && $('#a_sugg [data-act="ownadd"]') && $('#a_sugg [data-act="ownsug"]'), $("#a_sugg").textContent);
  await click('#a_sugg [data-act="ownadd"]'); await sleep(40);
  assert.strictEqual(D.getElementById("os_n").value, "Ember Spot Gecko");
  await tap('[data-osset="g"][data-osv="Gecko"]'); fill("os_day_lo", "75"); fill("os_day_hi", "88"); fill("os_feed_adult_lo", "2"); fill("os_feed_adult_hi", "4");
  await tap("[data-ossave]"); await sleep(40);
  assert.strictEqual(toast(), "✅ Added Ember Spot Gecko To Your Species");
  assert.ok($(".sheet") && D.getElementById("a_name").value === "Smudge", "back on the animal form, what was typed kept");
  const gid = R.db.settings.ownSpecies.find((x) => x.n === "Ember Spot Gecko").id;
  assert.strictEqual(D.getElementById("a_species").value, "Ember Spot Gecko"); assert.strictEqual(D.getElementById("a_guide").value, gid);
  assert.strictEqual(D.getElementById("a_t_tDay_0").value, "75"); assert.strictEqual(D.getElementById("a_feed").value, "3", "its targets and feeding filled");
  assert.ok(/Using The Ember Spot Gecko Care Guide/.test($("#a_sugg").textContent));
  await click('[data-act="save"]'); await sleep(40);
  assert.strictEqual(toast(), "✅ Added Smudge");
  const smudge = R.model.animals.find((a) => a.name === "Smudge");
  assert.strictEqual(smudge.guide, gid); assert.strictEqual(smudge.group, "lizard");

  // ---- Suggest It To Us: the email, then (no email app) the text with Copy ----
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:guide"]'); await sleep(30);
  await click(`main [data-act="gshow"][data-id="${gid}"]`); await sleep(30);
  await click('.sheet [data-act="ownsugid"]');
  assert.strictEqual(toast(), "✉️ Opening Email…");
  assert.ok(w.__lastMail.startsWith(`mailto:${MAIL}?subject=Species%20Suggestion%3A%20Ember%20Spot%20Gecko&body=`), w.__lastMail);
  const body = decodeURIComponent(w.__lastMail.split("&body=")[1]);
  assert.ok(/Please add Ember Spot Gecko to the Corkbark guide\./.test(body) && /Group: Gecko/.test(body) && /Day Temp: 75–88 °F/.test(body) && /Sent from Corkbark\./.test(body), body);
  await sleep(1600);
  assert.ok(ov() && D.getElementById("ostitle").textContent === "Suggest It To Us" && D.getElementById("osmailtext"), "still here: the text instead");
  assert.ok(ov().textContent.includes(MAIL) && /doesn't send anything itself/.test(ov().textContent));
  await tap("[data-oscopy]"); assert.strictEqual(toast(), "📋 Copied: Paste It Into Any Email");
  assert.ok(copied[0].startsWith(`To: ${MAIL}\nSubject: Species Suggestion: Ember Spot Gecko\n\n`));
  await back(); assert.ok(ov() && D.getElementById("os_n"), "Back: from the text to the form");
  await back(); assert.ok(!ov(), "Back again: closed"); assert.strictEqual(toast(), "✅ Closed: Not Added");
  // (from the guide's no-match: just the name)
  await click('.sheet [data-act="close"]');
  await type("g_q", "Quartz Tree Frog"); await click('#glist [data-act="ownsug"]');
  assert.strictEqual(toast(), "✉️ Opening Email…"); assert.ok(/Species%20Suggestion%3A%20Quartz%20Tree%20Frog/.test(w.__lastMail));
  await sleep(1600); assert.ok(ov()); await back(); await back(); assert.ok(!ov());
  await type("g_q", "");

  // ---- Edit, Delete (says who uses it), Undo ----
  await click(`main [data-act="gshow"][data-id="${gid}"]`); await sleep(30);
  await click('.sheet [data-act="ownedit"]'); await sleep(40);
  assert.strictEqual(D.getElementById("ostitle").textContent, "Edit Your Species");
  assert.strictEqual(D.getElementById("os_day_hi").value, "88");
  fill("os_day_hi", "90"); await tap("[data-ossave]"); await sleep(30);
  assert.strictEqual(toast(), "✅ Saved Changes To Ember Spot Gecko");
  assert.ok(/75–90 °F/.test($(".sheet").textContent), "its page shows the change");
  assert.strictEqual(R.db.settings.ownSpecies.find((x) => x.id === gid).day[1], 90);
  await click('.sheet [data-act="ownedit"]'); await sleep(40);
  await tap("[data-osdel]");
  assert.ok(/Delete Ember Spot Gecko\?/.test(ov().textContent) && /1 animal uses it \(Smudge\)/.test(ov().textContent), ov().textContent);
  await tap("[data-osdelno]"); assert.strictEqual(toast(), "✅ Kept: Nothing Deleted"); assert.ok(ov());
  await tap("[data-osdel]"); await tap("[data-osdelyes]"); await sleep(30);
  assert.strictEqual(toast(), "✅ Deleted Ember Spot Gecko");
  assert.ok(!ov() && !$(".sheet"), "the form and its page closed");
  assert.ok(!R.db.settings.ownSpecies.some((x) => x.id === gid));
  assert.strictEqual(R.model.animals.find((a) => a.name === "Smudge").guide, gid, "the animal keeps everything");
  assert.strictEqual(R.model.animals.find((a) => a.name === "Smudge").tgt.tDay[0], 75);
  await click('[data-act="toastundo"], #toastact'); await sleep(40);
  assert.ok(/Undone/.test(toast()), toast());
  assert.ok(R.db.settings.ownSpecies.some((x) => x.id === gid) && w.ReptileGuide.byId(gid), "Undo puts it back, in the guide too");

  // ---- the backup file, and a restore ----
  const file = await R.db.exportBackup(new Date());
  const doc = JSON.parse(file);
  assert.strictEqual(doc.settings.ownSpecies.length, 2, "in the backup file");
  assert.ok(!JSON.stringify(doc.lists).includes("Cinder Ridge"), "not in the lists (the link syncs only those)");
  const t2 = await boot({}, undefined, (w2) => { w2.__guideLoader = async () => { for (const f of ["rguide-data.js", "rguide.js"]) w2.eval(fs.readFileSync(path.join(WWW, f), "utf8")); }; });
  t2.R.importText(file); await t2.click('[data-act="save"]'); await sleep(60);
  assert.strictEqual(t2.R.db.settings.ownSpecies.length, 2, "a restore brings them back");
  await t2.click('[data-act="tab"][data-t="more"]'); await t2.click('[data-act="more:guide"]'); await sleep(40);
  assert.ok(/Cinder Ridge Kingsnake/.test(t2.$("main").textContent) && /Ember Spot Gecko/.test(t2.$("main").textContent));
  console.log("test4704 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
