// Redesign B (test516): photos and Edit Tank in the app. A tank's photo on its card and on the tank page is drawn whole
// (object-fit: contain, height from the photo; never `cover` on the photo itself; the blurred copy behind it is only the
// letterbox), and the card's photo is not a second button (it opens the tank, not the viewer). A tank without a photo
// shows the placeholder. Edit Tank is grouped into sections that open and close (Basics open first; which are open is
// kept while the form is), keeps every box and saves as before; its gear labels read "Log It As" / "Also Offer".
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot({ pro: true }); await seed(h);
  const { R, RA, card } = h;
  const css = h.w.ARC.APP.CSS;
  const rule = (sel) => { const m = new RegExp(`(?:^|\\n)${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{([^}]*)\\}`).exec(css); return m ? m[1] : ""; };
  assert.ok(/object-fit: contain/.test(rule(".phthumb.phfill img.phfg")) && /height: auto/.test(rule(".phthumb.phfill img.phfg")), "the photo whole, at its own shape");
  assert.ok(!/cover/.test(rule(".phthumb.phfill img.phfg")) && !/cover/.test(rule(".phthumb.phfill.phhero img.phfg")), "never cropped");
  assert.ok(/object-fit: contain/.test(rule(".tc .fr .phthumb.phfill img.phfg")) && !/cover/.test(rule(".tc .fr .phthumb.phfill img.phfg")), "in a card's 16:10 frame, the photo whole (contain)");
  assert.ok(/blur/.test(rule(".phthumb.phfill img.phbg")), "the blurred copy behind");
  assert.ok(!/cover/.test(rule(".phthumb.phfill img.phbg")), "the blurred copy is stretched, not cropped");
  assert.ok(!/object-fit:\s*cover|background-size:\s*cover/.test(css), "no object-fit / background-size: cover anywhere in the app layout");
  // a photo painted into a card and the page
  const c = card(), rose = c._model().tanks.find((t) => t.name === "Black Rose");
  const P = h.w.ARC.photos, key = P.tankKey(rose.id), img = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==";
  c._phNewest = Object.create(null); c._phNewest[key] = { data: img }; c._phRev = P.rev;
  P.available = () => true;
  await h.tap(h.$("nav_tanks"));
  const th = R(`.tc[data-open="${rose.uid}"] .phfill`);
  assert.ok(th && th.classList.contains("phnoview"), "the card's photo");
  assert.ok(th.querySelector("img.phfg") && th.querySelector("img.phbg[aria-hidden=true]"), "drawn whole on its blurred copy");
  assert.ok(!th.hasAttribute("role") && !th.hasAttribute("tabindex"), "not a button inside the card's button");
  await h.tap(R(`.tc[data-open="${rose.uid}"] img.phfg`));
  assert.ok(R("#ov .tpage") && !c._pv, "a tap on the photo opens the tank");
  const hero = R(".tpage .phhero");
  assert.ok(hero && hero.querySelector("img.phfg") && hero.getAttribute("role") === "button" && /View Photos/.test(hero.getAttribute("aria-label")), "the page's photo opens the viewer");
  await h.tap("#close");
  const bowl = c._model().tanks.find((t) => t.name === "Murder Bowl");
  assert.ok(R(`.tc[data-open="${bowl.uid}"] .noph`), "no photo: the placeholder");
  // Edit Tank
  await h.tap(R(`.tc[data-open="${rose.uid}"]`)); await h.tap("#tpmenu"); await h.tap('[data-proxy="editbtn"]');
  const secs = RA("details.esect").map((d) => [d.dataset.esec, d.open]);
  assert.deepStrictEqual(secs.map((x) => x[0]), ["basics", "schedule", "livestock", "gear", "water", "doses", "plants"]);
  assert.deepStrictEqual(secs.filter((x) => x[1]).map((x) => x[0]), ["basics"], "Basics open first");
  for (const id of ["ed_name", "ed_group", "ed_wcDays", "ed_testDays", "ed_feedDays", "ed_food", "ed_waterPreset", "rows_ls", "rows_gear", "rows_wp", "rows_dose"]) assert.ok(R(`#${id}`), `#${id} still there`);
  const gear = R('details[data-esec="gear"]'); gear.open = true; gear.dispatchEvent(new h.w.Event("toggle")); await h.tick();
  assert.ok(/Log It As/.test(gear.textContent) && !/Button Says|Second Button/.test(R("#ov").innerHTML), "Log It As / Also Offer");
  await h.render();
  assert.ok(R('details[data-esec="gear"]').open, "open sections stay open after a redraw");
  // save a change in a closed section
  R("#ed_wcDays").value = "5";
  await h.tap("#edsave", 400);
  assert.ok(/^✅/.test(h.toast()), h.toast());
  assert.strictEqual(String(h.recs("tanks").find((x) => x.summary === "Black Rose").d.wcDays), "5", "saved");
  // the dashboard (no layout) keeps one long form and its words
  const d = await boot({ pro: true, layout: false }); await seed(d);
  const r2 = d.card()._model().tanks.find((t) => t.name === "Black Rose");
  Object.assign(d.card()._state, { open: r2.uid, editing: r2.uid }); await d.render();
  assert.ok(!d.R("details.esect") && /Button Says/.test(d.R("#ov").innerHTML), "unchanged without the app layout");
  console.log("test516 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
