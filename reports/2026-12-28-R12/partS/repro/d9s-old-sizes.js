// D9 part S, steps 2 and 3: Siphon tanks with the size shapes older versions and the HA chat wrote.
// For each tank: what the model reads (volume, assumed footprint), whether the tank popup offers the inch Top Off
// buttons, what the calculators / Shopping-dose / Share / Journal get as gallons, then Edit Tank: save unchanged,
// save with one change (Water Change Every), and (where Volume was empty) save after typing the volume.
// Run: REPO=<checkout> node repro/d9s-old-sizes.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r12wS";
const { boot } = require(path.join(REPO, "test/app-boot.js"));
const J = JSON.stringify;
const SIZES = [
  ["ax", "Axolotl", { size: "75g" }],
  ["g90", "Big 90", { size: "90 gal" }],
  ["rk", "Fire Red", { size: "10g (rack)" }],
  ["br", "Essie's", { size: "40g Breeder" }],
  ["lg", "Pluto's", { size: "20g long" }],
  ["cu", "Opae Ula Cube", { size: "about 31 gal cube (20x18x20 in)" }],
  ["st", "Patio Pond", { size: "150g stock tank" }],
  ["vs", "Volume As String", { size: "", volume: "75", }],
  ["vg", "Volume With Unit", { volume: "75g" }],
  ["l20", "Shrimp Rack", { size: "20L" }],
  ["l40", "Pea Puffers", { size: "40L" }],
  ["gl", "Gallon Word", { size: "29 Gallon" }],
  ["g55", "Five Five", { size: "5.5g" }],
  ["dm", "Dims No Unit", { size: "24x12x16" }],
  ["dq", "Dims Quotes", { size: '36"x18"x16"' }],
  ["gp", "Gallon Paren", { size: "75 gallon (48x18x21)" }],
  ["tl", "Tilde", { size: "~20 gal" }],
  ["sp", "Spaced G", { size: "10 g" }],
  ["lv", "Pluto Two", { size: "20g long", volume: 20, volumeUnit: "gal" }],
  ["bv", "Essie Two", { size: "40g Breeder", volume: 40, volumeUnit: "gal" }],
  ["rv", "Fire Red Two", { size: "10g (rack)", volume: 10, volumeUnit: "gal" }],
  ["lit", "Liters Old", { size: "60 L" }],
];
const mk = (id, name, d) => ({ uid: `u-${id}`, summary: name, status: "needs_action", description: J({ id, name, group: "Fish", wcDays: 7, livestock: [], started: "2026-11-01", updated: 1, v: 1, ...d }) });
(async () => {
  const out = [];
  const h = await boot({ layout: !process.env.DASH, files: { "fishroom/tanks.json": J(SIZES.map(([i, n, d]) => mk(i, n, d))) } });
  const { card, R } = h;
  const tank = (id) => card()._model().tanks.find((t) => t.id === id);
  const raw = (id) => h.recs("tanks").find((x) => x.d.id === id).d;
  out.push("## Model and features per old size (before any edit)");
  out.push("id | size typed | model volume | footprint | Top Off buttons | Calculators gal | Shopping/dose gal | Share volume | tile size line (Journal reads the Share volume)");
  for (const [id] of SIZES) {
    const t = tank(id);
    card()._state.open = t.uid; card()._state.ttab = "overview"; card()._state.modal = null; await h.render();
    const inch = !!R('[data-topin="1"]'), galBtns = h.RA("[data-top]").map((b) => b.dataset.top).join(",");
    const cv = card()._calcVolOf(t), sp = card()._spGal(t), sd = card()._shareData(t, []);
    let facts = ""; try { facts = card()._appCardFacts(t).size || ""; } catch (e) { facts = "err"; }
    out.push([id, J(raw(id).size ?? null) + (raw(id).volume != null ? ` vol=${J(raw(id).volume)}` : ""), t.volume === "" ? "''" : J(t.volume), t._std ? `${t._std.std} ${t._std.l}x${t._std.w}` : "none",
      inch ? "inch" : `gal[${galBtns}]`, cv.vol == null ? "none" : +cv.vol.toFixed(1), sp == null ? "none" : +sp.toFixed(1), sd.volume ?? "none", J(facts)].join(" | "));
  }
  card()._state.open = null; await h.render();
  out.push("", "## Edit Tank on each old record");
  out.push("id | Volume box shown | note shown | unchanged save: toast / size / volume | one change (Water Change 5): size / volume / footprint after | typed Volume: size / footprint after");
  for (const [id] of SIZES) {
    const row = [id];
    const open = async () => { const t = tank(id); Object.assign(card()._state, { open: t.uid, editing: t.uid, modal: null }); await h.render(); };
    await open();
    row.push(J(R("#ed_volume") ? R("#ed_volume").value : null));
    const note = [...h.root().querySelectorAll(".esec .muted.small")].map((e) => e.textContent).filter((x) => /Size Before|Assumed/.test(x)).join(" / ");
    row.push(J(note));
    const before = J(raw(id));
    await h.tap("#edsave", 300);
    const r1 = raw(id); row.push(`${J(h.toast())} / ${J(r1.size ?? null)} / ${J(r1.volume ?? null)}${J(r1) === before ? " (unchanged)" : ""}`);
    await open(); R("#ed_wcDays").value = "5"; await h.tap("#edsave", 300);
    const r2 = raw(id), t2 = tank(id); row.push(`${J(r2.size ?? null)} / ${J(r2.volume ?? null)} / ${t2._std ? `${t2._std.std} ${t2._std.l}x${t2._std.w}` : "none"}`);
    await open();
    if (R("#ed_volume") && R("#ed_volume").value === "") {
      const m = /(\d+(?:\.\d+)?)/.exec(r2.size || ""); R("#ed_volume").value = m ? m[1] : "20"; await h.tap("#edsave", 300);
      const r3 = raw(id), t3 = tank(id); row.push(`${J(r3.size ?? null)} / ${t3._std ? `${t3._std.std} ${t3._std.l}x${t3._std.w}` : "none"}`);
    } else { row.push("(box already filled)"); card()._state.editing = null; await h.render(); }
    out.push(row.join(" | "));
  }
  console.log(out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
