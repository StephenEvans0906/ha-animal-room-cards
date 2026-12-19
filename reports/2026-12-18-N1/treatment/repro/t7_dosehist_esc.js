// Dose History listing, plus esc() on medicine names / notes / dose names and Title Case on the new short labels.
// Run: TZ=America/Phoenix node t7_dosehist_esc.js   (BOOT=dash for the dashboard)
const H = require("./h.js");
const { check, J } = H;
const dash = process.env.BOOT === "dash";
const boot = dash ? H.bootDash : H.bootApp;
(async () => {
  if (dash) H.setNow(Date.UTC(2026, 11, 19, 19, 0)); else H.setNow(H.localMs("2026-12-19T12:00:00"));
  const T = dash ? "2026-12-19" : H.localToday();
  const D = (k) => H.addD(T, k);
  const EVIL = `<img src=x onerror="window.__x=1">"'&`;
  const h = await boot({
    tanks: [H.tk("alpha", { quarantine: true, qDays: 28, livestock: [{ name: `Neon ${EVIL}`, count: 5 }], doses: [
      { what: "Prime", amount: 2, unit: "mL", every: 7 }, { what: "Excel", every: 1 }, { what: "Easy Green" }, { what: "Iron", every: 3 }, { what: `Ferts ${EVIL}`, every: 2 },
    ] })],
    log: [
      H.lg("alpha", "dose", D(-3), { what: "Prime" }),       // Due In 4 Days
      H.lg("alpha", "dose", D(-10), { what: "prime" }),      // older, other case
      H.lg("alpha", "dose", D(-1), { what: "Excel" }),       // Due Today
      H.lg("alpha", "dose", D(-5), { what: "Iron" }),        // Overdue 2 Days
      H.lg("alpha", "dose", D(-20), { what: "Easy Green" }), // no Every: Last only
      H.lg("alpha", "treat", D(-1), { id: "cx", what: `Kanaplex ${EVIL}`, days: 3, note: `note ${EVIL}` }),
      H.lg("alpha", "added", D(-2), { what: `Neon ${EVIL}`, count: 5 }),
    ],
  });
  await h.open("Alpha");
  const m = h.txt(h.modal());
  const sect = m.slice(m.indexOf("Regular Doses"));
  check("Prime: Last + Due In 4 Days (newest, case ignored)", /Prime\s*Last .*?\(3d Ago\)\s*Due In 4 Days/i.test(sect), sect.slice(0, 300));
  check("Excel: Due Today", /Excel\s*Last .*?Due Today/.test(sect), sect.slice(0, 300));
  check("Iron: Overdue 2 Days", /Iron\s*Last .*?Overdue 2 Days/.test(sect), sect.slice(0, 300));
  check("Easy Green (no Every): Last only", /Easy Green\s*Last [^🧪]*?\(20d Ago\)/.test(sect) && !/Easy Green\s*Last [^🧪]*?Due/.test(sect), sect.slice(0, 400));
  check("never-logged dose with an Every says Never Logged", /Ferts .*?Never Logged/.test(sect), sect.slice(0, 500));
  // esc(): no element made from data, attribute values intact
  check("no <img> injected anywhere", !h.R.querySelector("img[src=x]") && !h.w.__x, h.R.querySelectorAll("img").length);
  check("medicine name shown as text in the Treatment box", h.txt(h.R.querySelector(".treat")).includes(`Kanaplex ${EVIL}`), h.txt(h.R.querySelector(".treat")));
  const tb = h.R.querySelector("[data-tdose]");
  check("Dosed Today button keeps the course id", tb && tb.dataset.tdose === "cx");
  tb.click(); await H.tick(200);
  const dose = h.logs().find((x) => x.treat === "cx");
  check("dose saved with the medicine name as typed", dose && dose.what === `Kanaplex ${EVIL}`, J(dose));
  check("still no injection after save", !h.R.querySelector("img[src=x]") && !h.w.__x);
  // the Treatment form's datalist offers past medicine names, escaped
  h.R.querySelector("[data-treat]").click(); await H.tick();
  const opts = [...h.R.querySelectorAll("#whatlist option")].map((o) => o.value);
  check("Treat form datalist offers the past medicine, escaped", opts.includes(`Kanaplex ${EVIL}`), J(opts));
  // quarantine line + move warning with a hostile row name
  await h.close();
  check("tile escapes medicine name in badge", h.txt(h.tile("Alpha")).includes(`💊 Kanaplex ${EVIL} Day 2 Of 3`), h.txt(h.tile("Alpha")));
  // Title Case on the new short labels
  await h.open("Alpha");
  const labels = [...h.R.querySelectorAll(".treat button, .treat .pos")].map((b) => h.txt(b));
  check("Treatment box labels Title Case", labels.every((l) => /^(💊 Dosed Today|✅ Dosed Today|End Course)$/.test(l)), J(labels));
  h.R.querySelector("[data-treat]").click(); await H.tick();
  const fl = [...h.R.querySelectorAll("label")].map((l) => (l.childNodes[0] && l.childNodes[0].textContent || "").trim()).filter(Boolean);
  check("Treatment form labels", ["Medicine", "Course Length (Days)", "Dose Amount (Optional)"].every((x) => fl.includes(x)), J(fl));
  H.done();
})().catch((e) => { console.error(e); process.exit(1); });
