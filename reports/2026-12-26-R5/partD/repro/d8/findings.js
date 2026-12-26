// D8: one check per finding in the report (numbers match the report). Each prints what it found; "FOUND" means the
// problem is there on this build, "ok" means it isn't.
//   REPO=<checkout> node findings.js  → prints (run-all.sh saves it as out/findings.txt)
const L = require("./lib.js"), SEED = require("./seeds.js");
const say = (n, ok, msg) => console.log(`${n}. ${ok ? "FOUND" : "ok   "} ${msg}`);
const chainOf = (e) => { const ch = []; for (let x = e; x && x.nodeType === 1; x = L.upC(x)) ch.push(x.tagName.toLowerCase() + (x.id ? "#" + x.id : "") + (typeof x.className === "string" && x.className ? "." + x.className.trim().split(/\s+/)[0] : "") + (x.getAttribute("role") ? `[role=${x.getAttribute("role")}]` : "") + (x.getAttribute("aria-modal") ? "[aria-modal]" : "") + (x.hasAttribute("inert") || x.inert === true ? "[inert]" : "")); return ch.slice(0, 5).join(" < "); };
const drawnOutside = (doc, dlg) => L.allEls(doc).filter((e) => L.rendered(e) && e.matches("button, a[href], input:not([type=hidden]), select, textarea") && e.getAttribute("tabindex") !== "-1" && !e.disabled && !L.within(e, dlg) && !e.closest("#toast") && !(function () { for (let x = e; x; x = L.upC(x)) { if (x.getAttribute && x.getAttribute("aria-hidden") === "true") return true; if ((x.hasAttribute && x.hasAttribute("inert")) || x.inert === true) return true; } return false; })());
(async () => {
  // ---------- Siphon ----------
  const h = await L.bootSiphon({ now: SEED.NOW });
  for (const [svc, data] of SEED.siphonKeeper()) await h.call(svc, data);
  h.w.eval(L.read("scripts/phone-sweep-page.js"));
  const R = () => h.root();
  await h.w.__PS.run("tank-overview");
  const dlg = R().querySelector(".modal.tpage");
  // 1: the ⋮ menu
  R().getElementById("tpmenu").click(); await L.tick(400);
  const menu = R().querySelector(".amenu"), items = [...menu.querySelectorAll("[role=menuitem]")];
  const focus = L.deepActive(h.d);
  say(1, !L.within(menu, dlg), `tank page ⋮ menu: ${chainOf(menu)}; dialog: ${chainOf(dlg)}; ${items.filter((i) => L.within(i, dlg)).length} of ${items.length} items inside the aria-modal dialog; focus on "${L.accName(focus)}" (inside the dialog: ${L.within(focus, dlg)}); page behind the menu inert: ${R().getElementById("ov").hasAttribute("inert")}`);
  const onlyHere = items.map((i) => L.accName(i)).filter((n) => !L.allEls(dlg).some((e) => e.matches("button") && L.rendered(e) && L.accName(e) === n));
  console.log(`   items with no other button on the tank page: ${onlyHere.join(", ")}`);
  await h.back();
  // 2: the tank page's Log button
  const fab = R().getElementById("tpfab");
  say(2, fab && !L.within(fab, R().querySelector(".modal.tpage")), `tank page Log button: ${fab ? chainOf(fab) : "none"} (outside the aria-modal dialog)`);
  // 3: Away Dates and the Pet Sitter Sheet leave the page behind reachable
  for (const sc of ["away-dates", "pet-sitter"]) {
    await h.w.__PS.run(sc); const ov = h.d.getElementById(sc === "away-dates" ? "awayov" : "sitterov");
    const out = ov ? drawnOutside(h.d, ov) : [];
    say(3, out.length > 0, `Siphon ${sc}: ${ov ? chainOf(ov) : "no overlay"}; ${out.length} controls drawn behind it, not inert or aria-hidden (first: ${out[0] ? L.who(out[0]).slice(0, 50) : "-"})`);
  }
  // 4: Pro sheet / Quick Tips / Report A Problem leave the bottom bar reachable
  for (const sc of ["pro-paywall", "quick-tips", "report-problem"]) {
    await h.w.__PS.run(sc); const nav = h.d.getElementById("appnav");
    say(4, nav && L.rendered(nav) && !nav.hasAttribute("inert"), `Siphon ${sc}: bottom bar #appnav drawn and not inert (${[...nav.querySelectorAll("button")].map((b) => L.accName(b)).join(" / ")})`);
  }
  await h.w.__PS.reset();
  // 9: Money tab: focus goes to the bar's title, which is inside the inert ha-card
  h.d.getElementById("nav_money").click(); await L.tick(700);
  const a = L.deepActive(h.d), hc = R().querySelector("ha-card.app");
  say(9, a && hc && hc.hasAttribute("inert") && L.within(a, hc), `Money tab: the app moves focus to ${L.who(a)}, inside ha-card.app[inert=${hc.hasAttribute("inert")}] (a phone can't focus an inert element)`);
  // 7a: ⓘ on the livestock list points at a missing id
  await h.w.__PS.run("tank-livestock");
  const inf = R().getElementById("lsinfo");
  say(7, inf && !R().getElementById(inf.getAttribute("aria-controls")), `Siphon livestock ⓘ: aria-controls="${inf && inf.getAttribute("aria-controls")}", element present: ${!!(inf && R().getElementById(inf.getAttribute("aria-controls")))} (aria-expanded=${inf && inf.getAttribute("aria-expanded")})`);
  // 12: what the Tanks screen holds under the tank list for a big keeper
  await h.w.__PS.run("room-equipment"); h.d.getElementById("nav_tanks").click(); await L.tick(500);
  const heads = L.outline(R().querySelector("ha-card.app")).filter((l) => l.trim().startsWith("# ")).map((l) => l.trim().slice(2));
  say(12, heads.length > 2, `Siphon Tanks screen headings, top to bottom: ${heads.join(" | ")}`);

  // ---------- Corkbark ----------
  const C = await L.bootCorkbark({});
  await C.addAnimal("Rex", { a_feed: "7", a_acq: "2025-06-01" });
  await C.addAnimal("Kiwi", { a_feed: "10" });
  await C.click('[data-act="tab"][data-t="today"]');
  const rows = [...C.w.document.querySelectorAll("main button")].map((b) => L.accName(b)).filter((t) => /Rex|Kiwi/.test(t));
  say(5, rows.some((t) => /Rex.*Late/.test(t)), `Corkbark: Rex added today with Acquired Jun 1, 2025 and Feeds Every 7 Days; Today on the day it was added: ${JSON.stringify(rows)}`);
  const badge = C.w.document.querySelector(".nav .badge");
  say(6, badge && !badge.getAttribute("role") && badge.getAttribute("aria-label"), `Corkbark bottom tab badge: <${badge && badge.tagName.toLowerCase()} aria-label="${badge && badge.getAttribute("aria-label")}"> with no role (aria-label on a plain span isn't read by every screen reader); Siphon says "Today, N Due", Leaflitter ", N Due"`);
  const lines = [...C.w.document.querySelectorAll("main *")].map((e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim()).filter((t) => /Late|Due Today/.test(t));
  console.log(`   Corkbark Today row words: ${JSON.stringify([...new Set(lines)].slice(0, 6))}`);

  // ---------- Leaflitter ----------
  const T = await L.bootLeaflitter({});
  const deep = (sel) => L.allEls(T.w.document).filter((e) => { try { return e.matches(sel); } catch (x) { return false; } });
  const tap = async (sel) => { const e = deep(sel).find((x) => L.rendered(x)); if (!e) return false; e.click(); await L.tick(250); return true; };
  await tap("[data-app=samples]"); await L.tick(300);
  await T.tab("more"); await L.tick(200);
  for (const k of ["reminders", "privacy"]) {
    await tap(`[data-app=${k}]`); const d = deep("[role=dialog]").filter((x) => L.rendered(x)).pop();
    const out = d ? drawnOutside(T.w.document, d) : [];
    say(3, out.length > 0, `Leaflitter More → ${k}: ${d ? chainOf(d) : "no dialog"}; ${out.length} controls drawn behind it, not inert (first: ${out[0] ? L.who(out[0]).slice(0, 50) : "-"})`);
    await T.back();
  }
  await T.tab("money"); await tap("#moneyopen2"); await tap("#moneyopen"); await L.tick(200);
  const gear = deep("#msettings")[0];
  say(7, gear && !deep("#" + gear.getAttribute("aria-controls")).length, `Leaflitter Money ⚙: aria-controls="${gear && gear.getAttribute("aria-controls")}", present: ${gear ? deep("#" + gear.getAttribute("aria-controls")).length > 0 : "-"}`);
  await T.back(); await T.back();
  await T.tab("colonies"); await tap(".tile, .iso-row[data-open], [data-open]");
  const noLabel = deep("input, select, textarea").filter((e) => L.rendered(e) && e.type !== "hidden" && L.accName(e).startsWith("(placeholder)"));
  say(11, noLabel.length > 0, `Leaflitter colony popup: fields named only by a placeholder: ${noLabel.map((e) => "#" + e.id + " " + JSON.stringify(e.placeholder)).join(", ")}`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
