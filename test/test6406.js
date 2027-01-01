// Siphon words a Free keeper and a beginner read (test6406, Duet E3 #2, #6, #11, #13):
// - #6: the 3-tank limit says Pro brings "a reminder for each task" (Free has the daily summary), and Edit Tank's schedule
//   hint says Phone Reminders in More send a daily summary: never that phone reminders are a Siphon Pro thing.
// - #2: Phone Reminders' per-task style says a day with more than 5 due gets the 5 most overdue plus one +N More Due Today
//   (Stephen, Jan 1 2027; was one summary).
// - #11: Set Up My First Tank with Betta says "Betta" on the finish card (with its ranges), not "Tropical Community".
// - #13: More › Tools has Species & Plant Guide; it opens the guide, and Back comes back to More.
const assert = require("assert");
const { boot, tick } = require("./onb-boot");
const A = require("./app-boot.js");
const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
(async () => {
  // #11: the guide with Betta
  {
    const e = await boot({});
    const R = e.R;
    R("guidestart").click(); await tick();
    R("gd_name").value = "Finn's Tank"; R("gd_name").dispatchEvent(new e.w.Event("input"));
    R("gdnext").click(); await tick();
    e.root().querySelector('[data-gdkind="betta"]').click(); await tick();
    R("gdnext").click(); await tick();
    e.root().querySelector('[data-gdvol="5"]').click(); await tick();
    R("gdnext").click(); await tick(300);
    const sum = e.root().querySelector(".onbsum");
    assert.ok(sum, "the finish card");
    const t = sum.textContent.replace(/\s+/g, " ");
    assert.ok(/Water Targets ?Betta ?pH 6\.5–7\.5/.test(t) && !/Tropical Community/.test(t), t);
    console.log("ok - #11");
  }
  // #6, #2, #13 in the app
  {
    const h = await A.boot({ pro: false, extra: ["app/www/plant-data.js", "app/www/plants.js", "app/www/guide.js"] });
    for (const n of ["One", "Two", "Three"]) ok(await h.send("fish_tank_update", { add: true, tank: n, changes: { group: "Fish", wcDays: 7, livestock: [] } }));
    await h.tick(80);
    const c = h.card();
    // Edit Tank's hint (Free)
    const t1 = c._model().tanks.find((x) => x.name === "One");
    Object.assign(c._state, { open: t1.uid, modal: null }); await h.render();
    await h.tap("#editbtn", 200);
    assert.strictEqual(h.sq(h.R("#ed_remhint").textContent), "Due tasks show on Today. Phone Reminders in More send a daily summary.");
    await h.tap("#edcancel", 100).catch(() => {});
    // the limit box
    const html = c._proLimitHtml ? c._proLimitHtml() : "";
    assert.ok(/Siphon Free covers 3 active tanks; planned ones don't count\. You have 3 active\. Siphon Pro unlocks unlimited tanks, past years in Money and a reminder for each task\./.test(html) && !/and phone reminders/.test(html), html.slice(0, 400));
    // Phone Reminders' style hint
    const app = require("fs").readFileSync(require("path").join(__dirname, "../app/www/app.js"), "utf8");
    assert.ok(app.includes("A day with more than ${REM_GROUP_MAX} due gets the ${REM_GROUP_MAX} most overdue and one +N More Due Today (Log It for the rest is on Today and the widget)."), "per-task style hint");
    // More › Species & Plant Guide
    Object.assign(c._state, { open: null, modal: null }); await h.render();
    h.$("nav_more").click(); await h.tick(120);
    const row = h.w.document.querySelector('#morehome [data-more="guide"]');
    assert.ok(row && /Species & Plant Guide/.test(row.textContent), "the More row");
    const tools = row.closest(".k-group"); assert.ok(tools && tools.getAttribute("aria-labelledby") === "mghtools", "under Tools");
    row.click(); await h.tick(150);
    assert.strictEqual(c._state.modal, "spguide", "the guide is open");
    await h.back(); await h.tick(150);
    assert.ok(!h.$("dataview").classList.contains("hidden"), "Back: More again");
    console.log("ok - #6, #2, #13");
  }
  console.log("test6406 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
