// D4: Corkbark's Import A Spreadsheet (animals, log and sensor CSVs) and Hand Over Records, in the real app (jsdom).
// Part 1: sensor and log files written the ways other apps write them (Celsius headings, decimal commas, time zones).
// Part 2: hostile Hand Over Records files (wrong types, script in names, built-in names, deep nesting, huge logs).
// Part 3: hostile spreadsheets through Corkbark's own analyze / plan.
process.env.TZ = "America/Phoenix";
const fs = require("fs"), path = require("path");
const { boot, sleep } = require("./corkbark-rig.js");
const { seed, animal, entry } = require("./corkbark-seed.js");
const REPO = process.env.REPO || "/root/w/r5wB";
const X = require(path.join(REPO, "app/www/importer.js")), IM = require(path.join(REPO, "apps/reptile/www/rimport.js"));
const enc = (s) => new TextEncoder().encode(s);
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const injected = (doc) => [...doc.querySelectorAll("img[src='x'], svg[onload], [onerror], [onload]")].length;
async function sheetOf(T, name, text) { await T.R.addFileBytes(name, typeof text === "string" ? enc(text) : text); await sleep(40); return T.$("#sheethost") ? T.$("#sheethost").textContent : "(no sheet)"; }
(async () => {
  // ---------- Part 1: sensor and log variants ----------
  say("== Part 1: sensor and log files (pure plan; each row is 24.0 °C = 75.2 °F unless said)");
  const sensor = (head, rows) => `${head}\n${rows.join("\n")}\n`;
  const pa = (text, o = {}) => { const s = { name: "f", rows: X.parseDelimited(text).rows }; const an = IM.analyze(s, X); if (!an.ok) return { err: an.error }; return { an, pl: IM.plan(an, { X, M: null, existing: { animals: [], log: [] }, today: "2026-12-24", animal: { id: "rex", name: "Rex" }, ...o }) }; };
  const sCases = [
    ["Temperature (°C) [as test2147]", "Date,Temperature (°C),Humidity (%)", ["2026-12-20 10:00,24.0,60"]],
    ["Govee style: Temperature_Celsius", "Timestamp for sample frequency every 1 min,Temperature_Celsius,Relative_Humidity", ["2026-12-20 10:00:00,24.0,60"]],
    ["SwitchBot style: Temperature(℃)", "Date,Temperature(℃),Relative_Humidity(%)", ["2026-12-20 10:00,24.0,60"]],
    ["Temp °C (no brackets)", "Date,Temp °C,RH", ["2026-12-20 10:00,24.0,60"]],
    ["Celsius in the cells (24.0 °C)", "Date,Temperature,Humidity", ["2026-12-20 10:00,24.0 °C,60 %"]],
    ["semicolons and decimal commas", "Date;Temperature (°C);Humidity (%)", ["2026-12-20 10:00;24,0;60,5"]],
    ["UTC timestamp (…T17:00:00Z = 10:00 here)", "Timestamp,Temperature (°C),Humidity (%)", ["2026-12-20T17:00:00Z,24.0,60"]],
    ["epoch seconds", "Timestamp,Temperature (°C),Humidity (%)", [String(Math.round(new Date(2026, 11, 20, 10).getTime() / 1000)) + ",24.0,60"]],
  ];
  for (const [label, head, rows] of sCases) {
    const r = pa(sensor(head, rows));
    if (r.err) { say(`  - ${label}: refused: ${r.err}`); continue; }
    const e = r.pl.entries[0];
    say(`  - ${label}: ${e ? `${e.date} ${e.time} ${e.tempF}°F RH ${e.rh}` : `nothing (bad: ${JSON.stringify(r.pl.bad)}, read ${r.pl.readingsRead})`}`);
  }
  const lCases = [
    ["weight in grams with decimal comma (semicolons)", "Name;Date;Weight (g)\nRex;20.12.2026;1250,5\n"],
    ["weight with a thousands dot (1.250 g) in a semicolon file", "Name;Date;Weight (g)\nRex;20.12.2026;1.250\n"],
    ["weight with a thousands comma (1,250 g)", "Name,Date,Weight (g)\nRex,12/20/2026,\"1,250\"\n"],
    ["weight in kg (1.25)", "Name,Date,Weight (kg)\nRex,12/20/2026,1.25\n"],
    ["BOM, CRLF, columns reordered", "\uFEFFWeight (g),Date,Name\r\n1250,12/20/2026,Rex\r\n"],
  ];
  for (const [label, text] of lCases) { const r = pa(text); say(`  - ${label}: ${r.err ? `refused: ${r.err}` : r.pl.entries.map((e) => `${e.type} ${e.date} ${e.grams != null ? e.grams + " g" : ""}`).join("; ") || `nothing (${JSON.stringify(r.pl.bad)})`}`); }

  // ---------- Part 2: hostile Hand Over Records ----------
  say("\n== Part 2: hostile Hand Over Records, opened on a phone with Rex (More → Backup & Restore → Add From A File)");
  const XSS = `<img src=x onerror="window.__pwned=(window.__pwned||0)+1">`;
  const ho = (animalObj, log, extra = {}) => JSON.stringify({ format: "corkbark-handover", version: 1, app: "Corkbark", made: "2026-12-20T10:00:00Z", id: "luna", animal: animalObj, log, ...extra });
  const deep = (n) => { let o = {}; const root = o; for (let i = 0; i < n; i++) { o.x = {}; o = o.x; } return root; };
  const hCases = [
    ["script in every text field", ho({ name: XSS, species: XSS, morph: XSS, hets: XSS, notes: XSS, damName: XSS, sireName: XSS, source: XSS }, [{ id: "a", type: "feed", date: "2026-12-01", prey: XSS, note: XSS }, { id: "b", type: XSS, date: "2026-12-02", note: XSS }], { app: XSS, made: XSS })],
    ["wrong types in the animal (care, tgt, feedDays, sex, hatched…)", ho({ name: "Luna", species: 5, morph: ["a"], sex: { m: 1 }, hatched: 20251201, feedDays: "seven", feedMode: 9, care: "daily", tgt: [1, 2, 3], prey: { x: 1 }, preyPct: "lots", trackWeight: "yes", group: { g: 1 }, stage: 7, lengthIn: "long", guide: 42, notes: ["x"] }, [{ id: "a", type: "weight", date: "2026-12-01", grams: "heavy" }, { id: "b", type: "feed", date: "2026-12-02", prey: { a: 1 }, count: "many", sortKey: "soon" }, { id: "c", type: "shed", date: "2026-12-03", quality: 5 }])],
    ["built-in names (type __proto__ / constructor, name constructor)", JSON.parse(JSON.stringify(ho({ name: "constructor", species: "Ball Python" }, [{ id: "a", type: "constructor", date: "2026-12-01" }, { id: "b", type: "toString", date: "2026-12-02" }, { id: "c", type: "feed", date: "2026-12-03", __proto__x: 1 }]))).replace('"__proto__x"', '"__proto__"')],
    ["entries pointing at the buyer's own animals (mateId, clutchId, animalId)", ho({ name: "Luna" }, [{ id: "a", type: "pair", date: "2026-12-01", mateId: "rex", animalId: "rex" }, { id: "b", type: "lay", date: "2026-12-02", clutchId: "c1", mateId: "rex" }])],
    ["deeply nested care (10,000 levels)", ho({ name: "Luna", care: "@DEEP@" }, []).replace('"@DEEP@"', '{"x":'.repeat(10000) + "1" + "}".repeat(10000))],
    ["20,001 log entries", ho({ name: "Luna" }, Array.from({ length: 20001 }, (_, i) => ({ id: `e${i}`, type: "feed", date: "2026-12-01", prey: "Rat" })))],
    ["a photo that isn't an image", ho({ name: "Luna" }, [], { photo: "data:text/html;base64,PHNjcmlwdD4=" })],
    ["empty file", ""],
    ["not JSON after the format", `{"format":"corkbark-handover",${"[".repeat(200000)}`],
  ];
  for (const [label, text] of hCases) {
    const T = await boot(seed({ animals: [animal("Rex", { species: "Ball Python", group: "snake", sex: "Male" })], settings: { pro: true } }), undefined, (w) => { w.TextDecoder = TextDecoder; w.TextEncoder = TextEncoder; }); // (a WebView has TextDecoder; jsdom's window lacks it)
    const errs = []; T.w.addEventListener("error", (e) => errs.push(String(e.message || e.error)));
    T.w.console.error = (...a) => errs.push(a.join(" ").slice(0, 200));
    await T.click('[data-act="tab"][data-t="more"]'); await T.click('[data-act="more:backup"]');
    const t0 = Date.now();
    let s, res;
    try {
      s = await sheetOf(T, "records.json", text);
      const title = T.$("#shtitle") ? T.$("#shtitle").textContent : ""; const shText = s.replace(/\s+/g, " ").slice(0, 160);
      if (T.$('[data-act="save"]') && /^Add /.test(title)) {
        await T.click('[data-act="save"]'); await sleep(60);
        const lu = T.R.model.animals.find((a) => a.id !== "rex");
        // open the new animal's page and its log, then Today
        let pageOk = "no animal";
        if (lu) { try { T.R.ui.animal = lu.id; T.R.ui.atab = "log"; T.R.render(); await sleep(20); T.R.ui.atab = "details"; T.R.render(); await sleep(20); T.R.ui.animal = null; T.R.render(); pageOk = `animal page drew (${(T.$("main") || { textContent: "" }).textContent.length} chars)`; } catch (e) { pageOk = `animal page THREW ${e.message}`; } }
        const rexLog = T.R.db.lists.log.map((x) => JSON.parse(x.description)).filter((d) => d.animalId === "rex" || d.mateId === "rex").map((d) => `${d.type}:${d.animalId}/${d.mateId || ""}`);
        res = `"${title}" [sheet: ${shText}] → toast "${T.toast()}"; ${pageOk}; entries on/with Rex ${JSON.stringify(rexLog)}; types ${JSON.stringify([...new Set(T.R.db.lists.log.map((x) => JSON.parse(x.description).type))].slice(0, 8))}`;
      } else res = `"${title || "(no sheet)"}" toast "${T.toast()}"`;
    } catch (e) { res = `THREW ${e && e.message}`; }
    say(`  - ${label}: ${Date.now() - t0} ms: ${res}; injected ${injected(T.w.document)}; __pwned ${T.w.__pwned || 0}; errors ${JSON.stringify(errs.slice(0, 3))}; Object.prototype keys ${JSON.stringify(Object.keys(T.w.Object.prototype))}`);
  }

  // ---------- Part 3: hostile spreadsheets through Corkbark's analyze / plan ----------
  say("\n== Part 3: hostile spreadsheets (Corkbark analyze + plan, pure)");
  const big = (n) => "Name,Date,Weight (g)\n" + Array.from({ length: n }, (_, i) => `A${i % 500},12/${(i % 28) + 1}/2026,${100 + (i % 50)}`).join("\n");
  const sens = (n) => "Date,Temperature (°F),Humidity (%)\n" + Array.from({ length: n }, (_, i) => { const t = new Date(2026, 0, 1, 0, i); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")} ${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")},${70 + (i % 10)},${50 + (i % 20)}`; }).join("\n");
  const pCases = [
    ["log with 50,000 rows, 500 new animals", big(50000)],
    ["sensor with 500,000 readings (a year at 1/min)", sens(500000)],
    ["animal names __proto__, constructor, script", `Name,Species,Sex\n__proto__,Ball Python,M\nconstructor,Corn Snake,F\n${XSS.replace(/"/g, "'")},Gecko,M\n`],
    ["empty", ""], ["header only", "Name,Date,Weight\n"], ["one huge cell", `Name,Date,Notes\nRex,12/01/2026,${"y".repeat(20e6)}\n`],
  ];
  for (const [label, text] of pCases) {
    const t0 = Date.now();
    let res;
    try {
      const r = await X.readFile({ name: "f.csv", bytes: enc(text) });
      if (!r.ok) res = `refused: ${r.error}`;
      else { const an = IM.analyze(r.sheets[0], X); if (!an.ok) res = `refused: ${an.error}`; else { const pl = IM.plan(an, { X, M: null, existing: { animals: [], log: [] }, today: "2026-12-24", animal: { id: "rex", name: "Rex" } }); res = `${an.kind}: ${pl.animals.length} animals (${pl.animals.slice(0, 3).map((a) => JSON.stringify(a.name)).join(", ")}), ${pl.entries.length} entries, ${pl.bad.length} bad`; } }
    } catch (e) { res = `THREW ${e.message}`; }
    const ms = Date.now() - t0;
    say(`  - ${label}: ${ms > 5000 ? "SLOW " : ""}${ms} ms: ${res}`);
  }
  fs.writeFileSync(path.join(__dirname, "../../out/d4/d4-corkbark.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
