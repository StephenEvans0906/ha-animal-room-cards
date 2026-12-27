// test3361 (R7 23): Day Temps / Humidity typed in the card's own text boxes ("88-90°F", "30-40%") are targets when no
// target is set, in the card as in Corkbark (rmodel.js tgtFromText): the sensor check uses them (95°F / 70% is off target,
// on the main page too), Details says "Read From Day Temps", and the stored record isn't changed (no tgt is written). A target that is set wins over the text.
const M = require("../apps/reptile/www/rmodel.js");
const R = require("./reptile-rig.js");
const J = JSON.stringify;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } };
const tex = { id: "tex", name: "Tex", species: "Ball Python", feedDays: 7, tempDay: "88-90°F", humidity: "30-40%", haTemp: "sensor.tex_t", haRh: "sensor.tex_h" };
const ula = { id: "ula", name: "Ula", species: "Ball Python", feedDays: 7, tempDay: "88-90°F", tgt: { tDay: [90, 100] }, haTemp: "sensor.ula_t" };
(async () => {
  const h = R.make({ "todo.reptiles": [{ uid: "a1", summary: "Tex", description: tex }, { uid: "a2", summary: "Ula", description: ula }] });
  const st = (v, u) => ({ state: v, attributes: { unit_of_measurement: u }, last_updated: new Date().toISOString() });
  h.hass.states["sensor.tex_t"] = st("95", "°F"); h.hass.states["sensor.tex_h"] = st("70", "%"); h.hass.states["sensor.ula_t"] = st("95", "°F");
  await h.ready();
  const an = h.card._model().animals, t = an.find((a) => a.id === "tex"), u = an.find((a) => a.id === "ula");
  const s = h.card._sensor(t), su = h.card._sensor(u);
  const cork = M.build({ animals: [{ uid: "a1", summary: "Tex", description: J(tex) }] }, { today: "2026-12-24" }).animals[0];
  ok(J(cork.tgt.tDay) === "[88,90]" && J(cork.tgt.rhDay) === "[30,40]", `Corkbark reads the text: ${J(cork.tgt)}`);
  ok(s && s.inT === false && s.inH === false && J(s.tr) === "[88,90]" && J(s.hrng) === "[30,40]", `card sensor check uses the text targets: ${J(s)}`);
  ok(su && su.inT === true, `a set target wins over the text (95 in 90-100): ${J(su && su.tr)}`);
  ok(J(t.tgtFromText) === J(["tDay", "rhDay"]) && !("tgt" in t && t.tgt && t.tgt.tDay), `the stored tgt isn't filled: ${J(t.tgt)} ${J(t.tgtFromText)}`);
  ok(/Tex/.test(h.text()) && /95/.test(h.text()), `main page names Tex off target: ${h.text().slice(0, 300)}`);
  await h.click("[data-open='a1']");
  ok(/Day Target\s*88–90°F \(Read From Day Temps\)/.test(h.modal()) && /Day RH Target\s*30–40% \(Read From Humidity\)/.test(h.modal()), `Details: ${h.modal().slice(0, 600)}`);
  console.log(fails ? `test3361: ${fails} FAILED` : "test3361 ok: the card reads Day Temps / Humidity text as targets like Corkbark, without writing them");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
