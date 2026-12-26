// R5 (r5D): one check per D8 finding, written for the fixes in 0cc597f (aria-owns instead of moving the menu, inert
// page children, Fed first, Supplies chip, ...). "STILL" = the D8 problem is still there; "fixed" = it isn't.
//   REPO=<checkout> node r5-checks.js  → prints (saved as out/d8/r5-checks.txt)
const L = require("./lib.js"), SEED = require("./seeds.js");
const say = (n, bad, msg) => console.log(`${n}. ${bad ? "STILL" : "fixed"} ${msg}`);
const inertUp = (e) => { for (let x = e; x; x = L.upC(x)) if ((x.hasAttribute && x.hasAttribute("inert")) || x.inert === true) return true; return false; };
(async () => {
  const h = await L.bootSiphon({ now: SEED.NOW });
  for (const [svc, data] of SEED.siphonKeeper()) await h.call(svc, data);
  h.w.eval(L.read("scripts/phone-sweep-page.js"));
  const R = () => h.root();
  // 1 + 2: the tank page's ⋮ menu and + Log button, owned by the dialog
  await h.w.__PS.run("tank-overview");
  let dlg = R().querySelector(".modal.tpage");
  const owns0 = (dlg.getAttribute("aria-owns") || "").split(/\s+/).filter(Boolean);
  say(2, !owns0.includes("tpfab"), `menu closed: tank page dialog aria-owns="${owns0.join(" ")}"; #tpfab exists: ${!!R().getElementById("tpfab")}, inert: ${inertUp(R().getElementById("tpfab"))}`);
  R().getElementById("tpmenu").click(); await L.tick(400);
  dlg = R().querySelector(".modal.tpage");
  const owns = (dlg.getAttribute("aria-owns") || "").split(/\s+/).filter(Boolean), menu = R().querySelector(".amenu");
  const items = [...menu.querySelectorAll("[role=menuitem]")];
  const kids = [...dlg.children], inertKids = kids.filter((c) => c.hasAttribute("inert")).length;
  const focus = L.deepActive(h.d);
  const live = L.allEls(dlg).filter((e) => L.rendered(e) && e.matches("button, a[href], input, select, textarea") && !inertUp(e));
  say(1, !(owns.includes(menu.id) && inertKids === kids.length), `menu open: dialog aria-owns="${owns.join(" ")}" (menu id "${menu.id}", ${items.length} items, all in the menu); dialog children inert ${inertKids}/${kids.length}; controls still reachable inside the dialog: ${live.length}; #tpfab inert: ${inertUp(R().getElementById("tpfab"))}; focus "${L.accName(focus)}" in menu: ${L.within(focus, menu)}; #menuclose tabindex ${R().getElementById("menuclose") && R().getElementById("menuclose").getAttribute("tabindex")}`);
  const kd = new h.w.KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true }); menu.dispatchEvent(kd); await L.tick(300);
  dlg = R().querySelector(".modal.tpage");
  console.log(`   after Escape: menu ${R().querySelector(".amenu") ? "open" : "closed"}, dialog children inert ${[...dlg.children].filter((c) => c.hasAttribute("inert")).length}, aria-owns="${dlg.getAttribute("aria-owns")}", focus "${L.accName(L.deepActive(h.d))}"`);
  // a menu item still works through the proxy while the page is inert (Edit Tank → its form)
  R().getElementById("tpmenu").click(); await L.tick(300);
  const edit = [...R().querySelectorAll(".amenu [role=menuitem]")].find((b) => /Edit Tank/.test(b.textContent));
  edit.click(); await L.tick(400);
  console.log(`   Edit Tank from the menu opens: ${(R().querySelector("#ov [role=dialog] .mtitle, #ov .mtitle") || {}).textContent || "(nothing)"}`);
  await h.back(); await h.back();
  // 3: chips (quick-chips.js has the order); 5: Tanks screen without the Supplies chip
  await h.w.__PS.reset(); h.d.getElementById("nav_tanks").click(); await L.tick(500);
  const heads = L.outline(R().querySelector("ha-card.app")).filter((l) => l.trim().startsWith("# ")).map((l) => l.trim().slice(2));
  const chips = [...R().querySelectorAll("ha-card.app button")].filter((b) => L.rendered(b) && /Suppl/i.test(L.accName(b))).map((b) => L.accName(b));
  say(5, heads.some((x) => /Supplies|General Purchases/.test(x)), `Tanks screen headings (no filter): ${heads.join(" | ")}; Supplies controls: ${JSON.stringify(chips)}`);
  // 8: Pro sheet / Quick Tips / Report A Problem cover the bottom bar
  for (const sc of ["pro-paywall", "quick-tips", "report-problem"]) {
    await h.w.__PS.run(sc); const nav = h.d.getElementById("appnav");
    say(8, nav && L.rendered(nav) && !inertUp(nav) && nav.getAttribute("aria-hidden") !== "true", `Siphon ${sc}: #appnav drawn ${L.rendered(nav)}, inert ${inertUp(nav)}, aria-hidden ${nav.getAttribute("aria-hidden")}`);
  }
  await h.w.__PS.reset();
  // 12a: livestock ⓘ aria-controls only while open
  await h.w.__PS.run("tank-livestock");
  let inf = R().getElementById("lsinfo"); const c0 = inf.getAttribute("aria-controls");
  inf.click(); await L.tick(300); inf = R().getElementById("lsinfo"); const c1 = inf.getAttribute("aria-controls");
  say("12a", c0 && !R().getElementById(c0), `Siphon livestock ⓘ: collapsed aria-controls=${JSON.stringify(c0)}; open aria-controls=${JSON.stringify(c1)} → element present ${!!(c1 && R().getElementById(c1))}`);
  // 12b: headings that hold their buttons (Siphon app)
  await h.w.__PS.run("room-equipment"); h.d.getElementById("nav_tanks").click(); await L.tick(500);
  const hb = L.allEls(R()).filter((e) => L.rendered(e) && (e.getAttribute("role") === "heading" || /^H[1-6]$/.test(e.tagName)) && e.querySelector("button"));
  say("12b", hb.length > 0, `Siphon headings with a button inside (Tanks + Supplies): ${hb.length}${hb.length ? " e.g. " + L.who(hb[0]).slice(0, 80) : ""}`);
  await h.w.__PS.reset();
  // 9: empty Money (beginner)
  const b = await L.bootSiphon({ now: SEED.NOW, pro: false });
  b.d.getElementById("nav_money").click(); await L.tick(700);
  const bm = L.allEls(b.root()).filter((e) => L.rendered(e) && e.matches("button")).map((e) => L.accName(e));
  const bars = bm.filter((t) => /: In \$0, Spent \$0/.test(t)).length;
  say(9, bars > 0, `beginner's empty Money: ${bm.length} buttons; month-bar buttons ${bars}; buttons: ${JSON.stringify(bm.slice(0, 12))}`);

  // ---------- Corkbark ----------
  const C = await L.bootCorkbark({});
  await C.addAnimal("Rex", { a_feed: "7", a_acq: "2025-06-01" });
  await C.click('[data-act="tab"][data-t="today"]');
  const rex = C.R.model.animals.find((a) => a.name === "Rex");
  const todayTxt = C.w.document.querySelector("main").textContent.replace(/\s+/g, " ");
  say(4, /Rex[^.]{0,30}Late/.test(todayTxt), `Corkbark Rex (Acquired 2025-06-01, every 7 days) on the day added: added=${rex && rex.added}; Today mentions Rex: ${/Rex/.test(todayTxt)}; text: ${JSON.stringify(todayTxt.slice(0, 160))}`);
  { const p = C.w.document.querySelector('[data-act="tab"][data-t="animals"]'); p.click(); await L.tick(150); const row = [...C.w.document.querySelectorAll("main *")].find((e) => /Rex/.test(e.textContent) && e.children.length < 6 && /Feed|Due|Next/.test(e.textContent));
    console.log(`   Rex's feeding status on Animals: ${JSON.stringify(row ? row.textContent.replace(/\s+/g, " ").trim().slice(0, 120) : "(none)")}; model due: ${JSON.stringify(rex && (rex.feedDue || rex.due || rex.nextFeed || null))}`); }
  // 10: the Today badge with something due (the samples)
  C.setNow(Date.parse("2027-01-09T15:00:00")); C.R.refresh(); C.R.render(); await C.click('[data-act="tab"][data-t="today"]'); await L.tick(200); // (Rex 9 days past its Dec 31 feed)
  const badge = C.w.document.querySelector(".nav .badge"), todayTab = C.w.document.querySelector('.nav [data-t="today"]');
  say(10, badge && badge.getAttribute("aria-label") && !badge.getAttribute("role"), `Corkbark Today tab: ${todayTab ? JSON.stringify(todayTab.outerHTML.replace(/<svg[\s\S]*?<\/svg>/g, "<svg/>").slice(0, 260)) : "(no tab)"}; name "${todayTab ? L.accName(todayTab) : ""}"`);
  // 6 (Corkbark words): Late with or without a colon on Today
  const lateWords = [...new Set((C.w.document.querySelector("main").textContent.match(/[A-Za-z ]{0,20}(?:Days?|Day) Late|Overdue[^.]{0,20}/g) || []).map((x) => x.trim()))].slice(0, 8);
  console.log(`   Corkbark Today late words (samples): ${JSON.stringify(lateWords)}`);

  // ---------- Leaflitter ----------
  const T = await L.bootLeaflitter({});
  const deep = (sel) => L.allEls(T.w.document).filter((e) => { try { return e.matches(sel); } catch (x) { return false; } });
  const tap = async (sel) => { const e = deep(sel).find((x) => L.rendered(x)); if (!e) return false; e.click(); await L.tick(250); return true; };
  await tap("[data-app=samples]"); await L.tick(300);
  const add = deep("#addbtn")[0];
  say(6, add && /Species/.test(L.accName(add)), `Leaflitter header add button: "${add && L.accName(add)}"`);
  await T.tab("money"); await tap("#moneyopen2"); await tap("#moneyopen"); await L.tick(200);
  const gear = deep("#msettings")[0]; const gc0 = gear && gear.getAttribute("aria-controls");
  if (gear) { gear.click(); await L.tick(250); }
  const gear1 = deep("#msettings")[0]; const gc1 = gear1 && gear1.getAttribute("aria-controls");
  say("12c", gc0 && !deep("#" + gc0).length, `Leaflitter Money ⚙: collapsed aria-controls=${JSON.stringify(gc0)}; open aria-controls=${JSON.stringify(gc1)} → present ${!!(gc1 && deep("#" + gc1).length)}`);
  await T.back(); await T.back();
  await T.tab("colonies"); await tap(".tile, .iso-row[data-open], [data-open]");
  const fields = deep("#qty, #fnote").filter((e) => L.rendered(e)).map((e) => `#${e.id} "${L.accName(e)}"`);
  await T.back(); await tap("#searchbtn"); const sq = deep("#sq").find((e) => L.rendered(e));
  say("12d", fields.some((f) => /placeholder/.test(f)) || (sq && /placeholder/.test(L.accName(sq))), `Leaflitter fields: ${fields.join(", ")}; search #sq "${sq ? L.accName(sq) : "(not drawn)"}"`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
