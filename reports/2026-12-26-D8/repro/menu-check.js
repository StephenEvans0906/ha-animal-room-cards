// D8: the Siphon tank page's ⋮ menu (known issue): where it sits, what a screen reader is told, focus in and out.
//   REPO=<checkout> node menu-check.js   → out/menu-check.txt
const L = require("./lib.js");
const lines = []; const log = (...a) => { lines.push(a.join(" ")); console.log(...a); };
const chain = (e) => { const ch = []; for (let x = e; x && x.nodeType === 1; x = L.upC(x)) ch.push(x.tagName.toLowerCase() + (x.id ? "#" + x.id : "") + (typeof x.className === "string" && x.className ? "." + x.className.trim().split(/\s+/).join(".") : "") + ["role", "aria-modal", "inert", "aria-hidden"].map((a) => (x.hasAttribute(a) ? `[${a}${x.getAttribute(a) ? "=" + x.getAttribute(a) : ""}]` : "")).join("")); return ch.join(" < "); };
(async () => {
  const h = await L.bootSiphon(); const S = L.storeShots();
  for (const [svc, data] of S.steps()) await h.call(svc, data);
  h.w.eval(L.read("scripts/phone-sweep-page.js"));
  await h.w.__PS.run("tank-overview");
  const R = h.root();
  const state = (tag) => {
    const hc = R.querySelector("ha-card.app"), dlg = R.querySelector(".modal.tpage"), menu = R.querySelector(".amenu"), back = R.querySelector(".amenu-back"), op = R.getElementById("tpmenu"), a = L.deepActive(h.d);
    log(`-- ${tag}`);
    log("  ha-card.app inert:", hc ? hc.hasAttribute("inert") : "none", " #ov inert:", R.getElementById("ov") ? R.getElementById("ov").hasAttribute("inert") : "none");
    log("  dialog:", dlg ? chain(dlg) : "none");
    log("  menu:", menu ? chain(menu) : "none", menu ? " inside the dialog: " + L.within(menu, dlg) : "");
    if (back) log("  menu backdrop:", chain(back), "tabindex", back.getAttribute("tabindex"), "name", JSON.stringify(L.accName(back)));
    log("  #tpmenu aria-expanded:", op && op.getAttribute("aria-expanded"), " focus:", L.who(a), a && dlg ? " (in dialog: " + L.within(a, dlg) + ", in menu: " + (menu ? L.within(a, menu) : false) + ")" : "");
    if (menu) log("  items:", [...menu.querySelectorAll("[role=menuitem]")].map((x) => L.accName(x)).join(" | "));
  };
  state("tank page open");
  R.getElementById("tpmenu").focus(); R.getElementById("tpmenu").click(); await L.tick(400);
  state("after tapping ⋮");
  // what a screen reader that honours aria-modal (VoiceOver / WebKit, and Chrome where it prunes) is left with
  const dlg = R.querySelector(".modal.tpage"), menu = R.querySelector(".amenu");
  const modalScope = (e) => L.within(e, dlg);
  const items = [...menu.querySelectorAll("[role=menuitem]")];
  log("  menu items inside the aria-modal dialog:", items.filter(modalScope).length, "of", items.length);
  // arrow keys, Escape, Back
  const kd = (k) => { const a = L.deepActive(h.d); a.dispatchEvent(new h.w.KeyboardEvent("keydown", { key: k, bubbles: true, composed: true })); };
  kd("ArrowDown"); await L.tick(60); log("  ArrowDown → focus:", L.who(L.deepActive(h.d)));
  kd("Escape"); await L.tick(300); state("after Escape");
  R.getElementById("tpmenu").click(); await L.tick(400); await h.back(); state("after Android Back with the menu open");
  R.getElementById("tpmenu").click(); await L.tick(400); R.querySelector(".amenu-back").click(); await L.tick(300); state("after tapping outside the menu");
  // an item that opens something
  R.getElementById("tpmenu").click(); await L.tick(400);
  const ed = [...R.querySelectorAll(".amenu [role=menuitem]")].find((x) => /Tank Journal/.test(x.textContent)); if (ed) { ed.click(); await L.tick(800); state("after Tank Journal from the menu"); }
  // compare: the Tanks screen's ⋮ (no dialog open)
  await h.w.__PS.reset(); await L.tick(300); h.d.getElementById("nav_tanks").click(); await L.tick(500);
  R.getElementById("appmenu").click(); await L.tick(400);
  const m2 = R.querySelector(".amenu"); log("-- Tanks screen ⋮ for comparison:", chain(m2), " focus:", L.who(L.deepActive(h.d)));
  L.writeOut("menu-check.txt", lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
