// Z8 screen reader pass in jsdom (no real TalkBack): for every popup, from the page and from inside the tank popup:
// dialog role / aria-modal / name, where focus lands on open, what is still reachable behind it (card and app shell),
// where focus goes back after ✕, Escape and Android Back. Then: headings, toggles (aria-pressed / checkboxes / details),
// controls without a name, duplicate names in one view, the reading order of the main page, the photo viewer, the toast.
// Run: REPO=<checkout> node a11y-z8.js   (needs out/walk1-state.json)  Output: out/a11y-z8.txt
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const { tick } = L;
const out = []; const log = (s) => { out.push(s); console.log(s); };
const FOC = "a[href], button, input, select, textarea, summary, [tabindex]";
function name(el) {
  if (!el) return "(none)";
  const al = el.getAttribute("aria-label"); if (al) return al;
  const lb = el.getAttribute("aria-labelledby"); if (lb) { const r = el.getRootNode(); return lb.split(/\s+/).map((i) => (r.getElementById(i) || {}).textContent || "").join(" ").trim(); }
  if (el.labels && el.labels.length) return [...el.labels].map((x) => x.textContent).join(" ").replace(/\s+/g, " ").trim();
  if (/^(INPUT|TEXTAREA)$/.test(el.tagName) && el.placeholder) return `(placeholder) ${el.placeholder}`;
  if (el.tagName === "SELECT") return `(no name; value) ${el.selectedOptions[0] ? el.selectedOptions[0].textContent : ""}`;
  return (el.textContent || "").replace(/\s+/g, " ").trim() || el.getAttribute("title") || "";
}
const desc = (el) => !el ? "(nothing)" : `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${[...el.attributes].filter((a) => a.name.startsWith("data-")).slice(0, 1).map((a) => `[${a.name}]`).join("")} "${name(el).slice(0, 40)}"`;
const inertUp = (el) => { for (let e = el; e; e = e.parentElement || (e.getRootNode().host || null)) if (e.hasAttribute && (e.hasAttribute("inert") || e.getAttribute("aria-hidden") === "true")) return true; return false; };
const hiddenUp = (el) => { for (let e = el; e; e = e.parentElement || (e.getRootNode().host || null)) if (e.hidden || (e.classList && e.classList.contains("hidden"))) return true; return false; };
function reachable(h) {
  // focusable, not hidden, not inert, not disabled, tabindex >= 0, outside the popup
  const R = h.R(), d = h.w.document, ov = R.getElementById("ov");
  const fromCard = [...R.querySelectorAll(FOC)].filter((e) => !(ov && ov.contains(e)));
  const fromShell = [...d.querySelectorAll(FOC)];
  return [...fromShell, ...fromCard].filter((e) => !e.disabled && !(e.getAttribute("tabindex") === "-1") && !hiddenUp(e) && !inertUp(e) && !(e.type === "hidden"));
}
const active = (h) => { const R = h.R(); return R.activeElement || (h.w.document.activeElement !== h.w.document.body ? h.w.document.activeElement : null); };
const pressEsc = (h) => { const t = active(h) || h.R().getElementById("mtitle") || h.R().querySelector("ha-card"); t.dispatchEvent(new h.w.KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true })); };

(async () => {
  const st = path.join(__dirname, "../out/walk1-state.json");
  if (!fs.existsSync(st)) { console.error("run walk1.js first"); process.exit(1); }
  const h = await L.boot(JSON.parse(fs.readFileSync(st, "utf8")).files);
  const listeners = {}; // Android Back: app.js listens on App.addListener("backButton") but lib's App stub drops it, so call the app's goBack via the card the same way: lecancel/edcancel/mvcancel/plhistclose/close
  const back = async () => { const R = h.R(); for (const id of ["lecancel", "edcancel", "mvcancel", "plhistclose", "close"]) { const b = R.getElementById(id); if (b) { h.card()._viaBack = true; try { b.click(); } finally { h.card()._viaBack = false; } break; } } await tick(80); };
  const closeX = async () => { const b = h.R().getElementById("close"); if (b) b.click(); await tick(80); };
  const OPENERS = [
    ["Purchase", () => h.R().getElementById("buyopen")], ["Sale", () => h.R().getElementById("saleopen")], ["Money", () => h.R().getElementById("moneyopen")],
    ["Search", () => h.R().getElementById("searchbtn")], ["Add A Supply", () => h.R().getElementById("supadd")], ["Export", () => h.R().getElementById("exportopen")],
    ["Add A Tank", () => h.R().getElementById("addtankbtn")], ["Shrimp Change All", () => h.R().getElementById("rackwc")],
    ["Tank popup (Planted 20)", () => [...h.R().querySelectorAll("[data-open]")].find((b) => /Planted 20/.test(b.textContent))],
  ];
  log("=== POPUPS FROM THE PAGE: open with focus on the opener, then close three ways ===");
  for (const [label, get] of OPENERS) {
    for (const how of ["✕", "Escape", "Back"]) {
      const op = get(); if (!op) { log(`${label}: opener not on screen`); break; }
      op.focus(); const opDesc = desc(op); op.click(); await tick(100);
      const R = h.R(), ov = R.getElementById("ov"), dlg = ov && ov.querySelector("[role=dialog]");
      if (how === "✕") {
        const lab = dlg && dlg.getAttribute("aria-labelledby") && R.getElementById(dlg.getAttribute("aria-labelledby"));
        const reach = reachable(h);
        log(`${label}: dialog=${!!dlg} modal=${dlg && dlg.getAttribute("aria-modal")} name="${lab ? lab.textContent.trim().slice(0, 40) : (dlg && dlg.getAttribute("aria-label")) || ""}" titleTag=${lab ? lab.tagName.toLowerCase() : "-"} focusOnOpen=${desc(active(h))} reachableBehind=${reach.length}${reach.length ? " [" + reach.slice(0, 6).map(desc).join(", ") + "]" : ""}`);
      }
      if (how === "✕") await closeX(); else if (how === "Escape") { pressEsc(h); await tick(80); } else await back();
      const still = !!h.R().getElementById("ov");
      const now = active(h);
      log(`    close by ${how}: closed=${!still} focus→ ${desc(now)} ${now && op && (now === op || (now.id && now.id === op.id) || (op.dataset.open && now.dataset && now.dataset.open === op.dataset.open)) ? "(back on opener ✓)" : `(opener was ${opDesc})`}`);
      for (let i = 0; i < 3 && h.R().getElementById("ov"); i++) await closeX();
    }
  }
  log("\n=== POPUPS FROM INSIDE THE TANK POPUP ===");
  const openTank = async () => { const b = [...h.R().querySelectorAll("[data-open]")].find((x) => /Planted 20/.test(x.textContent)); b.focus(); b.click(); await tick(100); };
  for (const [label, sel] of [["Edit Tank", "#editbtn"], ["Move", "#movebtn"], ["Edit Entry", "[data-editlog]"], ["Plant history", "[data-plhist]"]]) {
    for (const how of ["Cancel/✕", "Escape", "Back"]) {
      await openTank(); const op = h.R().querySelector(sel); if (!op) { log(`${label}: not on screen`); break; }
      op.focus(); const opDesc = desc(op); op.click(); await tick(100);
      if (how === "Cancel/✕") log(`${label}: focusOnOpen=${desc(active(h))} title="${(h.R().getElementById("mtitle") || {}).textContent}" reachableBehind=${reachable(h).length}`);
      if (how === "Cancel/✕") { const c = h.R().getElementById("lecancel") || h.R().getElementById("edcancel") || h.R().getElementById("mvcancel") || h.R().getElementById("plhistclose") || h.R().getElementById("close"); c.click(); await tick(80); }
      else if (how === "Escape") { pressEsc(h); await tick(80); } else await back();
      log(`    close by ${how}: popup still open=${!!h.R().getElementById("ov")} focus→ ${desc(active(h))} (opener was ${opDesc})`);
      for (let i = 0; i < 4 && h.R().getElementById("ov"); i++) await closeX();
    }
  }

  log("\n=== PHOTO VIEWER ===");
  await openTank();
  await L.takePhoto(h, h.R().querySelector(".phbtn, [data-photo]"), 1).catch((e) => log("  photo: " + e.message));
  const th = h.R().querySelector("[data-pv], .phthumb img, .phbanner"); if (th) { th.click(); await tick(100); }
  const pv = h.R().getElementById("phv") || h.w.document.getElementById("phv");
  if (pv) {
    log(`viewer: role=${pv.getAttribute("role")} modal=${pv.getAttribute("aria-modal")} name="${pv.getAttribute("aria-label")}" focus=${desc(active(h))} buttons=[${[...pv.querySelectorAll("button")].map(desc).join(", ")}] reachableBehind=${reachable(h).filter((e) => !pv.contains(e)).length}`);
    pv.dispatchEvent(new h.w.KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true })); await tick(80);
    log(`    Escape: viewer closed=${!(h.R().getElementById("phv") || h.w.document.getElementById("phv"))} focus→ ${desc(active(h))}`);
  } else log("viewer: did not open");
  for (let i = 0; i < 4 && h.R().getElementById("ov"); i++) await closeX();

  log("\n=== HEADINGS ===");
  const heads = (root) => [...root.querySelectorAll("h1,h2,h3,h4,h5,h6,[role=heading]")].filter((e) => !hiddenUp(e)).map((e) => `${e.tagName.toLowerCase()}${e.getAttribute("aria-level") ? "/" + e.getAttribute("aria-level") : ""} "${e.textContent.replace(/\s+/g, " ").trim().slice(0, 40)}"`);
  log(`main page (card): ${heads(h.R()).join(" · ") || "(none)"}`);
  await openTank(); log(`tank popup: ${heads(h.R().getElementById("ov")).join(" · ") || "(none)"}`);
  log(`  section titles drawn as: ${[...new Set([...h.R().querySelectorAll(".sect, .sect2, .elabel")].map((e) => e.tagName.toLowerCase() + "." + e.className.split(" ")[0]))].join(", ")}`);
  await closeX();

  log("\n=== TOGGLES ===");
  await openTank();
  const g = h.R().querySelector("details.graph"); if (g) { g.open = true; g.dispatchEvent(new h.w.Event("toggle")); await tick(60); }
  const tog = [...h.R().querySelectorAll(".segb, [aria-pressed], input[type=checkbox], summary, [role=switch], [role=tab]")].filter((e) => !hiddenUp(e));
  const kinds = {}; tog.forEach((e) => { const k = e.tagName.toLowerCase() + (e.type === "checkbox" ? "[checkbox]" : "") + (e.classList.contains("segb") ? ".segb" : ""); kinds[k] = kinds[k] || { n: 0, pressed: 0, named: 0, ex: [] }; kinds[k].n++; if (e.hasAttribute("aria-pressed") || e.type === "checkbox" || e.tagName === "SUMMARY") kinds[k].pressed++; if (name(e)) kinds[k].named++; if (kinds[k].ex.length < 3) kinds[k].ex.push(`"${name(e).slice(0, 24)}"${e.hasAttribute("aria-pressed") ? " pressed=" + e.getAttribute("aria-pressed") : ""}`); });
  log(`tank popup with graph open: ${JSON.stringify(kinds)}`);
  await closeX();
  h.R().getElementById("addtankbtn").click(); await tick(100);
  const t2 = [...h.R().querySelectorAll(".segb, [aria-pressed], input[type=checkbox], [data-pltag], [data-plcell]")].filter((e) => !hiddenUp(e));
  log(`Add A Tank: ${t2.length} toggles; without aria-pressed/checkbox: ${t2.filter((e) => !(e.hasAttribute("aria-pressed") || e.type === "checkbox")).map(desc).slice(0, 8).join(", ") || "none"}`);
  // plant editor tags/cells
  if (h.R().getElementById("pl_add")) { h.R().getElementById("pl_add").click(); await tick(60); const t3 = [...h.R().querySelectorAll("[data-pltag], [data-plcell]")]; log(`plant editor: ${t3.length} grid cells/tags; with aria-pressed ${t3.filter((e) => e.hasAttribute("aria-pressed")).length}; names e.g. ${t3.slice(0, 4).map((e) => `"${name(e)}"`).join(", ")}`); }
  for (let i = 0; i < 4 && h.R().getElementById("ov"); i++) { const c = h.R().getElementById("edcancel") || h.R().getElementById("close"); c.click(); await tick(60); }

  log("\n=== NAMES IN EVERY VIEW (no name / placeholder only / symbol only / same name many times) ===");
  const views = [["main", async () => {}], ["tank popup", openTank], ["Edit Tank", async () => { await openTank(); h.R().getElementById("editbtn").click(); await tick(80); }], ["Money", async () => { h.R().getElementById("moneyopen").click(); await tick(80); }]];
  for (const [v, go] of views) {
    await go();
    const root = h.R().getElementById("ov") || h.R();
    const ctl = [...root.querySelectorAll("button, input, select, textarea, summary")].filter((e) => !hiddenUp(e) && e.type !== "hidden");
    const none = ctl.filter((e) => !name(e) || /^\(no name/.test(name(e)) || /^\(placeholder\)/.test(name(e)));
    const sym = ctl.filter((e) => { const n = name(e).replace(/[\p{Extended_Pictographic}\uFE0F\s✕×−+›‹]/gu, ""); return !n; });
    const counts = {}; ctl.forEach((e) => { const n = name(e); counts[n] = (counts[n] || 0) + 1; });
    const dup = Object.entries(counts).filter(([n, c]) => c > 2 && n).map(([n, c]) => `"${n.slice(0, 30)}"×${c}`);
    log(`${v}: ${ctl.length} controls · no name/placeholder only: ${none.map(desc).join(", ") || "none"} · symbol only: ${sym.map(desc).join(", ") || "none"} · repeated: ${dup.join(", ") || "none"}`);
    for (let i = 0; i < 4 && h.R().getElementById("ov"); i++) { const c = h.R().getElementById("edcancel") || h.R().getElementById("close"); c.click(); await tick(60); }
  }

  log("\n=== READING ORDER: main page, as a screen reader walks it (text and controls, first 60) ===");
  const seq = []; const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) { const t = c.textContent.replace(/\s+/g, " ").trim(); if (t && !hiddenUp(c.parentElement)) seq.push(t); } else if (c.nodeType === 1 && !hiddenUp(c)) { if (c.matches("button, select, input, summary")) { seq.push(`[${c.tagName.toLowerCase()}: ${name(c).slice(0, 50)}]`); } else walk(c); } } };
  walk(h.w.document.getElementById("cardview") || h.w.document.body); walk(h.R().querySelector("ha-card"));
  log(seq.slice(0, 60).join(" ¦ "));

  log("\n=== TOAST ===");
  const tst = h.w.document.getElementById("toast");
  log(`#toast role=${tst.getAttribute("role")} aria-live=${tst.getAttribute("aria-live")} · when hidden it stays rendered (visually hidden class): ${/display: block !important/.test(L.read("app/www/index.html"))} · Undo toast lasts 20 s, others 4.5 s; no pause while focused (app.js:107-117)`);
  fs.writeFileSync(path.join(__dirname, "..", "out", "a11y-z8.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); fs.writeFileSync(path.join(__dirname, "..", "out", "a11y-z8.txt"), out.join("\n") + "\nFAILED " + e.stack + "\n"); process.exit(1); });
