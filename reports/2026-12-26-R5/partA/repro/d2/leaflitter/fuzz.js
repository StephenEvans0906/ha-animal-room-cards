// D2 Leaflitter data-loss fuzzer: seeded, replayable random use of the real app (apps/isopod/src in jsdom, lib.js).
// Targeted flows, through the screens: Add Species (lines of one morph, other species, a springtail culture), the colony
// page's Log Something (every event: Count, Protein / Calcium, Split into a bin of the same line, of another line or species
// (refused) or a new bin, Selected, Loss, culture jobs), Split Into New Bins (Colony Tools), Edit Bin's Line boxes, the
// Sale form (buyer, fee, 📦 Shipped), the Sales Log's sale page (Buyer Reports DOA with a refund, shipping later), the
// Buyer Book (a buyer's note and Waiting For), Away Dates (the Pet Sitter Sheet's box) and I'm Back, Undo; plus "monkey":
// a few taps on any button on screen with the open form's fields filled at random before its save.
// Every 100 steps an export → import round trip (IsoApp.backupFile → Restore), 50 steps after each a restart.
// Invariants after every step:
//   no thrown error; every tap toasts or changes the screen
//   the app's lists in memory = what it saved; no bin count NaN, negative or a broken range
//   a Split moves exactly its number: the bin it came from goes down by it and the bin it went into up by it (plain counts)
//   a Split never joins two bins Keep Lines Pure would refuse (another species, morph or line)
//   Money (the card's model, MONEY.totals All Time) = the saved Sold prices, and Bought prices + fees + DOA refunds
//   nothing saved disappears unless the step deleted it; Buyer Book entries (buyers.json) are never lost but by Undo
//   an unknown field from a newer build (zKeep, via importNew) is never dropped; Undo right after a change puts every
//   list back; export → import and a restart change nothing
"use strict";
const E = require("../engine.js");
const L = require("./lib.js");
const { Skip, pick, chance, tick, J, P, safeP, firstDiff } = E;
const DAY = 86400000;
const LISTS = ["tanks", "log", "supplies", "deleted"];
const SPECIES = [["Dairy Cow #1", "laevis"], ["Dairy Cow #2", "laevis"], ["Dairy Cow (Line B)", "laevis"], ["Rubber Ducky", "ducky"], ["Rubber Ducky #2", "ducky"], ["Zebra", "zebra"], ["Powder Orange", "po"], ["Orange Springtails", "spring"], ["dairy cow #1", "laevis"], ["Magic Potion", "mp"]];
const BUYERS = ["Sam Rivera", "Pat Lee", "sam rivera", "Jo", "Bug Barn", "<b>Kim</b>", ""];
const ymd = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const dateBack = (S, n) => ymd(S.env.now - n * DAY);
const NO_ID = /^(samples|clearsamples|keepsamples|isochshare|binlabel|lblgo|sharego|exportbtn|ex_|restorebtn|buildline|probuy|prorestore|gpick|gunlink|journal|jn|stpdf|stpng|availimg|avpng)/i;
const NO_DATA = /samples|share|label|pdf|png|pro|export|import|restore|journal|photo|feedback|privacy|studio/i;

const app = { name: "leaflitter", tapGap: 0 };
app.env = (seed) => ({ files: {}, ls: {}, now: Date.parse("2026-05-01T15:00:00") + (seed % 1000) * 60000, freeColonies: seed % 2 ? 50 : 3 });
app.boot = (env) => L.boot(env);
const R = (S) => S.h.card.shadowRoot, $ = (S, s) => R(S).querySelector(s), $$ = (S, s) => [...R(S).querySelectorAll(s)];
// (the Colony Tools overlay and its pages are in the card's shadow root; the Pet Sitter Sheet and the toast in the page)
const D$ = (S, s) => R(S).querySelector(s) || S.h.w.document.querySelector(s), D$$ = (S, s) => [...R(S).querySelectorAll(s), ...S.h.w.document.querySelectorAll(s)];
const visible = (el) => el && !el.disabled && !el.closest(".hidden") && !el.closest("[hidden]");
app.domText = (S) => R(S).innerHTML + S.h.w.document.body.innerHTML;
app.busySig = (S) => `${S.h.toasts.length}:${(S.h.files["fishroom/log.json"] || "").length}:${(S.h.files["fishroom/tanks.json"] || "").length}:${(S.h.files["buyers.json"] || "").length}`;
app.snap = (S) => {
  const f = S.h.files, out = { raw: {} };
  for (const n of LISTS) { let a = []; try { a = P(f[`fishroom/${n}.json`] || "[]"); } catch (e) { a = [{ broken: String(e) }]; } out[n] = a; out.raw[n] = f[`fishroom/${n}.json`] || "[]"; out[n + "ById"] = new Map(a.map((x) => { const d = safeP(x.description); return [String(d.id != null ? d.id : `uid:${x.uid}`), { it: x, d }]; })); }
  const bk = Object.keys(f).find((k) => /buyers\.json$/.test(k)); out.buyersRaw = bk ? f[bk] : "";
  try { out.buyers = P(out.buyersRaw || "null"); } catch (e) { out.buyers = { broken: true }; }
  return out;
};
const toolOpen = (S) => !!D$(S, "#isotoolov");
async function home(S) {
  for (let i = 0; i < 8; i++) {
    if (toolOpen(S)) { const x = D$(S, '#isotoolov [data-isotool=""]') || D$(S, "#isotoolov .iso-x, #isotoolov [aria-label='Close']"); if (x) { await S.tap(x, "tools close", { quiet: true }); continue; } await S.h.back(); continue; }
    const so = D$(S, "#sitterov #stclose"); if (so) { await S.tap(so, "sitter close", { quiet: true }); continue; }
    const ash = S.h.w.document.getElementById("appsheet"); if (ash && !ash.classList.contains("hidden")) { await S.tap(S.h.w.document.getElementById("sheetx"), "app sheet close", { quiet: true }); if (!ash.classList.contains("hidden")) { await tick(10); S.h.w.IsoApp.closeSheet(); } continue; }
    const sh = D$(S, "#isosheet:not(.hidden) [data-sheetx], #isosheet:not(.hidden) .close"); if (sh) { await S.tap(sh, "sheet close", { quiet: true }); continue; }
    const c = $(S, "#close"); if (c && $(S, ".modal")) { S.env.now += 700; await S.tap(c, "close", { quiet: true }); if ($(S, "#close") && $(S, ".modal")) { S.env.now += 700; await S.tap($(S, "#close"), "close (discard)", { quiet: true }); } continue; }
    break;
  }
}
async function tab(S, t) { await home(S); const b = $(S, `[data-tab="${t}"]`); if (!b) throw new Skip(`no tab ${t}`); await S.tap(b, `tab ${t}`, { quiet: true }); }
const binsOf = (S) => S.lastSnap.tanks.map((x) => ({ name: x.summary, d: safeP(x.description) })).filter((b) => !b.d.archived);
async function openBin(S, r, filt = () => true) {
  await tab(S, "colonies");
  const bs = binsOf(S).filter(filt); if (!bs.length) throw new Skip("no bins");
  const b = pick(r, bs), el = $$(S, "[data-open]").find((x) => x.dataset.open === b.name);
  if (!el) throw new Skip(`bin ${b.name} not on screen`);
  await S.tap(el, `open ${b.name}`);
  if (!$(S, ".modal")) throw new Skip("no colony page");
  return b;
}
function fillForm(S, r, root, p = 0.5) {
  const els = [...root.querySelectorAll("input, select, textarea")].filter(visible);
  for (const el of els) {
    if (!chance(r, p)) continue;
    const id = el.id || "", t = el.type;
    if (t === "file" || t === "hidden") continue;
    if (el.tagName === "SELECT") { const o = [...el.options].map((x) => x.value); if (o.length) S.fill(el, pick(r, o), id); continue; }
    if (t === "checkbox") { S.fill(el, !el.checked, id); continue; }
    if (t === "date") { S.fill(el, chance(r, 0.93) ? dateBack(S, Math.floor(r() * 40) - (chance(r, 0.1) ? 4 : 0)) : "", id); continue; }
    const num = t === "number" || /decimal|numeric/.test(el.getAttribute("inputmode") || "") || /qty|count|price|fee|dead|ref|each|_n$|size|every|days/.test(id);
    if (num) S.fill(el, chance(r, 0.85) ? String(pick(r, [1, 2, 3, 5, 10, 20, 25, 40, 100, 0.5])) : pick(r, ["", "x", "-3", "0", "20-30", "lots", "1e9"]), id);
    else S.fill(el, chance(r, 0.9) ? pick(r, BUYERS.concat(["note", "Line A", "F2", "High White", "USPS"])) : pick(r, ["x".repeat(300), "🐞", "__proto__", "<img src=x onerror=1>", "A x B"]), id);
  }
}
const A = {};
A.addBin = async (S, r) => {
  await tab(S, "colonies");
  if (binsOf(S).length >= 9) throw new Skip("enough bins");
  await S.tap($(S, "#addbtn"), "add species");
  if (!$(S, "#newname")) throw new Skip("no add form (limit?)");
  const [n] = pick(r, SPECIES);
  const k = $(S, "#newkind"); if (k && /spring/i.test(n)) { const o = [...k.options].map((x) => x.value); if (o.includes("springtail")) S.fill(k, "springtail", "kind"); }
  S.fill($(S, "#newname"), n + (chance(r, 0.25) ? ` ${Math.floor(r() * 9)}` : ""), "name");
  S.fill($(S, "#newcount"), pick(r, ["100", "40", "20-30", "", "lots", "0", "x", "12"]), "count");
  await S.tap($(S, "#addgo"), "add");
};
// Log Something on a colony page: every event; Split into a bin of the same line, another line or species, or a new bin
A.logBin = async (S, r) => {
  const b = await openBin(S, r);
  const ev = $(S, "#ev"); if (!ev) throw new Skip("no log form");
  const evs = [...ev.options].map((o) => o.value);
  const e = chance(r, 0.35) && evs.includes("Split") ? "Split" : pick(r, evs);
  S.fill(ev, e, "event"); await S.settle();
  const before = S.lastSnap;
  if (e === "Split") {
    const fs = $(S, "#fsplit"); if (!fs) throw new Skip("no Into");
    const o = [...fs.options].map((x) => x.value), into = chance(r, 0.3) ? "\u0001new" : pick(r, o);
    S.fill(fs, into, "into"); await S.settle();
    if (into === "\u0001new" && $(S, "#fsplitnew")) S.fill($(S, "#fsplitnew"), chance(r, 0.6) ? `${b.name.replace(/ #\d+$/, "")} #${2 + Math.floor(r() * 8)}` : pick(r, ["", b.name, "Zebra"]), "new bin");
    S.split = { from: b.name, into: into === "\u0001new" ? ($(S, "#fsplitnew") || {}).value : into };
  }
  if ($(S, "#qty")) S.fill($(S, "#qty"), pick(r, ["5", "10", "1", "20", "0", "", "x", "500", "3-5"]), "qty");
  if (chance(r, 0.25) && $(S, "#fnote")) S.fill($(S, "#fnote"), pick(r, ["kept the whitest", "", "mites on lid"]), "note");
  if (chance(r, 0.2) && $(S, "#fdate")) S.fill($(S, "#fdate"), dateBack(S, Math.floor(r() * 20)), "date");
  for (const c of $$(S, ".modal [data-chip], .modal [data-pk], .modal [data-food], .modal [data-cause]")) if (chance(r, 0.15)) await S.tap(c, "chip", { quiet: true });
  await S.tap($(S, "#logbtn"), `log ${e}`);
  if (/Tap Log Again|Same Line\?/.test(S.lastToast()) && chance(r, 0.7)) await S.tap($(S, "#logbtn"), `log ${e} (again)`);
};
A.quick = async (S, r) => {
  const b = await openBin(S, r);
  const q = $$(S, ".modal button").filter((x) => /Misted|Protein|Calcium/.test(x.textContent) && !x.id);
  if (!q.length) throw new Skip("no quick buttons");
  await S.tap(pick(r, q), "quick");
};
A.splitNew = async (S, r) => {
  await tab(S, "colonies");
  await S.tap($(S, '[data-isotool="tools"]'), "colony tools");
  const sp = D$(S, '#isotoolov [data-isotool="split"]'); if (!sp || sp.disabled) throw new Skip("no Split Into New Bins (no colony yet)");
  await S.tap(sp, "split into new bins");
  const from = D$(S, "#sp_from"); if (!from) throw new Skip("no split form");
  const o = [...from.options].map((x) => x.value).filter(Boolean); if (o.length) S.fill(from, pick(r, o), "from");
  S.fill(D$(S, "#sp_n"), pick(r, ["1", "2", "3", "0", "x"]), "n"); S.fill(D$(S, "#sp_each"), pick(r, ["5", "10", "50", "0", "", "x"]), "each");
  await S.tap(D$(S, "#sp_go"), "split go");
};
A.editBin = async (S, r) => {
  const b = await openBin(S, r);
  await S.tap($(S, "#editbtn"), "edit bin");
  if (!$(S, "#edsave")) throw new Skip("no edit form");
  if (chance(r, 0.5) && $(S, "#ed_line")) S.fill($(S, "#ed_line"), pick(r, ["Line A", "line b", "", "A x B", "Line A"]), "line");
  if (chance(r, 0.3) && $(S, "#ed_gen")) S.fill($(S, "#ed_gen"), pick(r, ["F1", "f2", "", "x"]), "gen");
  if (chance(r, 0.3) && $(S, "#ed_selFor")) S.fill($(S, "#ed_selFor"), pick(r, ["High White", ""]), "selFor");
  if (chance(r, 0.25)) fillForm(S, r, $(S, ".modal"), 0.15);
  await S.tap($(S, "#edsave"), "save bin");
};
A.sale = async (S, r) => {
  await tab(S, "money");
  const sale = chance(r, 0.7);
  await S.tap($(S, sale ? "#saleopen" : "#buyopen"), sale ? "sale" : "purchase");
  const m = $(S, ".modal"); if (!m) throw new Skip("no money form");
  if (sale) {
    const sf = $(S, "#sfor"); if (sf) { const o = [...sf.options].map((x) => x.value); if (o.length) S.fill(sf, pick(r, o), "for"); await S.settle(); }
    if (chance(r, 0.15) && $(S, "#stype")) { S.fill($(S, "#stype"), "Traded", "type"); await S.settle(); }
    S.fill($(S, "#sqty"), pick(r, ["10", "5", "1", "0", "", "x", "999"]), "qty");
    if ($(S, "#sprice")) S.fill($(S, "#sprice"), pick(r, ["60", "25.50", "0", "", "x"]), "price");
    if ($(S, "#sbuyer")) S.fill($(S, "#sbuyer"), pick(r, BUYERS), "buyer");
    if ($(S, "#sfee") && chance(r, 0.4)) S.fill($(S, "#sfee"), pick(r, ["3.50", "0", "80", "x"]), "fee");
    if (chance(r, 0.3) && $(S, "#sship")) { const d = $(S, "#sship"); d.open = true; d.dispatchEvent(new S.h.w.Event("toggle")); if ($(S, "#sh_pack")) S.fill($(S, "#sh_pack"), pick(r, ["heat", "cold", ""]), "pack"); if ($(S, "#sh_date")) S.fill($(S, "#sh_date"), dateBack(S, Math.floor(r() * 4) - (chance(r, 0.1) ? 60 : 0)), "ship date"); }
    await S.tap($(S, "#ssave"), "save sale");
    if (/Again/.test(S.lastToast()) && $(S, "#ssave") && chance(r, 0.6)) await S.tap($(S, "#ssave"), "save sale (again)");
  } else {
    fillForm(S, r, m, 0.6);
    const sv = [...m.querySelectorAll("button")].find((x) => /^(bsave|psave|buysave)$/.test(x.id)) || [...m.querySelectorAll("button.primary")].pop();
    await S.tap(sv, "save purchase");
  }
};
// the Sales Log: a sale's page (Buyer Reports DOA with a refund, its delete; shipping), the Buyer Book (note, Waiting For)
A.salesLog = async (S, r) => {
  await tab(S, "colonies");
  await S.tap($(S, '[data-isotool="tools"]'), "colony tools");
  const sl = D$(S, '#isotoolov [data-isotool="sales"]'); if (!sl) throw new Skip("no Sales Log");
  await S.tap(sl, "sales log");
  const x = r();
  const buyers = D$$(S, "#isotoolov [data-isobuyer]");
  if (buyers.length && x < 0.3) {
    await S.tap(pick(r, buyers), "buyer page");
    const fs = D$$(S, "#isotoolov input, #isotoolov textarea, #isotoolov select").filter(visible);
    if (!fs.length) return;
    fillForm(S, r, D$(S, "#isotoolov"), 0.6);
    const sv = D$$(S, "#isotoolov button").filter(visible).find((b) => /Save|Add|Waiting/i.test(b.textContent)); if (sv) await S.tap(sv, "buyer save");
    return;
  }
  const rows = D$$(S, "#isotoolov [data-isosale]"); if (!rows.length) throw new Skip("no sales");
  await S.tap(pick(r, rows), "sale page");
  const doa = D$(S, '[data-isosaleform="doa"]'), ship = D$(S, '[data-isosaleform="ship"]');
  if (doa && (x < 0.8 || !ship)) {
    await S.tap(doa, "buyer reports doa");
    if (chance(r, 0.15) && D$(S, "#sd_doadel")) { await S.tap(D$(S, "#sd_doadel"), "doa remove"); return; }
    if (D$(S, "#sd_dead")) S.fill(D$(S, "#sd_dead"), pick(r, ["1", "3", "0", "11", "x", ""]), "dead");
    if (D$(S, "#sd_ref")) S.fill(D$(S, "#sd_ref"), pick(r, ["18", "5", "0", "", "80", "x"]), "refund");
    if (D$(S, "#sd_dnote") && chance(r, 0.4)) S.fill(D$(S, "#sd_dnote"), "photo sent", "note");
    await S.tap(D$(S, "#sd_doago"), "doa save");
    return;
  }
  if (!ship) throw new Skip("no ship form");
  await S.tap(ship, "add shipping");
  fillForm(S, r, D$(S, "#isotoolov"), 0.6);
  const go = D$(S, "#sd_shipgo"); if (go) await S.tap(go, "ship save");
};
// Away Dates: the Pet Sitter Sheet's Away box (More → Pet Sitter Sheet), then Today's I'm Back / Got It
A.away = async (S, r) => {
  if (chance(r, 0.45)) { await tab(S, "today"); const b = [...R(S).querySelectorAll('[data-app="awayback"], [data-app="welcomeok"]'), ...D$$(S, '[data-app="awayback"], [data-app="welcomeok"]')].filter(visible); if (b.length) { await S.tap(pick(r, b), "away button"); return; } }
  await tab(S, "more");
  const sb = [...R(S).querySelectorAll("button, [data-more], [data-app]"), ...D$$(S, "button")].filter(visible).find((x) => /Pet Sitter/.test(x.textContent));
  if (!sb) throw new Skip("no Pet Sitter Sheet row");
  await S.tap(sb, "pet sitter sheet");
  if (!D$(S, "#st_from")) throw new Skip("no sitter sheet");
  const st = Math.floor(r() * 30) - 15, len = pick(r, [0, 1, 4, 7, 20, 100]);
  S.fill(D$(S, "#st_from"), dateBack(S, -st), "from"); S.fill(D$(S, "#st_to"), chance(r, 0.9) ? dateBack(S, -(st + len)) : dateBack(S, -(st - 3)), "to");
  const sv = D$(S, "#stsave"); if (sv) await S.tap(sv, "save sitter");
  const box = D$(S, "#st_away"); if (box && chance(r, 0.7)) { S.fill(box, !box.checked, "away box"); await S.settle(); }
  const c = D$(S, "#stclose"); if (c) await S.tap(c, "close sitter", { quiet: true });
};
// a few taps on whatever the screen offers: the open popup's or sheet's buttons first; forms filled before their save
A.monkey = async (S, r) => {
  const n = 1 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    // (the app's own sheet (#appsheet), a Pet Sitter Sheet, Colony Tools or the card's popup cover the page: only their buttons)
    const ash = S.h.w.document.getElementById("appsheet"), sit = S.h.w.document.getElementById("sitterov");
    const top = sit || (ash && !ash.classList.contains("hidden") ? ash : null), tool = D$(S, "#isotoolov"), modal = $(S, ".modal");
    let bs = top ? [...top.querySelectorAll("button")] : tool ? [...tool.querySelectorAll("button")] : modal ? [...modal.querySelectorAll("button")] : [...R(S).querySelectorAll("button")];
    bs = bs.filter(visible).filter((b) => !NO_ID.test(b.id || "") && !NO_DATA.test([...b.attributes].filter((a) => a.name.startsWith("data-")).map((a) => a.value).join(" ")) && !/Share|Label|PDF|Picture|Sample|Restore|Backup|Export|Pro\b/i.test(b.textContent));
    if (!bs.length) throw new Skip("nothing to tap");
    let b = pick(r, bs);
    const key = b.id || [...b.attributes].filter((a) => a.name.startsWith("data-")).map((a) => `${a.name}=${a.value}`).join("|") || b.textContent.trim().slice(0, 16);
    if (/save|go$|logbtn|addgo/i.test(b.id || "")) { fillForm(S, r, top || tool || modal || R(S), 0.4); const again = (top || tool || R(S)).querySelector(`#${b.id}`); if (again) b = again; }
    // (Today's and the list's 💧 Done ignore a second Done within 0.9 s, by design: the rows move after each one; a person's
    // next Done comes later than the fuzzer's 0.7 s)
    if (b.dataset.tend != null || b.dataset.qlog != null) S.env.now += 300;
    // finding L4: the Pet Sitter Sheet's ‹ Back / Next › stay tappable at the first / last page and do nothing (app/www/sitter.js)
    if (/^(stpgp|stpgn2)$/.test(b.id || "") && !b.disabled) { // (R5: a disabled pager button is the L4 fix, not the finding)
      const pn = (S.h.w.document.getElementById("stpgn") || {}).textContent || ""; const m = pn.match(/(\d+)\D+(\d+)/); if (!m || (b.id === "stpgp" && m[1] === "1") || (b.id === "stpgn2" && m[1] === m[2])) { S.known["L4-sitter-pager-end"] = (S.known["L4-sitter-pager-end"] || 0) + 1; await S.tap(b, key, { quiet: true }); continue; } }
    // finding L5: after a redraw a What Was Fed chip shows unpicked while the box still holds its food; a tap then only clears it
    if (b.dataset.ffood != null) { const ff = R(S).getElementById("ffood"); if (ff && b.getAttribute("aria-pressed") !== "true" && ff.value.trim().toLowerCase() === b.dataset.ffood.toLowerCase()) { S.known["L5-food-chip-out-of-sync"] = (S.known["L5-food-chip-out-of-sync"] || 0) + 1; await S.tap(b, key, { quiet: true }); continue; } }
    await S.tap(b, key, { quiet: b.getAttribute("aria-pressed") === "true" || b.getAttribute("aria-checked") === "true" || b.getAttribute("role") === "tab" || /^data-tab/.test(key) });
  }
};
A.undo = async (S, r) => {
  const u = D$(S, "#toastact"); if (!visible(u) || D$(S, "#toast").classList.contains("hidden")) throw new Skip("no undo");
  const t = S.lastToast();
  await S.tap(u, "undo");
  if (/Restored/.test(t)) { S.zKeep = false; S.intent.wholesale = true; } // (Undo Restore: the phone as before the import)
};
A.day = async (S, r) => {
  await home(S);
  S.env.now += (1 + Math.floor(r() * 3)) * DAY + Math.floor(r() * 5) * 3600000;
  S.h.w.document.dispatchEvent(new S.h.w.Event("visibilitychange")); S.h.card._render && S.h.card._render(); await S.settle();
};
async function restoreText(S, text) {
  await S.h.w.IsoApp.restore(text); await tick(30);
  const go = S.h.w.document.getElementById("rgo");
  if (!go && /has no colonies, log or supplies/.test(S.lastToast()) && !S.lastSnap.tanks.length && !S.lastSnap.log.length) return false; // (an empty phone's backup is refused, nothing changed)
  if (!go) { S.bad("import", `restore didn't offer Restore (${S.lastToast()})`); return false; }
  await S.tap(go, "restore"); await tick(200); await S.settle();
  return true;
}
const listsOf = (snap) => { const o = {}; for (const n of ["tanks", "log", "supplies"]) o[n] = snap[n].map((x) => ({ s: x.summary, st: x.status, d: safeP(x.description) })).sort((a, b) => String(a.d.id).localeCompare(String(b.d.id)) || String(a.s).localeCompare(String(b.s))); o.buyers = snap.buyers && !(snap.buyers.b && !Object.keys(snap.buyers.b).length && Object.keys(snap.buyers).length <= 2) ? snap.buyers : null; return o; }; // (no file and an empty book are the same)
A.roundTrip = async (S, r) => {
  await home(S);
  const before = app.snap(S);
  const text = J(await S.h.w.IsoApp.backupFile());
  S.exports.push(text); if (S.exports.length > 3) S.exports.shift();
  if (!(await restoreText(S, text))) return;
  S.intent.wholesale = true; S.expect = { lists: before, why: "export → import round trip" };
};
A.importNew = async (S, r) => {
  if (!S.exports.length) throw new Skip("no backup yet");
  await home(S);
  const b = P(S.exports[S.exports.length - 1]);
  let n = 0; const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === "object") { if (typeof o.description === "string" && o.description.startsWith("{")) { const d = P(o.description); d.zKeep = `z${++n}`; o.description = J(d); } else Object.values(o).forEach(walk); } };
  walk(b); if (!n) throw new Skip("no records");
  if (!(await restoreText(S, J(b)))) return;
  S.intent.wholesale = true; S.zKeep = true;
};
A.restart = async (S, r) => {
  await home(S);
  const before = app.snap(S);
  S.env.ls = S.h.dumpLs(); S.h.close();
  S.h = await app.boot(S.env); S.errN = 0;
  S.intent.wholesale = true; S.expect = { lists: before, why: "closing and opening the app" };
};
app.A = A;
app.WEIGHTS = { monkey: 22, addBin: 4, logBin: 18, quick: 5, splitNew: 4, editBin: 4, sale: 9, salesLog: 8, away: 3, undo: 6, day: 3, roundTrip: 0.4, importNew: 0.5, restart: 0.4 };

// ---------- invariants ----------
const plainN = (c) => (typeof c === "number" ? c : typeof c === "string" && /^\d+$/.test(c.trim()) ? +c : null);
app.check = (S, before, after, F) => {
  const store = S.h.w.IsoApp && S.h.w.IsoApp.store, c = S.h.card;
  if (store && store.lists) for (const n of ["tanks", "log", "supplies"]) { const mem = J(store.lists[n] || []); if (mem !== after.raw[n]) F("shown-vs-saved", `${n}: the app holds ${(store.lists[n] || []).length} records, the phone saved ${after[n].length} (${firstDiff(store.lists[n], after[n])})`); }
  // counts
  for (const { it, d } of after.tanksById.values()) {
    const ct = d.count;
    if (ct == null || ct === "") continue;
    if (typeof ct === "number") { if (!Number.isFinite(ct) || ct < 0 || !Number.isInteger(ct)) F("count", `${it.summary}: count ${ct}`); }
    else if (typeof ct === "string") { const m = ct.match(/^\s*(\d+)\s*[-–]\s*(\d+)\s*$/); if (/^\s*-/.test(ct) || /NaN|undefined|null/.test(ct) || (m && +m[1] > +m[2])) F("count", `${it.summary}: count "${ct}"`); }
    else F("count", `${it.summary}: count of type ${typeof ct}`);
  }
  // a Split this step: its number moved, and never across lines
  const newLogs = [...after.logById.values()].filter((x) => !before.logById.has(String(x.d.id != null ? x.d.id : `uid:${x.it.uid}`))).map((x) => x.d);
  const fromQ = {}, intoQ = {};
  // (R5) stock oracle: every bin keeps the stock it started as (its guide species, else its own name without "#n"); a Split
  // into a new bin passes the source's stock on; a Split into an existing bin of another stock is counted as "R5-mixed-stock"
  // (not stopped on) with the names in the notes. Catches a line mixed through a bin whose name says another species.
  {
    S.stock = S.stock || new Map();
    const sp = (n) => String(n || "").replace(/\s*#\d+\s*$/, "").trim().toLowerCase();
    const idOf = (x) => String(x.d.id || x.it.summary), stockOf = (x) => (x.d.guide ? "g:" + x.d.guide : "n:" + sp(x.it.summary));
    for (const x of before.tanksById.values()) if (!S.stock.has(idOf(x))) S.stock.set(idOf(x), stockOf(x));
    const find = (snap, n) => [...snap.tanksById.values()].find((y) => y.it.summary === n);
    for (const e of newLogs.filter((d) => d.event === "Split" && !(S.seenIds && S.seenIds.has(String(d.id))))) {
      const inn = newLogs.find((d) => d.event === "Split In" && d.pair === e.pair); if (!inn) continue;
      const f = find(before, e.species) || find(after, e.species), ib = find(before, inn.species), ia = find(after, inn.species);
      if (!f) continue;
      if (!ib && ia) S.stock.set(idOf(ia), S.stock.get(idOf(f)) || stockOf(f));
      else if (ib && (S.stock.get(idOf(f)) || stockOf(f)) !== (S.stock.get(idOf(ib)) || stockOf(ib))) { S.known["R5-mixed-stock"] = (S.known["R5-mixed-stock"] || 0) + 1; S.notes.push(`R5-mixed-stock: Split ${e.qty} from ${e.species} (${S.stock.get(idOf(f))}) into ${inn.species} (${S.stock.get(idOf(ib))})`); }
    }
    for (const x of after.tanksById.values()) if (!S.stock.has(idOf(x))) S.stock.set(idOf(x), stockOf(x));
  }
  for (const e of newLogs.filter((d) => d.event === "Split" && !(S.seenIds && S.seenIds.has(String(d.id))))) {
    const inn = newLogs.find((d) => d.event === "Split In" && d.pair === e.pair);
    if (!inn) { F("split", `Split ${e.id} from ${e.species} has no Split In`); continue; }
    try { const lc = c._lineCheck(e.species, inn.species); if (lc && lc.block && ![...before.tanksById.values()].some((x) => x.it.summary === inn.species)) { S.known["R5-split-new-bin-named-apart"] = (S.known["R5-split-new-bin-named-apart"] || 0) + 1; } else if (lc && lc.block) F("lines", `a Split joined ${e.species} and ${inn.species}, which Keep Lines Pure refuses: ${lc.block}`); } catch (x) { /* no rule here */ }
    const q = plainN(e.qty);
    if (q == null || e.date !== ymd(S.env.now)) { fromQ[e.species] = null; continue; }
    if (fromQ[e.species] !== null) fromQ[e.species] = (fromQ[e.species] || 0) + q;
    intoQ[inn.species] = intoQ[inn.species] === null ? null : (intoQ[inn.species] || 0) + q;
  }
  // (Split Into New Bins makes several Splits from one bin in one step: their numbers add up)
  // (R5) entries an Undo Restore brings back were seen before: they are not this step's Splits
  S.seenIds = S.seenIds || new Set(); for (const x of after.logById.values()) if (x.d.id != null) S.seenIds.add(String(x.d.id));
  const binAt = (snap, n) => [...snap.tanksById.values()].find((x) => x.it.summary === n);
  for (const [n, q] of Object.entries(fromQ)) { if (q == null) continue; const f0 = binAt(before, n), f1 = binAt(after, n); if (f0 && f1 && plainN(f0.d.count) != null && plainN(f1.d.count) != null && plainN(f1.d.count) !== Math.max(0, plainN(f0.d.count) - q)) F("split", `Split ${q} from ${n}: ${f0.d.count} → ${f1.d.count}`); }
  for (const [n, q] of Object.entries(intoQ)) { if (q == null || fromQ[n] != null) continue; const i0 = binAt(before, n), i1 = binAt(after, n); if (i1 && plainN(i1.d.count) != null) { const was = i0 ? plainN(i0.d.count) : 0; if (was != null && plainN(i1.d.count) !== was + q) F("split", `Split ${q} into ${n}: ${i0 ? i0.d.count : "(new)"} → ${i1.d.count}`); } }
  // money: the card's totals against the saved entries
  try {
    const m = c._model().money, M = S.h.w.ARC.MONEY, T = M.totals(m.sales || [], m.spends || [], M.preset("all", ymd(S.env.now)));
    const starter = [...after.tanksById.values()].some((x) => +x.d.starterPrice > 0);
    let inn = 0, out = 0;
    for (const { d } of after.logById.values()) {
      if (d.type !== "event") continue;
      const p = d.price == null || d.price === "" ? null : +d.price;
      // (as the card's Money: a Sold with a price or any Traded is a sale; its fee and a DOA refund count as Spent)
      if ((d.event === "Sold" && p != null && Number.isFinite(p)) || d.event === "Traded") { inn += p != null && Number.isFinite(p) ? p : 0; /* (a trade's Total Received counts as In) */ out += (+d.fee || 0) + (d.doa && +d.doa.refund > 0 ? +d.doa.refund : 0); }
      if (d.event === "Bought" && p != null && Number.isFinite(p)) out += p;
    }
    if (!Number.isFinite(T.in) || !Number.isFinite(T.spent) || !Number.isFinite(T.net)) F("money", `Money All Time isn't a number: ${J([T.in, T.spent, T.net])}`);
    else if (!starter && (Math.abs(T.in - inn) > 0.011 || Math.abs(T.spent - out) > 0.011)) F("money", `Money All Time In ${T.in} / Spent ${T.spent}; the saved entries add up to In ${inn.toFixed(2)} / Spent ${out.toFixed(2)}`);
  } catch (e) { F("error", `Money threw: ${e && e.message}`); }
  // nothing lost
  if (!S.intent.wholesale) {
    const removing = S.taps.some((t) => /undo|del|remove|✕|archbtn|clear|sd_doadel|delete|Tap Again|wantx|x=/i.test(t));
    for (const n of ["tanks", "log", "supplies"]) for (const [id, x] of before[n + "ById"]) if (!after[n + "ById"].has(id) && !removing) F("lost", `${n} record ${x.it.summary} (${id}) is gone after ${S.cur} [${S.taps.join(", ")}]`);
    if (before.buyersRaw && !after.buyersRaw && !removing) F("lost", `buyers.json is gone after ${S.cur}`);
    const bn = (b) => (b && typeof b === "object" ? Object.keys(b.b || b.buyers || {}).length : 0);
    if (bn(after.buyers) < bn(before.buyers) && !removing) F("lost", `the Buyer Book lost entries (${bn(before.buyers)} → ${bn(after.buyers)}) after ${S.cur}`);
  }
  if (S.zKeep) for (const n of ["tanks", "log", "supplies"]) for (const [id, x] of after[n + "ById"]) if (x.d.zKeep == null) { const was = before[n + "ById"].get(id); if (was && was.d.zKeep != null) F("lost-field", `${n} record ${x.it.summary} lost the unknown field zKeep (from a newer build's backup) after ${S.cur} [${S.taps.join(", ")}]`); }
  // (a restart runs the weekly reset: a bin tended last week is due again, its status only)
  if (S.expect && S.cur === "restart") for (const x of S.expect.lists.tanks) { const y = after.tanksById.get(String(safeP(x.description).id)); if (y && x.status !== y.it.status) { x.status = y.it.status; S.note("restart: the weekly reset set a bin's status"); } }
  if (S.expect) { const a = listsOf(S.expect.lists), b = listsOf(after); for (const n of Object.keys(a)) { const d = firstDiff(a[n], b[n]); if (d) F("roundtrip", `${S.expect.why}: ${n} differ: ${d}`); } }
};
const X = E.make(app);
module.exports = { app, ...X };
if (require.main === module) X.main().catch((e) => { console.error(e); process.exit(2); });
