// Leaflitter polish: the Today badge, the Colonies stats and filters (4 colonies up), the list view grouped by species
// (remembered), More From One More Tank Studio (Siphon and Corkbark on Google Play), the logo, a tool form left by
// a tab change says Discarded Changes, and Title Case on the new sheets.
const { boot, tick, check, done, read } = require("./iso-boot");
const run = (a, svc, d) => a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: svc, service_data: d });
(async () => {
  const a = await boot();
  check(!!a.$(".iso-bar .iso-logo") && /icon-leaflitter\.png/.test(a.$(".iso-bar .iso-logo").getAttribute("src")), "the logo in Colonies' bar");
  check(!a.$(".iso-nav .nb"), "no Today badge with nothing due");
  await a.w.IsoApp.samples(); await tick(300);
  await run(a, "isopod_log", { species: "Rubber Ducky", event: "Misted & Fed", date: "2026-12-10" });
  await run(a, "isopod_log", { species: "Powder Orange", event: "Mold / Mites", note: "Mites" }); await tick(200);
  const nb = a.$('.iso-nav [data-tab="today"] .nb');
  await a.tab("today");
  const listed = a.$$('[data-tjob][aria-pressed="false"]').length; // (Dec 30 2026: the badge counts due jobs, the Tending Round's open toggles; a problem has its own count)
  check(nb && +nb.textContent === listed && listed >= 1, `Today's badge (${nb && nb.textContent}) matches what Today lists (${listed})`);
  check(/\d+ Due/.test(a.$('.iso-nav [data-tab="today"]').textContent), "the badge is in the tab's label");
  await a.tab("colonies");
  const stats = a.$(".iso-stats, .k-stats").textContent; // (the shared kit's stat strip)
  check(/3\s*Colonies/.test(stats) && /Isopods/.test(stats) && /1\s*Problem/.test(stats), `stats strip: ${stats}`);
  check(!a.$(".iso-filter"), "no filters under 4 colonies");
  for (const n of ["Zebra", "Magic Potion", "Springtail Culture"]) await run(a, "isopod_add", { species: n, count: "10" });
  await tick(200);
  check(!!a.$(".iso-filter"), "filters from 4 colonies");
  const chip = a.$('[data-isofilter="problem"]');
  check(chip && /Problems 1/.test(chip.textContent), "a Problems filter with its count");
  await a.click(chip);
  check(a.$$(".iso-app .tile, .iso-app .k-pcard, .iso-app .nmb.k-row").length === 1 && a.$(".iso-app .tile, .iso-app .k-pcard, .iso-app .nmb.k-row").dataset.open === "Powder Orange", "Problems shows just that colony");
  check(!a.$('[data-isofilter="springtail"]'), "empty filters aren't shown");
  await a.click('[data-isofilter="all"]');
  check(a.$$(".iso-app .tile, .iso-app .k-pcard, .iso-app .nmb.k-row").length === 6, "All shows every colony");
  // list view, grouped by species, remembered
  await run(a, "isopod_add", { species: "Dairy Cow (Line B) #2", count: "30" }); await tick(150);
  await a.click('.iso-app [data-kview="list"]'); // (the shared kit's List / Photo Cards switch on Colonies)
  check(a.$$(".iso-group h3.k-sect").length >= 6 && /List/.test(a.toast()), "list view on, grouped");
  const dc = a.$$(".iso-group").find((g) => /^Dairy Cow/.test(g.querySelector("h3").textContent));
  check(dc && /2 Bins · About 80/.test(dc.querySelector("h3").textContent), `Dairy Cow and its line bin in one group: ${dc && dc.querySelector("h3").textContent}`);
  check(a.w.localStorage.getItem("isopod/view") === "list", "the view is remembered");
  const tend = a.$('.iso-group [data-tend="Rubber Ducky"]');
  check(!!tend, "a quick Misted + Fed on a colony that needs it");
  await a.click(tend, 400);
  check(/Rubber Ducky/.test(a.toast()) && a.bins().find((b) => b.name === "Rubber Ducky").status === "completed", `tended from the list: ${a.toast()}`);
  await a.click(a.$('.iso-group [data-open="Zebra"]'));
  check(a.card._state.open === "Zebra", "a list row opens its colony");
  await a.back();
  // More From One More Tank Studio
  await a.tab("more");
  const more = a.$(".iso-wrap").textContent;
  check(/More From One More Tank Studio/.test(more) && /Siphon/.test(more) && /Corkbark/.test(more) && !/Coming Soon/.test(more), "the studio row");
  check(/icon-siphon\.png/.test(a.$("#isosiphon").innerHTML) && /icon-corkbark\.png/.test(a.$("#isocorkbark").innerHTML), "with the studio's icons");
  await a.click("#isosiphon");
  check(a.opened.includes("https://play.google.com/store/apps/details?id=app.siphon.tanks") && /Opening Siphon/.test(a.toast()), "Siphon opens its Google Play page and says so");
  await a.click("#isocorkbark");
  check(a.opened.includes("https://play.google.com/store/apps/details?id=app.onemoretank.reptiles") && /Opening Corkbark On Google Play/.test(a.toast()), "Corkbark opens its Google Play page and says so (E3 #9)");
  const fs = require("fs"), path = require("path");
  check(["icon-leaflitter.png", "icon-siphon.png", "icon-corkbark.png"].every((f) => fs.existsSync(path.join(__dirname, "..", "apps/isopod/src", f))), "the icons ship with the app");
  // a tool form left by a tab change
  await a.tab("colonies"); await a.click('[data-isotool="tools"]'); await a.click('#isotoolov [data-isotool="bulk"]');
  a.type("#bk_sp", "Orange Cream"); await a.tab("log");
  check(!a.$("#isotoolov") && /Discarded Changes/.test(a.toast()), "a tab change closes a typed tool form and says so");
  // the Log sheet reaches the tools
  await a.tab("colonies"); await a.click("#isofab");
  check(!!a.$('#isosheetov [data-isotool="cull"]') && !!a.$('#isosheetov [data-isotool="split"]'), "the Log sheet has Cull Or Sell Out and Split");
  await a.click('#isosheetov [data-isotool="cull"]');
  check(a.card._state.isoTool === "cull" && !a.$("#isosheetov"), "and opens them");
  await a.back();
  // Title Case on the tool sheets' headings, rows and buttons
  const bad = [];
  for (const t of ["tools", "bulk", "split", "cull", "sales"]) {
    a.w.ARC.ISOBREED.open(a.card, t); await tick(60);
    for (const el of a.$$("#isotoolov .mtitle, #isotoolov .iso-tool .nm, #isotoolov button.primary, #isotoolov .iso-btn, #isotoolov label, #isotoolov .sect2, #isotoolov .iso-chips button")) {
      const txt = (el.childNodes[0] ? el.childNodes[0].textContent : el.textContent).replace(/[^\p{L}\p{N} /+()'’-]/gu, "").trim();
      const words = txt.split(/\s+/).filter((w) => /^\p{L}/u.test(w) && !/^(of|a|an|the|and|or|to|in|on|for|at|by|from|with|as|it's)$/.test(w));
      if (words.some((w) => w[0] !== w[0].toUpperCase())) bad.push(`${t}: ${txt}`);
    }
  }
  check(!bad.length, `Title Case on the tool sheets${bad.length ? `: ${bad.slice(0, 6).join(" | ")}` : ""}`);
  // 48 px targets on the new parts
  const css = read("apps/isopod/src/isolayout.js");
  check(/\.iso-chips button \{[^}]*min-height: 48px/.test(css) && /\.iso-check \{[^}]*min-height: 48px/.test(css), "chips and the Archive check are 48 px tall");
  // Leaflitter's brown theme (Stephen, 24 Dec 2026): from the icon, in the app, its sheets, the config (splash, launcher
  // background), the widget and the privacy page; none of the earlier moss green or gold is left
  const cfg = JSON.parse(read("apps/isopod/app.config.json"));
  check(/--w-bg1: #140b06/.test(css) && /--w-gold: #b9eaa0/.test(css) && cfg.colors.bg === "#140b06" && cfg.colors.accent === "#b9eaa0", "brown background, leaf-green accent");
  const themed = ["apps/isopod/src/isolayout.js", "apps/isopod/src/index.html", "site/isopod/privacy.html", "apps/isopod/native/android/res/drawable/iso_widget_bg.xml", "apps/isopod/native/android/res/values/iso_colors.xml", "apps/isopod/native/ios/IsoWidget/IsoWidget.swift"].map(read).join("\n");
  check(!/#(1d4227|07130a|e2b65a|1b241d|c9a45c)\b|C9A45C|1B241D/i.test(themed), "no moss green or old gold left in the app's own files");
  // the dashboard never loads the breeder tools
  check(!read("build/build.js").includes("isobreed") && !read("cards/isopod-room-card.js").includes("ISOBREED"), "the dashboard bundle has no breeder tools");
  done("test1041");
})().catch((e) => { console.error(e); process.exit(1); });
