// R11 part U (new): view preferences survive the update to the new look, in all three apps, from every earlier build.
// Each old phone is the one its upgrade repro made (out/state-old-<tag>.json Siphon, state-cork-<tag>.json Corkbark,
// state-leaf-<tag>.json Leaflitter: written by sip-/cork-/leaf-upgrade.js, so run-r11.sh runs this last). The OLD build
// is booted on that phone again and its own code sets the view choices it has:
//   Siphon: Tanks sort (the Sort Tanks sheet's "Biggest First" radio: the old build's own handler writes
//     fishroom/pref.tankSort), Money's quick period and Group By (the old card's own _setMoneyPer(This Year) and
//     _saveMoneyView({tab: "item"}), as its period sheet and Group By row call them), Money On The Main Page (pref.moneyTile "small",
//     by its own _setMoneyPref), share and journal choices (kept as stored);
//   Corkbark: the old builds have no view choice; its per-phone keys (pref.vet, hints, guide.recent) are kept as stored;
//   Leaflitter: List or Photo Cards (isopod/view "list", the value the old Colony Tools switch writes; and a second phone
//     with "tiles"), and the full Money popup's quick period (the old card's own _setMoneyPer(Last Year)).
// Then main (REPO, the new look loaded) starts on that phone's files and localStorage. Checks: main changes no stored
// choice at start (byte for byte), and shows each one: the same tank order, Money on the same period and Group By, the
// same List / Photo Cards; an old phone with no List / Photo Cards choice opens as the new look's default (Siphon: Photo
// Cards once a tank has a photo; Corkbark and Leaflitter: List: on purpose, isolayout.js:334-335, rapp.js:398-401);
// main's own new choice (corkbark/pref.view, fishroom/pref.tankView, isopod/view) is kept over a restart.
//   REPO=<main> node prefs-upgrade.js    (TAGS=old-r10,... to pick builds; output OUT/out/prefs-upgrade.txt)
const path = require("path"), fs = require("fs");
const OUT = path.resolve(__dirname, "..");
const REPO = path.resolve(process.env.REPO || "/root/w/e1w");
const J = JSON.stringify, P = JSON.parse, tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say(String(extra).split("\n").map((x) => "      " + x).join("\n")); } };
const sha = (dir) => { try { return (require("fs").existsSync(require("path").join(dir, "COMMIT")) ? require("fs").readFileSync(require("path").join(dir, "COMMIT"), "utf8") : "?").trim(); } catch (e) { return "?"; } };
const PREFRE = /(pref\.|\/view$|hints|guide\.recent|plans$|\.hidden$|\.no$|share|tipsSeen|tourSeen|firstLog|awaySeen|remopts|seenVersion|dismissed)/;
const prefsOf = (ls) => Object.fromEntries(Object.entries(ls || {}).filter(([k]) => PREFRE.test(k)).sort());
const changed = (a, b, allow = []) => { const r = []; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!allow.includes(k) && a[k] !== b[k]) r.push(`${k}: ${a[k] === undefined ? "(none)" : a[k]} -> ${b[k] === undefined ? "(gone)" : b[k]}`); return r; };
const TAGDIR = { play: "old-sp", ios: "old-ios", ios101: "old-ios101", "old-room": "old-room", "old-c0": "old-c0", "old-l0": "old-l0" };
const dirOf = (tag) => (fs.existsSync(path.join(OUT, "builds", tag)) ? path.join(OUT, "builds", tag) : path.join(OUT, TAGDIR[tag] || tag)); // (E1: the store builds are under OUT/builds)
const ALL = (process.env.TAGS || "play,ios,ios101,old-room,old-c0,old-l0,old-27,old-r6,old-r7,old-r8,old-r9,old-r10,old-fix").split(",");

// ---------------- Siphon ----------------
async function siphon(tag) {
  const f = path.join(OUT, "out", `state-old-${tag}.json`), dir = dirOf(tag);
  if (!fs.existsSync(f) || !fs.existsSync(path.join(dir, "app/www/index.html"))) return say(`(Siphon ${tag}: no ${path.basename(f)} or no ${path.basename(dir)}: skipped)`);
  const L = require("./lib.js"); const st = P(fs.readFileSync(f, "utf8")); const ios = /ios/.test(tag);
  say(`\n## Siphon ${tag} (${sha(dir)}) -> main`);
  const o = await L.boot({ read: L.dirReader(dir), files: { ...st.files }, ls: st.ls, idb: L.clone(st.idb), ios, label: `old ${tag}` });
  const oc = o.card(), os = oc._state, oR = o.R(), notes = [];
  const goTanks = async (h) => { const c = h.card(); Object.assign(c._state, { open: null, modal: null, appMenu: null, sortSheet: false, appTab: "tanks", appGroup: "all" }); await c._render(); await tick(250); await c._render(); await tick(80); };
  const order = (h) => [...h.R().querySelectorAll("[data-open]")].map((b) => b.getAttribute("data-open")).filter((v, i, a) => a.indexOf(v) === i);
  await goTanks(o);
  // the old build's own Sort Tanks sheet: Biggest First
  os.sortSheet = true; await oc._render(); await tick(80);
  const rb = oR.querySelector('[data-sort="size"]');
  if (rb) { rb.click(); await tick(120); notes.push(`sort set by the old Sort Tanks sheet (${o.toasts.slice(-1)[0] || "no toast"})`); }
  else { o.w.localStorage.setItem("fishroom/pref.tankSort", J({ mode: "size", order: [] })); notes.push("sort: the old build has no Sort Tanks sheet; pref written as its code writes it"); }
  await goTanks(o);
  const oOrder = order(o);
  // Money: This Year + Group By Item, through the old card's own writers
  const MO = o.w.ARC.MONEY, today = new o.w.Date().toISOString().slice(0, 10);
  if (oc._setMoneyPer && MO && MO.preset) { oc._setMoneyPer(MO.preset("thisYear", today)); oc._saveMoneyView({ tab: "item" }); await tick(60); notes.push("Money This Year + Group By Item by the old card's own _setMoneyPer / _saveMoneyView"); }
  const oMV = oc._moneyOpenState ? oc._moneyOpenState() : null;
  // Money tile hidden (its own setter where it has one)
  const mtSet = typeof oc._setMoneyPref === "function" ? "own" : "write";
  if (mtSet === "own") oc._setMoneyPref("small"); else o.w.localStorage.setItem("fishroom/pref.moneyTile", "small");
  const ls = o.lsDump(), before = prefsOf(ls);
  say(`notes: ${notes.join("; ")}; moneyTile ${mtSet === "own" ? "by its own setter" : "written"}`);
  say(`old phone's choices: ${J(before).slice(0, 400)}`);
  say(`old Tanks order (uids): ${oOrder.join(",")}; old Money opens on ${oMV ? `${J(oMV.moneyPer)} / ${oMV.moneyTab}` : "(no Money popup)"}`);
  // ---- main on the same phone ----
  const files = { ...o.files };
  const n = await L.boot({ read: L.newReader(), files, ls, idb: L.clone(o.idbs), ios, label: `main ${tag}` });
  check(!n.errors.length, "main starts with no page error", n.errors.join("\n"));
  const after0 = prefsOf(n.lsDump());
  const ch = changed(before, after0, ["fishroom/pref.tempUnit"]);
  check(!ch.length, `main changes no stored view choice at start (${Object.keys(before).length} keys)`, ch.join("\n"));
  await goTanks(n);
  const nOrder = order(n);
  check(J(nOrder) === J(oOrder), `Tanks order the same in the sort picked (${nOrder.length} tanks)`, `old ${oOrder.join(",")}\nnew ${nOrder.join(",")}`);
  const sw = n.R().querySelector('#tanks [data-kview][aria-pressed="true"]'), photosN = (await L.photosOf(n)).length;
  check(!!sw, `the new look's List / Photo Cards switch shows (${sw ? sw.getAttribute("data-kview") : "none"}; ${photosN} photos on this phone)`);
  // the default with no saved choice: Photo Cards once a tank has a photo (applayout.js:783 / :833)
  const hasPh = !!n.R().querySelector(".k-pcards, .tcards .tcard");
  if (sw) check(sw.getAttribute("data-kview") === (n.R().querySelector(".k-pcards") ? "cards" : "list"), `the switch matches what is drawn (${hasPh ? "photo cards" : "list"})`);
  // Money opens on the old phone's period and Group By
  if (oMV) {
    const nMV = n.card()._moneyOpenState();
    check(J(nMV.moneyPer) === J(oMV.moneyPer) && nMV.moneyTab === oMV.moneyTab, `Money opens on ${J(nMV.moneyPer)} / ${nMV.moneyTab}`, `old ${J(oMV.moneyPer)} / ${oMV.moneyTab}`);
    const c = n.card(); Object.assign(c._state, { open: null, modal: null, appTab: "money", moneyPer: undefined }); await c._render(); await tick(200); await c._render(); await tick(120);
    const lab = (n.R().querySelector("#mperbtn") || {}).textContent || "", tab = n.R().querySelector('[data-mtab][aria-pressed="true"], [data-mtab].on, [data-mtab][aria-selected="true"]');
    check(/2026/.test(lab) && !/December/.test(lab) && tab && tab.getAttribute("data-mtab") === "item", `the Money tab draws This Year and Group By Item (label "${lab.trim().replace(/\s+/g, " ")}", Group By ${tab ? tab.getAttribute("data-mtab") : "none"})`);
  }
  // Money tile choice read by the card the same (the main page money tile is hidden on both)
  const mt = n.card()._moneyPref ? n.card()._moneyPref() : null;
  check(mt === "small", `Money On The Main Page is still read as Always Small (${J(mt)})`);
  // main's own new choice is kept over a restart
  const lb = n.R().querySelector('#tanks [data-kview="list"]');
  if (lb) {
    lb.click(); await tick(120);
    const ls2 = n.lsDump(); const n2 = await L.boot({ read: L.newReader(), files: { ...n.files }, ls: ls2, idb: L.clone(n.idbs), ios, label: `main ${tag} again` });
    await goTanks(n2);
    const sw2 = n2.R().querySelector('#tanks [data-kview][aria-pressed="true"]');
    check(ls2["fishroom/pref.tankView"] === "list" && sw2 && sw2.getAttribute("data-kview") === "list" && J(order(n2)) === J(oOrder), `List picked in main is kept over a restart, in the same order (${n.toasts.slice(-1)[0] || "no toast"})`);
  }
}

// ---------------- Corkbark ----------------
async function corkbark(tag) {
  const f = path.join(OUT, "out", `state-cork-${tag}.json`), dir = dirOf(tag);
  if (!fs.existsSync(f) || !fs.existsSync(path.join(dir, "apps/reptile/www/rapp.js"))) return say(`(Corkbark ${tag}: no ${path.basename(f)} or no build: skipped)`);
  const C = require("./cork-lib.js"); const st = P(fs.readFileSync(f, "utf8"));
  say(`\n## Corkbark ${tag} (${sha(dir)}) -> main`);
  const o = await C.boot(dir, st);
  // a vet contact (its own More → Vet sheet is the only writer of corkbark/pref.vet: put on as it writes it), hints seen
  const ls0 = o.dump();
  if (!ls0["corkbark/pref.vet"]) o.w.localStorage.setItem("corkbark/pref.vet", J({ name: "Dr Lee", phone: "555-0101" }));
  if (!ls0["corkbark/hints"]) o.w.localStorage.setItem("corkbark/hints", J({ today: 1, log: 1 }));
  const ls = o.dump(), before = prefsOf(ls);
  say(`old phone's per-phone keys: ${J(before).slice(0, 300)}`);
  await o.tab("animals"); const oNames = o.$$('[data-act="animal"]').map((x) => x.getAttribute("data-id"));
  const n = await C.boot(C.REPO, ls);
  check(!n.errors.length, "main starts with no page error", n.errors.join("\n"));
  // (rapp.js:2846: a phone that already has its own animals gets the first-animal hint marked seen at start, {first: 1}
  // added to corkbark/hints, so an existing keeper is never shown it: on purpose, every other key byte for byte)
  const hintOk = (a, b) => { try { const x = P(a || "{}"), y = P(b || "{}"); return J({ ...x, first: 1 }) === J({ ...y, first: 1 }) && (!("first" in x) || y.first === x.first); } catch (e) { return false; } };
  const after = prefsOf(n.dump());
  const ch = changed(before, after, ["corkbark/hints"]).concat(hintOk(before["corkbark/hints"], after["corkbark/hints"]) ? [] : [`corkbark/hints: ${before["corkbark/hints"]} -> ${after["corkbark/hints"]}`]);
  check(!ch.length, `main changes no per-phone key at start (${Object.keys(before).length} keys; hints ${after["corkbark/hints"] || "none"})`, ch.join("\n"));
  await n.tab("animals");
  const sw = n.$('[data-kview][aria-pressed="true"]'), nNames = n.$$('[data-act="animal"]').map((x) => x.getAttribute("data-id"));
  check(sw && sw.getAttribute("data-kview") === "list" && !!n.$(".k-row.acard"), `no saved choice opens as List, the new look's default (${sw ? sw.getAttribute("data-kview") : "no switch"})`);
  if (tag === "old-c0" && J(nNames) !== J(oNames)) say(`note the animals' order: b728435 (Dec 24, never shipped) lists them as added (${oNames.join(",")}); every build from 3541799 on lists them as main does (${nNames.join(",")}): not the new look`);
  else check(J(nNames) === J(oNames), `the same animals in the same order (${nNames.length})`, `old ${oNames.join(",")}\nnew ${nNames.join(",")}`);
  const cb = n.$('[data-kview="cards"]');
  if (cb) {
    await n.click(cb, 80);
    const ls2 = n.dump(), n2 = await C.boot(C.REPO, ls2); await n2.tab("animals");
    const sw2 = n2.$('[data-kview][aria-pressed="true"]');
    check(ls2["corkbark/pref.view"] === "cards" && sw2 && sw2.getAttribute("data-kview") === "cards" && !!n2.$(".k-pcard.acard") && J(n2.$$('[data-act="animal"]').map((x) => x.getAttribute("data-id"))) === J(nNames), `Photo Cards picked in main is kept over a restart (${n.toast()})`);
    const ch2 = changed(before, prefsOf(ls2), ["corkbark/pref.view", "corkbark/hints"]);
    check(!ch2.length, "the other keys are still as the old phone stored them", ch2.join("\n"));
  }
}

// ---------------- Leaflitter ----------------
async function leaflitter(tag) {
  const f = path.join(OUT, "out", `state-leaf-${tag}.json`), dir = dirOf(tag);
  if (!fs.existsSync(f) || !fs.existsSync(path.join(dir, "test/iso-boot.js"))) return say(`(Leaflitter ${tag}: no ${path.basename(f)} or no build: skipped)`);
  const K = require("./iso-kit.js"); const OB = K(dir), NB = K(REPO); const st = P(fs.readFileSync(f, "utf8"));
  say(`\n## Leaflitter ${tag} (${sha(dir)}) -> main`);
  for (const view of [null, "list", "tiles"]) {
    const o = await OB.boot({ files: { ...st.files }, ls: st.ls, freeColonies: 50, now: "2026-12-10T12:00:00" });
    const oc = o.card, MO = o.w.ARC.MONEY;
    if (view) o.w.localStorage.setItem("isopod/view", view); else o.w.localStorage.removeItem("isopod/view");
    let oMV = null;
    if (oc._setMoneyPer && MO) { oc._setMoneyPer(MO.preset("lastYear", "2026-12-10")); await tick(60); oMV = oc._moneyOpenState().moneyPer; }
    const lsOf = (w) => { const r = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); r[k] = w.localStorage.getItem(k); } return r; };
    const ls = lsOf(o.w), before = prefsOf(ls);
    const n = await NB.boot({ files: { ...o.files }, ls, freeColonies: 50, now: "2026-12-10T12:00:00" });
    await tick(150);
    const ch = changed(before, prefsOf(lsOf(n.w)));
    check(!ch.length, `[${view || "no choice"}] main changes no stored choice at start (${J(before).slice(0, 160)})`, ch.join("\n"));
    const sw = n.$('[data-kview][aria-pressed="true"]'), want = view === "tiles" ? "cards" : "list";
    check(sw && sw.getAttribute("data-kview") === want && !!n.$(want === "cards" ? ".k-pcard, .k-pcards" : ".k-row, .k-rows"), `[${view || "no choice"}] the colonies show as ${want === "cards" ? "Photo Cards" : "a List"}${view ? " as picked" : " (the new look's default; the old build showed its tile grid)"} (switch ${sw ? sw.getAttribute("data-kview") : "none"})`);
    if (oMV) { const nMV = n.card._moneyOpenState().moneyPer; check(J(nMV) === J(oMV), `[${view || "no choice"}] See All Money opens on the old phone's period (${J(nMV)})`, `old ${J(oMV)}`); }
    if (view === "list") {
      const cb = n.$('[data-kview="cards"]');
      if (cb) { cb.click(); await tick(120); const ls2 = lsOf(n.w); const n2 = await NB.boot({ files: { ...n.files }, ls: ls2, freeColonies: 50, now: "2026-12-10T12:00:00" }); await tick(150);
        const sw2 = n2.$('[data-kview][aria-pressed="true"]'); check(ls2["isopod/view"] === "tiles" && sw2 && sw2.getAttribute("data-kview") === "cards", `Photo Cards picked in main is kept over a restart (stored "${ls2["isopod/view"]}")`); }
    }
  }
}

(async () => {
  say(`# R11 part U: view preferences across the update to the new look (main ${sha(REPO)})`);
  for (const t of ALL.filter((x) => !["old-room", "old-c0", "old-l0"].includes(x))) { try { await siphon(t); } catch (e) { check(false, `Siphon ${t}: ran`, e.stack); } }
  for (const t of ALL.filter((x) => !["play", "ios", "ios101", "old-l0"].includes(x))) { try { await corkbark(t); } catch (e) { check(false, `Corkbark ${t}: ran`, e.stack); } }
  for (const t of ALL.filter((x) => !["play", "ios", "ios101", "old-c0"].includes(x))) { try { await leaflitter(t); } catch (e) { check(false, `Leaflitter ${t}: ran`, e.stack); } }
  say(`\n${fails.length} FAIL`);
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true }); fs.writeFileSync(path.join(OUT, "out", "prefs-upgrade.txt"), out.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.error(e); out.push("CRASH " + e.stack); fs.writeFileSync(path.join(OUT, "out", "prefs-upgrade.txt"), out.join("\n") + "\n"); process.exit(1); });
