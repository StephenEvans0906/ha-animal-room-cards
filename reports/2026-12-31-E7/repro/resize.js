// E7: a width change mid-form and mid-sheet (fold / unfold, an iPad turned, Split View dragged) in jsdom, all three apps.
// matchMedia follows the size and fires "change"; a "resize" event goes out (boot.js __resize). After each step: is the
// form / sheet still open, the typed text kept, focus still in the box, any script error, and the nav's mode (Siphon's
// rail via app.js WIDE). Then the kit's keyboard hold (appkit.js kbHold) is fed an iPad turning with a text box focused in a
// bottom sheet: a height drop of more than 120px reads as "the keyboard opened", the height coming back as "it closed", and
// the sheet is given a min-height (getBoundingClientRect is stubbed: jsdom has no layout).
//   REPO=<checkout> node resize.js   → out/resize.txt
const { BOOT, tick } = require("./boot"); const fs = require("fs"), path = require("path");
const q = (h, s) => { for (const r of h.roots()) { const e = [...r.querySelectorAll(s)]; if (e.length) return e; } return []; };
const deep = (d) => { let a = d.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return a; };
const OPEN = {
  siphon: { form: async (h) => { h.w.document.getElementById("nav_tanks").click(); await tick(150); q(h, "#addtankbtn")[0].click(); await tick(400); return q(h, "#ov > .modal")[0]; },
    sheet: async (h) => { h.w.document.getElementById("nav_tanks").click(); await tick(150); q(h, "[data-open]")[0].click(); await tick(300); q(h, "#tpfab")[0].click(); await tick(300); return q(h, "#sheetov > .modal")[0]; } },
  corkbark: { form: async (h) => { q(h, "[data-act=addanimal]")[0].click(); await tick(400); return q(h, ".k-scrim > .sheet")[0]; },
    sheet: async (h) => { q(h, ".fab")[0].click(); await tick(400); return q(h, ".k-scrim > .sheet")[0]; } },
  leaflitter: { form: async (h) => { q(h, "#addbtn")[0].click(); await tick(400); return q(h, ".k-scrim > .modal")[0]; },
    sheet: async (h) => { q(h, "#isofab")[0].click(); await tick(400); return q(h, ".k-scrim > .modal")[0]; } },
};
const PATHS = [
  ["Fold: cover → open → cover", [[344, 882], [884, 1104], [344, 882]]],
  ["iPad 11: portrait → landscape → portrait", [[834, 1194], [1194, 834], [834, 1194]]],
  ["iPad 11: Split View 834 → 507 → 320 → 834", [[834, 1194], [507, 1194], [320, 1194], [834, 1194]]],
  ["Fold open sideways → cover", [[1104, 884], [344, 882], [1104, 884]]],
  ["Android tablet sideways: keyboard opens, closes", [[1280, 800], [1280, 420], [1280, 800]]],
];
(async () => {
  const out = [];
  for (const app of ["siphon", "corkbark", "leaflitter"]) for (const kind of ["form", "sheet"]) for (const [name, steps] of PATHS) {
    const [w0, h0] = steps[0];
    const h = await BOOT[app]({ width: w0, height: h0 }); const w = h.w; const errs0 = h.errs.length;
    const errs = []; w.addEventListener("error", (e) => errs.push(e.message)); const oe = w.console.error; w.console.error = (...a) => { errs.push(a.join(" ")); };
    let m; try { m = await OPEN[app][kind](h); } catch (e) { out.push(`${app} ${kind} ${name}: could not open (${e.message})`); w.close(); continue; }
    if (!m) { out.push(`${app.padEnd(10)} ${kind.padEnd(5)} ${name}: nothing opened`); w.close(); continue; }
    const box = [...m.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), textarea")].find((e) => !e.disabled && !e.readOnly);
    if (box) { box.focus(); box.value = (box.type === "number" ? "7" : "Resize Test 7"); box.dispatchEvent(new w.Event("input", { bubbles: true })); }
    const typed = box ? box.value : null;
    const log = [];
    for (const [W, H] of steps.slice(1)) {
      w.__resize(W, H); await tick(250);
      const still = m.isConnected; const nowM = still ? m : (OPEN[app][kind] && null);
      const v = box ? (box.isConnected ? box.value : "(box gone)") : "-"; const f = deep(w.document);
      const nav = app === "siphon" ? (w.document.body.style.getPropertyValue("--navh") === "0px" ? "rail" : "bar") + (w.matchMedia("(min-width: 600px) and (min-height: 500px)").matches ? ", dialogs" : ", phone sheets") : "bar";
      log.push(`${W}x${H}: ${still ? "open" : "CLOSED"}, text ${!box ? "(no box)" : v === typed ? "kept" : `LOST ("${v}")`}, focus ${f === box ? "kept" : f ? "on " + f.tagName.toLowerCase() + (f.id ? "#" + f.id : "") : "none"}, nav ${nav}`);
    }
    out.push(`${app.padEnd(10)} ${kind.padEnd(5)} ${name.padEnd(42)} ${box ? "" : "(no text box) "}${log.join(" | ")}${errs.length ? `  ERRORS: ${errs.slice(0, 2).join("; ")}` : ""}`);
    w.console.error = oe; w.close();
  }
  // the kit's keyboard hold, fed an iPad turning (Corkbark / Leaflitter bottom sheets: .k-scrim > .k-sheet)
  out.push("\nThe kit's keyboard hold (appkit.js kbHold) and an iPad turning with a box focused in a bottom sheet:");
  for (const app of ["corkbark", "leaflitter"]) {
    const h = await BOOT[app]({ width: 834, height: 1194 }); const w = h.w;
    const m = await OPEN[app].sheet(h);
    const s = m && m.classList.contains("k-sheet") ? m : q(h, ".k-scrim > .k-sheet")[0];
    if (!s) { out.push(`  ${app}: no bottom sheet`); w.close(); continue; }
    const box = [...s.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]), textarea")][0];
    // a 420px sheet on the bottom edge (a centred one when the window is 840+ wide: the kit's 840 rule)
    const SH = 420; s.getBoundingClientRect = () => ({ top: w.innerHeight - SH, height: SH, bottom: w.innerHeight, left: 0, right: w.innerWidth, width: w.innerWidth }); s.getClientRects = () => [s.getBoundingClientRect()];
    if (box) box.focus();
    const steps = [[1194, 834, "turned sideways"], [834, 1194, "turned back upright"]];
    const log = [];
    for (const [W, H, what] of steps) { w.__resize(W, H); await tick(100); log.push(`${what} (${W}x${H}): min-height "${s.style.minHeight || ""}"${s.classList.contains("k-kbhold") ? " + k-kbhold" : ""}`); }
    out.push(`  ${app.padEnd(10)} box ${box ? "focused" : "none in this sheet"}; ${log.join(" → ")}`);
    w.close();
  }
  fs.writeFileSync(path.join(__dirname, "../out/resize.txt"), out.join("\n") + "\n"); console.log(out.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
