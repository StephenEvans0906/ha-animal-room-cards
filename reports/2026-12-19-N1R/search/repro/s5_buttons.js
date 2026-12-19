// Everything together: a tank with plants, photos, a running treatment, quarantine, a rising trend and a regular dose.
// Click every button in the tank popup (fresh card each time) and record the toast, errors, and whether the popup still renders.
const { tick, J } = require("./harness");
const { combo } = require("./s4_combo_dump");
const errs = []; process.on("unhandledRejection", (e) => errs.push("unhandled: " + (e && e.message || e)));
(async () => {
  const first = await combo(); await first.open("Combo");
  const sels = [...first.$("ov").querySelectorAll("button")].map((b) => {
    if (b.id) return `#${b.id}`;
    const k = Object.keys(b.dataset)[0]; return `[data-${k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())}="${b.dataset[k]}"]`;
  });
  const uniq = [...new Set(sels)];
  const rows = [];
  for (const sel of uniq) {
    const h = await combo(); await h.open("Combo");
    const before = h.toasts.length, e0 = errs.length;
    h.w.addEventListener("error", (e) => errs.push("error: " + (e.error && e.error.message || e.message)));
    let picker = 0; const mk = h.w.document.createElement.bind(h.w.document);
    h.w.document.createElement = (n) => { const e = mk(n); if (n === "input") e.click = () => { picker++; }; return e; };
    h.w.confirm = () => true;
    const el = h.R.querySelector(sel);
    if (!el) { rows.push({ sel, note: "not found" }); continue; }
    el.click(); await tick(200);
    const again = h.R.querySelector(sel); let second = "";
    if (again && /Tap Again|Again/i.test(again.textContent + (again.getAttribute("aria-label") || ""))) { again.click(); await tick(200); second = " (tapped twice)"; }
    const ov = h.$("ov");
    rows.push({ sel: sel + second, text: el.textContent.trim().slice(0, 30), toasts: h.toasts.slice(before).map((x) => x.message), picker: picker || undefined,
      after: ov ? (h.$("mtitle") ? h.$("mtitle").textContent.trim().slice(0, 30) : "?") + (h.R.querySelector(".logedit") ? " +editor" : "") + (h.$("phv") ? " +viewer" : "") : "popup closed", errors: errs.slice(e0) });
    h.card.remove();
  }
  // the banner (tap = viewer) and thumbnails
  {
    const h = await combo(); await h.open("Combo");
    const ban = h.R.querySelector('#ov [data-thumb="tank:tc"]');
    rows.push({ sel: "banner", filled: !!(ban && ban.querySelector("img")), hidden: ban && ban.hidden });
    ban.click(); await tick(80); rows.push({ sel: "banner click", viewer: !!h.$("phv"), text: h.$("phv") && h.$("phv").textContent.replace(/\s+/g, " ").trim() });
    const pk = h.R.querySelector('[data-thumb="plant:tc:p1"]'); rows.push({ sel: "plant thumb in popup", present: !!pk, filled: !!(pk && pk.querySelector("img")) });
  }
  for (const r of rows) console.log(J(r));
  require("fs").writeFileSync(__dirname + "/out/s5_buttons.json", J(rows, null, 1));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
