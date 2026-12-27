// R10 part C, blocker (b) and its class: Corkbark actions on records that hold text longer than the R8 / R9 limits
// (the card's boxes have no limit, Corkbark's own clutch Father box has none, Home Assistant chat and older builds kept
// any length). Each action below is an ordinary tap. Run: REPO=<checkout> node r10-oldlong.js  (output OUT/out/r10-oldlong.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js");
const CR = require("../card-rig.js");
const { item, seedStore, sleep, act, snap, diff, sherr } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const J = JSON.stringify;
const sk = (d) => Date.parse(d + "T12:00:00-07:00");
const rexOf = (x) => ({ id: "rex", name: "Rex", species: "Ball Python", sex: "Male", group: "snake", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", updated: 1, v: 1, ...x });
(async () => {
  // ---------- 1. Make Animals: the father typed in Corkbark's own clutch form, and older long values on the mother ----------
  say("== 1. Corkbark clutch form: Father typed (Not One Of Mine), 100 characters");
  {
    const luna = { id: "luna", name: "Luna", species: "Leopard Gecko", sex: "Female", group: "lizard", feedDays: 7, acquired: "2024-01-01", updated: 1, v: 1 };
    const T = await L.boot({ store: seedStore({ animals: [item("Luna", luna, "u-luna")], settings: { pro: true } }) });
    await act(T, "brclutchnew", { id: "luna" }, 120);
    const sel = T.w.document.getElementById("b_sire"); sel.value = "__other"; sel.dispatchEvent(new T.w.Event("change", { bubbles: true })); await sleep(30);
    T.fill("b_sirename", "Big " + "f".repeat(96)); T.fill("b_count", "4");
    await T.click('#sheethost [data-act="save"]', 150);
    const c = T.R.db.lists.log.map((it) => JSON.parse(it.description)).find((e) => e.type === "clutch");
    say(`   clutch saved: toast ${J(T.toast())} · error ${J(sherr(T))} · stored what length ${c && c.what ? c.what.length : "-"}`);
  }
  say("== 1b. Make Animals from a clutch whose stored values are longer than R9's update caps");
  const mk = [
    ["control", {}, {}],
    ["Father typed 100 characters (sireName cap 80, new in R9)", {}, { what: "Big " + "f".repeat(96) }],
    ["Father typed 81 characters", {}, { what: "Big " + "f".repeat(77) }],
    ["Father typed 120 characters with an 80-character mother name (lineage over 200)", { name: "L".repeat(80) }, { what: "F".repeat(120) }],
    ["mother species 100 characters (R9 #8, cut and named)", { species: "Leopard Gecko " + "x".repeat(86) }, {}],
    ["mother guide id 100 characters", { guide: "g".repeat(100) }, {}],
  ];
  for (const [label, x, cx] of mk) {
    const luna = { id: "luna", name: "Luna", species: "Leopard Gecko", sex: "Female", group: "lizard", feedDays: 7, acquired: "2024-01-01", updated: 1, v: 1, ...x };
    const log = [item("2026-10-01 · Luna · Clutch Laid · 4", { id: "c1", animalId: "luna", type: "clutch", count: 4, good: 4, date: "2026-10-01", sortKey: sk("2026-10-01"), updated: 1, v: 1, ...cx }, "u-c1"),
      item("2026-12-01 · Luna · Hatched · 2", { id: "h1", animalId: "luna", type: "hatch", clutchId: "c1", count: 2, date: "2026-12-01", sortKey: sk("2026-12-01"), updated: 1, v: 1 }, "u-h1")];
    const T = await L.boot({ store: seedStore({ animals: [item(luna.name, luna, "u-luna")], log, settings: { pro: true } }) });
    await act(T, "brhatchlings", { id: "c1" }, 120);
    await act(T, "brmakeall", {}, 200);
    const kids = T.R.db.lists.animals.slice(1).map((it) => JSON.parse(it.description));
    say(`${kids.length ? "added " : "FAILED"} Make Animals, ${label}: toast ${J(T.toast())} · hatchlings ${kids.length}${kids[0] ? " · sireName " + (kids[0].sireName || "").length + " ch · lineage " + (kids[0].lineage || "").length + " ch · species " + (kids[0].species || "").length + " ch" : ""}`);
  }
  // ---------- 2. Hand Over of a hatchling made before R9 (sireName up to 120) and other values Hand Over keeps but R9 caps ----------
  say("\n== 2. Hand Over Records of an animal with values R9 capped on update but Hand Over doesn't cut");
  const ho = [
    ["control", {}],
    ["sireName 100 characters (a hatchling made on R8 from a typed Father)", { sireName: "S".repeat(100) }],
    ["own care item name 50 characters (Hand Over keeps 80, update caps 40)", { careOwn: [{ k: "own_perch", name: "Perch Check " + "p".repeat(38), every: 14 }], care: { own_perch: 14 } }],
    ["damName 300 characters", { damName: "D".repeat(300) }],
  ];
  for (const [label, x] of ho) {
    const T = await L.boot({ store: seedStore({ animals: [item("Kyle", rexOf({ id: "kyle", name: "Kyle", ...x }), "u-kyle")], log: [item("2026-12-20 · Kyle · Weighed", { id: "w1", animalId: "kyle", type: "weight", grams: 52, date: "2026-12-20", sortKey: 1, updated: 1, v: 1 }, "u-w1")], settings: { pro: true } }) });
    const IM = T.w.CorkbarkImport;
    const h = IM.makeHandover(T.R.db.lists.animals[0], T.R.db.lists.log, { names: {}, appName: "Corkbark", made: "2026-12-24T10:00:00Z", photo: "" });
    const T3 = await L.boot({ store: seedStore({ settings: { pro: true } }) });
    await T3.R.addFileBytes("r.json", new TextEncoder().encode(h)); await sleep(80);
    const sv = T3.$('#sheethost [data-act="save"]'); if (sv) { sv.click(); await sleep(150); }
    const got = T3.R.db.lists.animals[0] ? JSON.parse(T3.R.db.lists.animals[0].description) : null;
    say(`${got ? "added " : "FAILED"} Hand Over, ${label}: toast ${J(T3.toast())} · error ${J(sherr(T3))} · animals ${T3.R.db.lists.animals.length} · entries ${T3.R.db.lists.log.length}`);
  }
  // ---------- 3. ordinary taps on an animal whose stored text is longer than R9's new log caps ----------
  say("\n== 3. Feed, gear ✓, bulb Changed and Edit on records with older long text");
  const taps = [
    ["quick Fed (Today / animal ✓ Fed), stored prey 100 characters (card box has no limit; log prey cap 80 new in R9)", { prey: "Frozen thawed small rat " + "r".repeat(76), feedDays: 7 }, async (T) => { await act(T, "quickfeed", { id: "rex" }, 150); }],
    ["quick Fed, stored prey 80 characters", { prey: "P".repeat(80) }, async (T) => { await act(T, "quickfeed", { id: "rex" }, 150); }],
    ["Feed form (Log → Fed), prey box filled from the stored 100-character prey, Save", { prey: "Frozen thawed small rat " + "r".repeat(76) }, async (T) => { await act(T, "log", { id: "rex", kind: "feed" }, 120); await T.click('#sheethost [data-act="save"]', 150); }],
    ["Edit Animal: own care item named 50 characters (older shape), change only its Every 14 → 10", { careOwn: [{ k: "own_perch", name: "Perch Check " + "p".repeat(38), every: 14 }], care: { own_perch: 14 } }, async (T) => { await act(T, "editanimal", { id: "rex" }, 100); T.fill("a_own_e0", "10"); await T.click('#sheethost [data-act="save"]', 150); }],
    ["gear ✓ on a piece named 130 characters (log What cap 120)", { gear: [{ name: "Thermostat " + "t".repeat(119), every: 30, last: "2026-01-01" }] }, async (T) => { await act(T, "gearrep", { id: "rex", g: "Thermostat " + "t".repeat(119) }, 150); }],
    ["Bulb Changed on a bulb with brand 110 characters (label over 120)", { bulbs: [{ id: "b1", kind: "uvb", type: "t5", brand: "B".repeat(110), strength: "12", installed: "2025-06-01", months: 12 }] }, async (T) => { await act(T, "bulbchg", { id: "rex", b: "b1" }, 150); }],
    ["Bulb Changed on a heat bulb named 130 characters", { bulbs: [{ id: "b1", kind: "heat", name: "H".repeat(130), installed: "2025-06-01" }] }, async (T) => { await act(T, "bulbchg", { id: "rex", b: "b1" }, 150); }],
    ["Bulb Changed on a bulb whose stored id is a number (HA chat)", { bulbs: [{ id: 7, kind: "uvb", type: "t5", installed: "2025-06-01", months: 12 }] }, async (T) => { await act(T, "bulbchg", { id: "rex", b: "7" }, 150); }],
    ["Edit Animal: change only Every on a gear piece named 70 characters", { gear: [{ name: "Thermostat " + "t".repeat(59), every: 180, last: "2026-06-01" }] }, async (T) => { await act(T, "editanimal", { id: "rex" }, 100); T.fill("a_gevery0", "90"); await T.click('#sheethost [data-act="save"]', 150); }],
    ["Edit Animal: only Notes, with prey 100, morph 150, hets 150, enclosure 150, source 150, Day Temps 80, sireName 100, lineage 250, encType 100", { prey: "P".repeat(100), morph: "M".repeat(150), hets: "H".repeat(150), enclosure: "E".repeat(150), source: "S".repeat(150), tempDay: "84-88 " + "x".repeat(74), sireName: "Z".repeat(100), lineage: "Q".repeat(250), encType: "T".repeat(100) }, async (T) => { await act(T, "editanimal", { id: "rex" }, 100); T.fill("a_notes", "calm"); await T.click('#sheethost [data-act="save"]', 150); }],
    ["Edit Animal: name 70 lower-case words, species 100: only Notes (R9 #9)", { name: "Pastel lesser clown het pied female 2024 from Bob Smith reptiles #12 ok", species: "Ball Python " + "p".repeat(88) }, async (T) => { await act(T, "editanimal", { id: "rex" }, 100); T.fill("a_notes", "calm"); await T.click('#sheethost [data-act="save"]', 150); }],
    ["Log a Sale For this animal with Archive As Sold (prey 100 stored)", { prey: "P".repeat(100) }, async (T) => { await act(T, "sale", {}, 100); T.fill("m_what", "Rex"); T.fill("m_price", "150"); const s = T.w.document.getElementById("m_animal"); s.value = "rex"; s.dispatchEvent(new T.w.Event("change", { bubbles: true })); await sleep(60); const c = T.w.document.getElementById("m_arch"); if (c) { c.checked = true; c.dispatchEvent(new T.w.Event("change", { bubbles: true })); } await T.click('#sheethost [data-act="save"]', 150); }],
  ];
  for (const [label, x, run] of taps) {
    const rec = rexOf(x);
    const T = await L.boot({ store: seedStore({ animals: [item(rec.name, rec, "u-rex")], settings: { pro: true } }) });
    const s0 = snap(T); await run(T); await sleep(60);
    const ch = diff(s0, snap(T));
    say(`${label}: toast ${J(T.toast())} · error ${J(sherr(T))} · wrote ${ch.length ? J(ch.map((c) => c.list + (c.after && c.after.type ? ":" + c.after.type : ""))) : "nothing"}`);
  }
  // ---------- 4. the card on the same records (default: the rig's stand-in scripts; use_logic: the script copy) ----------
  say("\n== 4. Reptiles card ✓ Fed with a stored prey of 100 characters");
  for (const cfg of [{}, { use_logic: true }]) {
    const rec = rexOf({ prey: "Frozen thawed small rat " + "r".repeat(76) });
    const h = CR.make({ "todo.reptiles": [{ uid: "a1", summary: "Rex", description: rec }] }, { config: cfg }); await h.ready();
    await h.click("[data-open='a1']"); const fed = h.qa("button").find((b) => /Fed/.test(b.textContent) && !/Refused/.test(b.textContent));
    const n0 = h.toasts.length; if (fed) { fed.click(); await h.tick(150); }
    say(`   card ${cfg.use_logic ? "use_logic" : "default"}: button ${J(fed ? fed.textContent.trim() : "none")} · toasts ${J(h.toasts.slice(n0).map((t) => t.message).join(" | ").slice(0, 120))} · log entries ${h.logs().length}${h.logs()[0] ? " (prey " + (h.logs()[0].prey || "").length + " characters)" : ""}`);
  }
  const OUT = path.join(__dirname, "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "r10-oldlong.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
