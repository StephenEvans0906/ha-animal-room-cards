// R3 regression checks on the O accessibility changes (commit 634cdd0): focus into each popup and back to its opener
// (Escape, ✕, Back, Cancel, Save), Escape closing only the top layer, focus kept after in-card taps that redraw,
// the toast / message live regions and Undo, the normal click path and the Android Back order.
// Run: node repro/r3-regress.js   (REPO env var = worktree; default /root/w/c2-O). Output: repro/out/r3-regress.txt
const fs = require("fs"), path = require("path");
const { boot, tick } = require("./boot.js");
const out = [], log = (s) => { out.push(s); };
const sig = (el) => !el ? "none" : `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${[...el.attributes].filter((x) => x.name.startsWith("data-") && !["data-eid", "data-label"].includes(x.name)).slice(0, 1).map((x) => `[${x.name}=${x.value.slice(0, 12)}]`).join("")}`;
const focusOf = (a) => { const sr = a.card().shadowRoot, ae = sr.activeElement; if (ae) return "card:" + sig(ae); const d = a.w.document.activeElement; return d && d !== a.w.document.body ? "doc:" + sig(d) : "BODY"; };
const esc = async (a) => { const t = a.R().activeElement || a.R().querySelector(".modal") || a.R().querySelector("ha-card"); t.dispatchEvent(new a.w.KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true, cancelable: true })); await tick(60); };
const click = async (el) => { el.click(); await tick(70); };
const open = (a) => !!a.R().getElementById("ov");
const title = (a) => { const t = a.R().getElementById("mtitle"); return t ? t.textContent.trim().slice(0, 24) : "-"; };
const visible = (el) => { for (let p = el; p && p.nodeType === 1; p = p.parentElement) { if (p.classList.contains("hidden") && !(p.id === "toast" || p.id === "msg")) return false; if (p.hidden) return false; } return true; };

(async () => {
  const a = await boot();
  const errs = []; a.w.addEventListener("error", (e) => errs.push(String(e.message))); const ce = a.w.console.error; a.w.console.error = (...x) => { errs.push(x.join(" ")); };
  // timers the app/card start, to read toast durations
  const timers = []; const st = a.w.setTimeout; a.w.setTimeout = (fn, ms, ...r) => { timers.push(ms); return st(fn, ms, ...r); };
  const R = a.R, byId = (id) => () => R().getElementById(id), tile = () => R().querySelector('.tile[data-open="u-c40"]');

  // ---------- A. each popup: focus in, page behind inert, then each way of closing ----------
  log("A. POPUPS: focus after open / page behind / focus after each way of closing (want: back on the opener)");
  const popups = [
    ["Purchase", byId("buyopen"), ["esc", "x", "back"]],
    ["Sale", byId("saleopen"), ["esc", "x", "back"]],
    ["Add A Tank", byId("addtankbtn"), ["esc", "x", "back", "edcancel"]],
    ["Money", byId("moneyopen"), ["esc", "x", "back"]],
    ["Add A Supply", byId("supadd"), ["esc", "x", "back", "spcancel"]],
    ["Edit Supply", () => R().querySelector("[data-supopen]"), ["esc", "x", "back"]],
    ["Shrimp Water Change", byId("rackwc"), ["esc", "x", "back", "rwccancel"]],
    ["Tank popup", tile, ["esc", "x", "back"]],
    ["Planned tank", () => R().querySelector('[data-open="u-go"]'), ["esc", "x", "back"]],
    ["Archived tank", () => R().querySelector('[data-open="u-og"]'), ["esc", "x", "back"]],
  ];
  for (const [name, opener, ways] of popups) {
    for (const how of ways) {
      const op = opener(); if (!op) { log(`  ${name}: opener not found`); continue; }
      op.focus(); const before = focusOf(a);
      await click(op);
      if (!open(a)) { log(`  ${name}: did not open`); continue; }
      const ov = R().getElementById("ov"), hc = R().querySelector("ha-card");
      const afterOpen = focusOf(a);
      const shell = [...a.w.document.querySelectorAll("button, a[href], input:not([type=hidden]), select, textarea, [tabindex]:not([tabindex='-1'])")]
        .filter((e) => !e.disabled && visible(e) && !e.closest("[inert]") && !a.$("cardview").contains(e) && !a.$("dataview").contains(e)).map(sig);
      const info = `inert=${hc.hasAttribute("inert")} ovInsideCard=${hc.contains(ov)} appShellTabStops=[${shell.join(",")}]`;
      if (how === "esc") await esc(a);
      else if (how === "x") await click(R().getElementById("close"));
      else if (how === "back") await a.back();
      else { const b = R().getElementById(how); if (b) await click(b); else log(`  ${name}: no #${how}`); }
      if (open(a)) { log(`  ${name} via ${how}: STILL OPEN (${title(a)})`); await click(R().getElementById("close")); await tick(30); if (open(a)) await click(R().getElementById("close")); continue; }
      const after = focusOf(a);
      log(`  ${name} via ${how}: opener=${before} afterOpen=${afterOpen} afterClose=${after} ${after === before ? "OK" : "NOT BACK"}${how === "esc" ? " | " + info : ""}`);
    }
  }
  // the Pro limit popup and Export are on their own boots / paths
  {
    await click(R().getElementById("moneyopen")); const mx = R().getElementById("moneyexport"); mx.focus(); await click(mx);
    const t1 = title(a), f1 = focusOf(a); await esc(a);
    log(`  Export (from Money) via esc: afterOpen=${f1} title=${t1} → now open=${open(a)} title=${title(a)} focus=${focusOf(a)}`);
    if (open(a)) { await esc(a); log(`    second esc: open=${open(a)} focus=${focusOf(a)}`); }
  }

  // ---------- B. nested layers: Escape / Back close only the top one ----------
  log("\nB. NESTED LAYERS (Escape and Back must close only the top layer)");
  for (const [layer, btn, how] of [["Edit Tank", "editbtn", "esc"], ["Edit Tank", "editbtn", "back"], ["Edit Tank", "editbtn", "x"], ["Move Livestock", "movebtn", "esc"], ["Move Livestock", "movebtn", "back"]]) {
    const t = tile(); t.focus(); await click(t);
    const b = R().getElementById(btn); b.focus(); await click(b);
    const inTitle = title(a), fIn = focusOf(a);
    if (how === "esc") await esc(a); else if (how === "back") await a.back(); else await click(R().getElementById("close"));
    const s1 = `${open(a) ? title(a) : "closed"} focus=${focusOf(a)}`;
    if (how === "esc") await esc(a); else await a.back();
    log(`  ${layer} (${inTitle}, focus ${fIn}) ${how} → ${s1} → ${how} again → ${open(a) ? "still open " + title(a) : "closed"} focus=${focusOf(a)}`);
    while (open(a)) await click(R().getElementById("close"));
  }
  { // log entry edit inside the tank popup
    const t = tile(); t.focus(); await click(t);
    const e = R().querySelector("[data-editlog]"); e.focus(); await click(e);
    const had = !!R().getElementById("lecancel");
    await esc(a);
    log(`  Edit Entry inline (lecancel shown=${had}) esc → tank popup open=${open(a)} lecancel gone=${!R().getElementById("lecancel")} focus=${focusOf(a)}`);
    const e2 = R().querySelector("[data-editlog]"); await click(e2); await a.back();
    log(`  Edit Entry inline back → tank popup open=${open(a)} lecancel gone=${!R().getElementById("lecancel")} focus=${focusOf(a)}`);
    while (open(a)) await click(R().getElementById("close"));
  }
  { // a dirty form: the first Escape asks, the second closes
    const b = R().getElementById("buyopen"); b.focus(); await click(b);
    const w = R().getElementById("bwhat") || R().querySelector("#ov input"); w.value = "Driftwood"; w.dispatchEvent(new a.w.Event("input", { bubbles: true })); w.focus();
    a.$("toasttext").textContent = "";
    await esc(a); const s1 = `open=${open(a)} toast="${a.$("toasttext").textContent}"`;
    await tick(600); await esc(a);
    log(`  Purchase with typed text: esc → ${s1}; esc again → open=${open(a)} focus=${focusOf(a)}`);
    while (open(a)) { await tick(600); await click(R().getElementById("close")); }
  }
  { // Escape with no popup does nothing (and doesn't throw)
    const b = R().getElementById("buyopen"); b.focus(); await esc(a);
    log(`  Escape on the main page: open=${open(a)} focus=${focusOf(a)}`);
  }

  // ---------- C. Save paths ----------
  log("\nC. FOCUS AFTER SAVE");
  {
    const b = R().getElementById("supadd"); b.focus(); await click(b);
    R().getElementById("sp_name").value = "Carbon"; R().getElementById("sp_qty").value = "2";
    await click(R().getElementById("spsave")); await tick(200);
    log(`  Add A Supply → Save: open=${open(a)} focus=${focusOf(a)} (want card:button#supadd)`);
  }
  {
    const b = R().getElementById("buyopen"); b.focus(); await click(b);
    const ins = [...R().querySelectorAll("#ov input")];
    const set = (id, v) => { const el = R().getElementById(id); if (el) { el.value = v; el.dispatchEvent(new a.w.Event("input", { bubbles: true })); } return !!el; };
    set("bwhat", "Driftwood"); set("bprice", "12");
    const save = R().getElementById("bsave") || [...R().querySelectorAll("#ov button.primary")].pop();
    save.focus(); await click(save); await tick(250);
    log(`  Purchase → ${sig(save)}: open=${open(a)} focus=${focusOf(a)} toast="${a.$("toasttext").textContent.slice(0, 50)}" (want card:button#buyopen)`);
    while (open(a)) { await tick(600); await click(R().getElementById("close")); }
  }
  {
    const t = tile(); t.focus(); await click(t);
    const e = R().getElementById("editbtn"); e.focus(); await click(e);
    const sv = R().getElementById("edsave"); sv.focus(); await click(sv); await tick(250);
    log(`  Edit Tank → Save: ${open(a) ? "tank popup " + title(a) : "closed"} focus=${focusOf(a)}`);
    while (open(a)) await click(R().getElementById("close"));
  }

  // ---------- D. focus after in-card taps that redraw ----------
  log("\nD. FOCUS AFTER TAPS THAT REDRAW (want: on the same control)");
  async function tap(label, get, settle = 80) { const el = get(); if (!el) { log(`  ${label}: not found`); return; } el.focus(); const b = focusOf(a); el.click(); await tick(settle); log(`  ${label}: ${b} → ${focusOf(a)}${focusOf(a) === b ? "  OK" : ""}`); }
  await tap("Supply +", () => R().querySelector("[data-supinc]"));
  await tap("Supply −", () => R().querySelector("[data-supdec]"));
  await tap("Open tank", tile);
  await tap("🍽️ Fed (busy while saving)", () => R().querySelector("[data-feed]"), 300);
  await tap("💧 30% WC (busy while saving)", () => R().querySelector('[data-wc="30"]'), 300);
  await tap("📊 Test", () => R().querySelector("[data-test]"));
  await tap("🧽 Filter (fills the form)", () => R().querySelector('[data-ft="filter"]'));
  { const d = R().querySelector("details.graph"); if (d) d.open = true; }
  await tap("Graph chip pH", () => R().querySelector('[data-wp="ph"]'));
  await tap("✕ on a log line (arms)", () => R().querySelector("#ov [data-del]"));
  { const d = R().querySelector("#ov .del.on"); if (d) { await tick(600); await tap("Tap Again (deletes the line)", () => R().querySelector("#ov .del.on"), 300); } }
  // typing in a box, then something else redraws the card
  {
    const sel = R().getElementById("ev"); sel.value = "note"; sel.dispatchEvent(new a.w.Event("change", { bubbles: true })); await tick(60);
    const n = R().getElementById("fnote"); n.focus(); n.value = "hello world"; n.setSelectionRange(5, 5);
    a.card()._render(); await tick(30);
    const n2 = R().getElementById("fnote");
    log(`  Typing in Note, then a redraw: focus=${focusOf(a)} value="${n2 && n2.value}" caret=${n2 && n2.selectionStart}`);
    a.card().hass = a.card()._hass; await tick(30);
    log(`  Typing in Note, then a Home Assistant update: focus=${focusOf(a)}`);
    n2.value = "";
  }
  // Did You Mean answers
  {
    const sel = R().getElementById("ev"); sel.value = "added"; sel.dispatchEvent(new a.w.Event("change", { bubbles: true })); await tick(40);
    const ws = R().getElementById("f_what_sel"); ws.value = "__other__"; ws.dispatchEvent(new a.w.Event("change", { bubbles: true })); await tick(40);
    R().getElementById("f_what").value = "Neon Tetre"; R().getElementById("f_count").value = "2";
    const lb = R().getElementById("logbtn"); lb.focus(); await click(lb); await tick(60);
    const dym = R().getElementById("dym");
    log(`  Did You Mean shown=${!!dym} role=${dym && dym.getAttribute("role")} focus=${focusOf(a)}`);
    if (dym) { await click(R().getElementById("dym_yes")); await tick(250); log(`  after "Yes, Use Neon Tetra": focus=${focusOf(a)} toast="${a.$("toasttext").textContent.slice(0, 60)}"`); }
  }
  await tap("Archive (arms)", byId("archbtn"));
  { await tick(600); const ab = R().getElementById("archbtn"); ab.focus(); await click(ab); await tick(250); log(`  Tap Again To Archive (tank leaves the page): open=${open(a)} focus=${focusOf(a)}`); }
  { const u = R().querySelector('[data-open="u-c40"]'); if (u) { await click(u); const un = R().querySelector("[data-unarch]"); if (un) { await click(un); await tick(200); } while (open(a)) await click(R().getElementById("close")); } }

  // ---------- E. toast and message box ----------
  log("\nE. LIVE REGIONS");
  {
    const t = a.$("toast"); const ev = [];
    const cs = () => a.w.getComputedStyle(t).display;
    const mo = new a.w.MutationObserver(() => ev.push({ hiddenClass: t.classList.contains("hidden"), display: cs(), text: a.$("toasttext").textContent.slice(0, 30) }));
    mo.observe(a.$("toasttext"), { childList: true, characterData: true, subtree: true });
    t.classList.add("hidden"); await tick(10);
    log(`  #toast hidden: computed display=${cs()} (want not "none": rendered but out of sight); #toastact display=${a.w.getComputedStyle(a.$("toastact")).display}`);
    timers.length = 0;
    const tl = tile(); await click(tl);
    const wc = R().querySelector('[data-wc="20"]'); wc.focus(); await click(wc); await tick(250);
    mo.disconnect();
    const act = a.$("toastact");
    log(`  20% WC: text changes=${JSON.stringify(ev)}`);
    log(`  Undo shown=${!act.classList.contains("hidden")} text="${act.textContent}" timers=${JSON.stringify([...new Set(timers)].filter((x) => x >= 1000))}`);
    act.focus(); const f0 = focusOf(a);
    a.card()._render(); await tick(30);
    log(`  Focus on Undo (${f0}), then the card redraws with the popup open: focus=${focusOf(a)}`);
    act.focus(); a.card().hass = a.card()._hass; await tick(30);
    log(`  Focus on Undo, then a Home Assistant update: focus=${focusOf(a)}`);
    while (open(a)) await click(R().getElementById("close"));
    act.focus(); a.card()._render(); await tick(30);
    log(`  Focus on Undo, no popup, card redraws: focus=${focusOf(a)}`);
  }
  {
    await click(a.$("dataopen")); await click(a.$("pasteopen"));
    const m = a.$("msg"); const ev = [];
    const mo = new a.w.MutationObserver(() => ev.push({ cls: m.className, display: a.w.getComputedStyle(m).display, parent: m.parentNode && m.parentNode.id }));
    mo.observe(m, { childList: true, characterData: true, subtree: true });
    log(`  #msg before: class="${m.className}" display=${a.w.getComputedStyle(m).display} parent=${m.parentNode.id}`);
    a.$("pastetext").value = "not a backup"; await click(a.$("pastego"));
    mo.disconnect();
    log(`  Check Backup with bad text: text changes=${JSON.stringify(ev)}`);
    await a.back(); log(`  Phone Data → Back → card shown=${!a.$("cardview").classList.contains("hidden")}`);
  }

  // ---------- F. normal click path ----------
  log("\nF. NORMAL CLICK PATH (open tank, log, close)");
  {
    const n0 = JSON.parse(a.files["fishroom/log.json"] || "[]").length;
    await click(tile());
    const sel = R().getElementById("ev"); sel.value = "note"; sel.dispatchEvent(new a.w.Event("change", { bubbles: true })); await tick(40);
    R().getElementById("fnote").value = "Plants pearling";
    await click(R().getElementById("logbtn")); await tick(300);
    const n1 = JSON.parse(a.files["fishroom/log.json"] || "[]").length;
    const stillTyped = R().getElementById("fnote") && R().getElementById("fnote").value;
    await click(R().getElementById("close"));
    log(`  log entries ${n0} → ${n1}; note box after Log="${stillTyped}"; popup closed with one ✕=${!open(a)}; focus=${focusOf(a)}; toast="${a.$("toasttext").textContent.slice(0, 60)}"`);
  }
  log(`\nERRORS: ${errs.length ? errs.slice(0, 8).join(" | ") : "none"}`);
  fs.mkdirSync(path.join(__dirname, "out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "out", "r3-regress.txt"), out.join("\n") + "\n");
  console.log(out.join("\n")); a.w.console.error = ce; process.exit(0);
})().catch((e) => { console.error(e); console.log(out.join("\n")); process.exit(1); });
