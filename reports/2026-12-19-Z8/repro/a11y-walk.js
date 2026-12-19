// O. Accessibility: walk every screen and popup of the Siphon app (app page + Fish Room card) in jsdom and list
//  1) controls with no accessible name, a placeholder-only name, or a name made only of symbols/emoji;
//  2) popup semantics (role=dialog, aria-modal, labelled title, background inert);
//  3) where focus is after a popup opens and after it closes (does it come back to the button that opened it?);
//  4) Escape and Android Back on each popup;
//  5) whether the app's toast / message box text changes while the live region is display:none.
// Run: node repro/a11y-walk.js   (REPO env var = worktree; default /root/w/c2-O). Output: repro/out/a11y-walk.json + .txt
const fs = require("fs"), path = require("path");
const { boot, tick } = require("./boot.js");
const OUT = path.join(__dirname, "..", "out");
const lines = [], found = { unnamed: [], placeholderOnly: [], symbolOnly: [], genericDup: {}, popups: [], back: [], escape: [], toast: [] };
const log = (s) => { lines.push(s); };

function txtOf(node, skip) { // text of a node, leaving out embedded controls (select options) like a browser label does
  let s = "";
  for (const c of node.childNodes) {
    if (c.nodeType === 3) s += c.textContent;
    else if (c.nodeType === 1) {
      if (skip && skip(c)) continue;
      const tag = c.tagName;
      if (tag === "SELECT" || tag === "TEXTAREA" || tag === "DATALIST" || tag === "STYLE" || tag === "SCRIPT") continue;
      if (tag === "INPUT") continue;
      if (c.getAttribute("aria-hidden") === "true") continue;
      s += " " + txtOf(c, skip) + " ";
    }
  }
  return s.replace(/\s+/g, " ").trim();
}
function accName(el) {
  const root = el.getRootNode();
  const lb = el.getAttribute("aria-labelledby");
  if (lb) { const t = lb.split(/\s+/).map((id) => root.getElementById ? root.getElementById(id) : null).filter(Boolean).map((n) => txtOf(n)).join(" ").trim(); if (t) return { name: t, from: "aria-labelledby" }; }
  const al = (el.getAttribute("aria-label") || "").trim();
  if (al) return { name: al, from: "aria-label" };
  const tag = el.tagName;
  if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") {
    let labs = [...(el.labels || [])];
    if (!labs.length && el.id && root.querySelectorAll) labs = [...root.querySelectorAll(`label[for="${el.id}"]`)];
    const t = labs.map((l) => txtOf(l)).join(" ").trim();
    if (t) return { name: t, from: "label" };
    const ti = (el.getAttribute("title") || "").trim(); if (ti) return { name: ti, from: "title" };
    const ph = (el.getAttribute("placeholder") || "").trim(); if (ph) return { name: ph, from: "placeholder" };
    return { name: "", from: "" };
  }
  const t = txtOf(el); if (t) return { name: t, from: "content" };
  const ti = (el.getAttribute("title") || "").trim(); if (ti) return { name: ti, from: "title" };
  return { name: "", from: "" };
}
const isHiddenBy = (el) => { for (let p = el; p; p = p.parentElement || (p.getRootNode && p.getRootNode().host)) { if (p.classList && p.classList.contains("hidden")) return true; if (p.hidden) return true; if (p.tagName === "DETAILS" && !p.open && el.tagName !== "SUMMARY" && p !== el && !el.closest("summary")) return true; } return false; };
const ctlSel = "button, input:not([type=hidden]), select, textarea, summary, [role=button], label.btn";
const sig = (el) => `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${[...el.attributes].filter((a) => a.name.startsWith("data-") && a.name !== "data-eid" && a.name !== "data-label").slice(0, 1).map((a) => `[${a.name}]`).join("")}${el.type && el.tagName === "INPUT" ? `[type=${el.type}]` : ""}`;
const seen = new Set();
function scan(where, root, { includeHidden = false } = {}) {
  const els = [...root.querySelectorAll(ctlSel)].filter((e) => includeHidden || !isHiddenBy(e));
  let n = 0;
  for (const el of els) {
    if (el.tagName === "INPUT" && el.type === "file") { // named through <label for=file>
      const lab = el.getRootNode().querySelector(`label[for="${el.id}"]`); if (lab) continue;
    }
    n++;
    const { name, from } = accName(el);
    const key = `${where}|${sig(el)}`;
    if (seen.has(key)) continue; seen.add(key);
    const item = { where, control: sig(el), text: (el.textContent || el.placeholder || "").trim().slice(0, 40), name };
    if (!name) found.unnamed.push(item);
    else if (from === "placeholder") found.placeholderOnly.push(item);
    else if (!/[\p{L}\p{N}]/u.test(name)) found.symbolOnly.push(item);
    if (/^(Edit|Delete|Tap Again To Delete|Change|Cancel|Log)$/.test(name)) { found.genericDup[name] = (found.genericDup[name] || 0) + 1; }
  }
  log(`${where}: ${n} controls`);
}
const focusDesc = (a) => { const sr = a.card() && a.card().shadowRoot; const ae = sr && sr.activeElement; const d = a.w.document.activeElement; return ae ? `card:${sig(ae)}${ae.dataset && ae.dataset.open ? "=" + ae.dataset.open : ""}` : d && d !== a.w.document.body ? `doc:${sig(d)}` : "body (nothing focused)"; };
const focusables = (root) => [...root.querySelectorAll("button:not([disabled]), input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, a[href], [tabindex]:not([tabindex='-1'])")].filter((e) => !isHiddenBy(e));

async function popup(a, label, open, { opener, closeId = "close" } = {}) {
  // open with the opener focused, as a keyboard / switch / screen reader user would
  const op = typeof opener === "function" ? opener() : opener;
  if (op) op.focus();
  const beforeFocus = focusDesc(a);
  await open(); await tick(60);
  const R = a.R(), ov = R.getElementById("ov");
  if (!ov) { log(`!! ${label}: popup did not open`); return; }
  const modal = ov.querySelector(".modal");
  const all = focusables(R), inside = all.filter((e) => ov.contains(e));
  const firstIn = all.indexOf(inside[0]);
  const rec = {
    popup: label, opener: beforeFocus, focusAfterOpen: focusDesc(a),
    roleDialog: !!(ov.closest("[role=dialog]") || ov.querySelector("[role=dialog],[role=alertdialog]") || ov.getAttribute("role") === "dialog"),
    ariaModal: !!R.querySelector("[aria-modal=true]"),
    titleLinked: !!R.querySelector("[aria-labelledby]"),
    backgroundStillTabbable: firstIn, // focusable page controls BEHIND the overlay that come first in Tab order
    backgroundInert: [...R.querySelectorAll("ha-card > *")].some((e) => e.hasAttribute("inert") || e.getAttribute("aria-hidden") === "true"),
  };
  scan(`popup:${label}`, ov);
  // Escape key on the focused element / the modal
  const target = R.activeElement || modal;
  target.dispatchEvent(new a.w.KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, composed: true }));
  a.w.document.dispatchEvent(new a.w.KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true }));
  await tick(30);
  rec.escapeCloses = !a.R().getElementById("ov");
  if (!rec.escapeCloses) {
    // close with ✕ and see where focus lands
    const c = a.R().getElementById(closeId);
    if (c) { c.focus(); c.click(); await tick(60); }
    rec.closedBy = closeId;
    rec.focusAfterClose = focusDesc(a);
    rec.focusReturned = rec.focusAfterClose === beforeFocus;
    if (a.R().getElementById("ov")) { // e.g. an editor goes back to the tank popup
      rec.afterCloseStillOpen = true;
      const c2 = a.R().getElementById("close"); if (c2) { c2.click(); await tick(60); }
    }
  }
  found.popups.push(rec);
}
async function backTest(a, label, open, wantGone = true) {
  await open(); await tick(60);
  const had = !!a.R().getElementById("ov");
  await a.back(); await tick(30);
  const gone = !a.R().getElementById("ov");
  found.back.push({ popup: label, opened: had, backClosedIt: gone });
  if (!gone) { const c = a.R().getElementById("close") || a.R().getElementById("edcancel"); if (c) { c.click(); await tick(60); } }
}

(async () => {
  const a = await boot();
  const R = a.R, click = async (el) => { el.click(); await tick(60); };
  // ---- main page ----
  scan("main page (card)", R());
  scan("app shell (card view, outside the card)", a.$("cardview").parentElement.querySelector("#cardview"), {});
  // ---- popups ----
  const byId = (id) => () => R().getElementById(id);
  await popup(a, "Purchase", () => click(R().getElementById("buyopen")), { opener: byId("buyopen") });
  await popup(a, "Sale", () => click(R().getElementById("saleopen")), { opener: byId("saleopen") });
  await popup(a, "Add A Tank", () => click(R().getElementById("addtankbtn")), { opener: byId("addtankbtn"), closeId: "edcancel" });
  await popup(a, "Money", () => click(R().getElementById("moneyopen")), { opener: byId("moneyopen") });
  await popup(a, "Export (from Money)", async () => { await click(R().getElementById("moneyopen")); await click(R().getElementById("moneyexport")); }, { opener: byId("moneyopen") });
  await popup(a, "Add A Supply", () => click(R().getElementById("supadd")), { opener: byId("supadd") });
  await popup(a, "Edit Supply", () => click(R().querySelector("[data-supopen]")), { opener: () => R().querySelector("[data-supopen]") });
  await popup(a, "Shrimp Water Change", () => click(R().getElementById("rackwc")), { opener: byId("rackwc") });
  const tile = () => R().querySelector('.tile[data-open="u-c40"]');
  await popup(a, "Tank popup", () => click(tile()), { opener: tile });
  // every Log Something type: the fields change
  await click(tile());
  for (const ev of ["wc", "test", "feed", "loss", "birth", "berried", "molt", "filter", "dose", "sale", "expense", "count", "added", "note", "trim"]) {
    const sel = R().getElementById("ev"); sel.value = ev; sel.dispatchEvent(new a.w.Event("change", { bubbles: true })); await tick(30);
    const ws = R().getElementById("f_what_sel"); if (ws) { ws.value = "__other__"; ws.dispatchEvent(new a.w.Event("change", { bubbles: true })); await tick(30); }
    scan(`popup:Tank popup, Log type ${ev}`, R().getElementById("ov"));
  }
  // Did You Mean
  { const sel = R().getElementById("ev"); sel.value = "added"; sel.dispatchEvent(new a.w.Event("change", { bubbles: true })); await tick(30);
    const ws = R().getElementById("f_what_sel"); ws.value = "__other__"; ws.dispatchEvent(new a.w.Event("change", { bubbles: true })); await tick(30);
    R().getElementById("f_what").value = "Neon Tetre"; R().getElementById("f_count").value = "2";
    const lb = R().getElementById("logbtn"); lb.focus(); lb.click(); await tick(80);
    const dym = R().querySelector(".dym");
    found.dym = { shown: !!dym, live: !!(dym && (dym.closest("[aria-live]") || dym.getAttribute("role"))), focusAfter: focusDesc(a), toast: a.$("toasttext").textContent };
    if (dym) scan("popup:Tank popup, Did You Mean", dym);
    const no = R().getElementById("dym_no") || [...dym.querySelectorAll("button")].pop(); if (no) await click(no);
  }
  // Graph switch, log line edit, Tank Details
  { const d = R().querySelector("details.graph"); if (d) d.open = true; scan("popup:Tank popup, graph open", R().getElementById("ov")); }
  { const e = R().querySelector("[data-editlog]"); if (e) { await click(e); scan("popup:Tank popup, log entry edit", R().getElementById("ov")); const c = R().getElementById("lecancel"); if (c) await click(c); } }
  { const det = [...R().querySelectorAll("#ov details")].find((x) => !x.classList.contains("graph")); if (det) { det.open = true; scan("popup:Tank popup, Tank Details open", R().getElementById("ov")); } }
  // delete arm state: name of the armed button
  { const d = R().querySelector("#ov [data-del]"); if (d) { await click(d); const on = R().querySelector("#ov .del.on"); found.delArmed = on ? { name: accName(on).name, live: !!on.closest("[aria-live]") } : null; } }
  await click(R().getElementById("close"));
  await popup(a, "Edit Tank", async () => { await click(tile()); await click(R().getElementById("editbtn")); }, { opener: tile, closeId: "edcancel" });
  await popup(a, "Move Livestock", async () => { await click(tile()); await click(R().getElementById("movebtn")); }, { opener: tile, closeId: "mvcancel" });
  await popup(a, "Planned tank", () => click(R().querySelector('[data-open="u-go"]')), { opener: () => R().querySelector('[data-open="u-go"]') });
  await popup(a, "Archived tank", () => click(R().querySelector('[data-open="u-og"]')), { opener: () => R().querySelector('[data-open="u-og"]') });
  // ---- Android Back on each popup ----
  await backTest(a, "Purchase", () => click(R().getElementById("buyopen")));
  await backTest(a, "Sale", () => click(R().getElementById("saleopen")));
  await backTest(a, "Add A Tank", () => click(R().getElementById("addtankbtn")));
  await backTest(a, "Money", () => click(R().getElementById("moneyopen")));
  await backTest(a, "Export", async () => { await click(R().getElementById("moneyopen")); await click(R().getElementById("moneyexport")); });
  await backTest(a, "Add A Supply", () => click(R().getElementById("supadd")));
  await backTest(a, "Shrimp Water Change", () => click(R().getElementById("rackwc")));
  await backTest(a, "Tank popup", () => click(tile()));
  await backTest(a, "Move Livestock", async () => { await click(tile()); await click(R().getElementById("movebtn")); });
  // ---- toast: is the live region already showing when its text changes? ----
  {
    const t = a.$("toast"); const evts = [];
    const mo = new a.w.MutationObserver((ms) => { for (const m of ms) if (m.type === "childList" || m.type === "characterData") evts.push({ hiddenWhenTextChanged: t.classList.contains("hidden"), text: t.textContent.trim().slice(0, 60) }); });
    mo.observe(a.$("toasttext"), { childList: true, characterData: true, subtree: true });
    // wait for any start-up toast to go
    a.$("toast").classList.add("hidden");
    await click(tile());
    const wc = R().querySelector('[data-wc="30"]'); wc.focus(); wc.click(); await tick(120);
    found.toast.push({ action: "30% WC in tank popup", events: evts.slice(), role: t.getAttribute("role"), ariaLive: t.getAttribute("aria-live"), undoShown: !a.$("toastact").classList.contains("hidden"), focusAfter: focusDesc(a) });
    mo.disconnect();
    const c = R().getElementById("close"); if (c) await click(c);
  }
  // ---- Phone Data screen ----
  await click(a.$("dataopen"));
  scan("Phone Data", a.$("dataview"));
  await click(a.$("pasteopen"));
  scan("Phone Data, paste box", a.$("dataview"));
  { // message box: hidden while its text is set?
    const m = a.$("msg"); const evts = [];
    const mo = new a.w.MutationObserver(() => evts.push({ hiddenWhenTextChanged: m.classList.contains("hidden") || m.className === "msg hidden", parent: m.parentNode && m.parentNode.id }));
    mo.observe(m, { childList: true, characterData: true, subtree: true });
    a.$("pastetext").value = "not a backup"; a.$("pastego").focus(); a.$("pastego").click(); await tick(80);
    found.toast.push({ action: "Phone Data: Check Backup with bad text (#msg)", events: evts.slice(), role: m.getAttribute("role"), ariaLive: m.getAttribute("aria-live"), text: m.textContent.slice(0, 80) });
    mo.disconnect();
  }
  // preview of a real backup
  { const d = require("./boot.js"); a.$("pastetext").value = JSON.stringify({ format: "fish-room-backup", version: 1, exported: new Date().toISOString(), lists: { tanks: [], log: [], supplies: [], deleted: [] } });
    a.$("pastego").click(); await tick(80); scan("Phone Data, backup preview", a.$("dataview")); a.$("pcancel").click(); await tick(40); }
  // owner Home Assistant section (7 taps on Build), all states included
  for (let i = 0; i < 7; i++) a.$("build").click(); await tick(80);
  scan("Phone Data, Home Assistant section (all states)", a.$("hacard"), { includeHidden: true });
  scan("Phone Data, reminders section (all states)", a.$("remcard"), { includeHidden: true });
  scan("Phone Data, footer", a.w.document.querySelector("footer"), { includeHidden: true });
  found.buildTap = { tag: a.$("build").tagName, role: a.$("build").getAttribute("role"), tabindex: a.$("build").getAttribute("tabindex") };
  // ---- first run (empty phone) ----
  const b = await boot({ empty: true });
  scan("first run (empty phone)", b.R());
  // ---- free tank limit popup ----
  const c = await boot({ store: "play", many: 4 });
  await popup(c, "Siphon Pro (tank limit)", () => { c.R().getElementById("addtankbtn").click(); return tick(60); }, { opener: () => c.R().getElementById("addtankbtn") });

  // ---- write up ----
  const uniq = (arr) => { const m = new Map(); for (const x of arr) { const k = x.control + "|" + x.name; if (!m.has(k)) m.set(k, { ...x, screens: [x.where] }); else m.get(k).screens.push(x.where); } return [...m.values()]; };
  const outj = { unnamed: uniq(found.unnamed), placeholderOnly: uniq(found.placeholderOnly), symbolOnly: uniq(found.symbolOnly), genericNames: found.genericDup, popups: found.popups, back: found.back, toast: found.toast, dym: found.dym, delArmed: found.delArmed, buildTap: found.buildTap, log: lines };
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "a11y-walk.json"), JSON.stringify(outj, null, 1));
  const fmt = (x) => `  ${x.control}  "${x.text}"  name="${x.name}"  [${[...new Set(x.screens)].slice(0, 4).join("; ")}${x.screens.length > 4 ? " …" : ""}]`;
  const txt = [
    `UNNAMED CONTROLS (${outj.unnamed.length})`, ...outj.unnamed.map(fmt),
    `\nNAME ONLY FROM PLACEHOLDER (${outj.placeholderOnly.length})`, ...outj.placeholderOnly.map(fmt),
    `\nNAME IS ONLY A SYMBOL / EMOJI (${outj.symbolOnly.length})`, ...outj.symbolOnly.map(fmt),
    `\nGENERIC NAMES (count of distinct controls): ${JSON.stringify(outj.genericNames)}`,
    `\nPOPUPS`, ...outj.popups.map((p) => `  ${p.popup}: dialog=${p.roleDialog} aria-modal=${p.ariaModal} labelled=${p.titleLinked} bgInert=${p.backgroundInert} bgTabStopsBefore=${p.backgroundStillTabbable} | opener=${p.opener} | afterOpen=${p.focusAfterOpen} | Esc closes=${p.escapeCloses} | after ${p.closedBy} focus=${p.focusAfterClose} returned=${p.focusReturned}${p.afterCloseStillOpen ? " (went back to the tank popup)" : ""}`),
    `\nANDROID BACK`, ...outj.back.map((b) => `  ${b.popup}: opened=${b.opened} back closed it=${b.backClosedIt}`),
    `\nLIVE REGIONS`, ...outj.toast.map((t) => `  ${t.action}: role=${t.role} aria-live=${t.ariaLive} text changes=${JSON.stringify(t.events)}${t.focusAfter ? " focusAfter=" + t.focusAfter : ""}`),
    `\nDID YOU MEAN: ${JSON.stringify(outj.dym)}`, `ARMED DELETE: ${JSON.stringify(outj.delArmed)}`, `BUILD LINE (7 taps): ${JSON.stringify(outj.buildTap)}`,
    `\nSCREENS SCANNED`, ...lines,
  ].join("\n");
  fs.writeFileSync(path.join(OUT, "a11y-walk.txt"), txt);
  console.log(txt);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
