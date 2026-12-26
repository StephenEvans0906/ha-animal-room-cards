// D4 part 1: controller, monitor and ICP files as a real export might write them. Each variant holds the SAME readings as
// the sample file in test/fixtures/import, written another way (column order, units, BOM, CRLF, UTF-16, semicolons,
// decimal commas, time zones, separate date and time, long layout...). Each is imported into an empty phone and its water
// tests are compared with the sample's (date, time, every value). TZ is America/Phoenix (Stephen's), so a "Z" time is
// 7 hours ahead of the same reading's local time.
process.env.TZ = "America/Phoenix";
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const { I } = L;
const FX = (n) => fs.readFileSync(path.join(L.REPO, "test/fixtures/import", n), "utf8");
const rowsOf = (t) => I.parseDelimited(t).rows.filter((r) => r.some((c) => String(c).trim()));
const csv = (rows, d = ",", eol = "\n") => rows.map((r) => r.map((c) => (/[",;\n]/.test(c) && d !== "\t" && String(c).includes(d) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(d)).join(eol) + eol;
const pad = (n) => String(n).padStart(2, "0");
// "12/18/2026 14:00:00" (local Phoenix) → Date
const usToDate = (s) => { const m = /^(\d+)\/(\d+)\/(\d{4}) (\d+):(\d+)(?::(\d+))?/.exec(s); return new Date(+m[3], +m[1] - 1, +m[2], +m[4], +m[5], +(m[6] || 0)); };
const isoToDate = (s) => { const m = /^(\d{4})-(\d+)-(\d+)[ T](\d+):(\d+)(?::(\d+))?/.exec(s); return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)); };
const zIso = (d) => d.toISOString().replace(/\.000Z$/, "Z");
const offIso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}-07:00`;
const ampm = (d) => `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()} ${(d.getHours() % 12) || 12}:${pad(d.getMinutes())}:${pad(d.getSeconds())} ${d.getHours() < 12 ? "AM" : "PM"}`;
const dc = (v) => String(v).replace(".", ",");
const mapCol = (rows, i, fn) => rows.map((r, k) => (k === 0 ? r : r.map((c, j) => (j === i ? fn(c, r) : c))));
const reorder = (rows, order) => rows.map((r) => order.map((i) => r[i]));
const utf16 = (s) => { const b = Buffer.from("\uFEFF" + s, "utf16le"); return new Uint8Array(b); };
const cp1252 = (s) => new Uint8Array(Buffer.from(s, "latin1"));

const out = [];
const log = (s) => { out.push(s); console.log(s); };
async function sigs(file, o) {
  const x = await L.runImport(file, o);
  if (!x.ok) return { err: `${x.stage}: ${x.error}` };
  return { x, s: x.log.filter((e) => e.type === "test").map(L.sig).sort() };
}
function compare(base, v) {
  if (v.err) return `FAILED ${v.err}`;
  const a = new Set(base.s), b = new Set(v.s);
  const miss = base.s.filter((s) => !b.has(s)), extra = v.s.filter((s) => !a.has(s));
  if (!miss.length && !extra.length) return `same (${v.s.length} tests)`;
  return `DIFFERENT: ${v.s.length} tests vs ${base.s.length}; ${miss.length} missing, ${extra.length} unlike the sample\n      sample : ${miss[0] || "-"}\n      variant: ${extra[0] || "-"}`;
}
(async () => {
  const groups = [];
  // ---------- Apex Fusion datalog ----------
  {
    const t = FX("apex-fusion-datalog.csv"), R = rowsOf(t), H = R[0];
    const v = [];
    v.push(["CRLF", csv(R, ",", "\r\n")]);
    v.push(["BOM + CRLF", "\uFEFF" + csv(R, ",", "\r\n")]);
    v.push(["UTF-16LE with BOM", utf16(csv(R, ",", "\r\n"))]);
    v.push(["columns in another order (Date last)", csv(reorder(R, [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]))]);
    v.push(["quoted cells", R.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n") + "\n"]);
    v.push(["trailing comma on every line", R.map((r) => r.join(",") + ",").join("\n") + "\n"]);
    v.push(["title row above the headings", "Apex Datalog Export,,,,,,,,,\n" + csv(R)]);
    v.push(["ISO date-time, no zone (2026-12-18T14:00:00)", csv(mapCol(R, 0, (c) => { const d = usToDate(c); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`; }))]);
    v.push(["ISO date-time in UTC (…T21:00:00Z)", csv(mapCol(R, 0, (c) => zIso(usToDate(c))))]);
    v.push(["ISO date-time with offset (…T14:00:00-07:00)", csv(mapCol(R, 0, (c) => offIso(usToDate(c))))]);
    v.push(["12-hour clock (12/18/2026 2:00:00 PM)", csv(mapCol(R, 0, (c) => ampm(usToDate(c))))]);
    v.push(["date and time in two columns", csv(R.map((r, k) => (k === 0 ? ["Date", "Time", ...r.slice(1)] : [r[0].split(" ")[0], r[0].split(" ")[1], ...r.slice(1)])))]);
    v.push(["semicolons and decimal commas", csv(R.map((r, k) => (k === 0 ? r : r.map((c, j) => (j ? dc(c) : c)))), ";")]);
    v.push(["commas with quoted decimal commas (\"78,3\")", R.map((r, k) => r.map((c, j) => (k && j ? `"${dc(c)}"` : c)).join(",")).join("\n") + "\n"]);
    v.push(["temperature in °C, heading Tmp (C)", csv(R.map((r, k) => (k === 0 ? r.map((c, j) => (j === 1 ? "Tmp (C)" : c)) : r.map((c, j) => (j === 1 ? String(Math.round(((+c - 32) * 5 / 9) * 100) / 100) : c)))))]);
    v.push(["temperature in °C, heading Tmp only", csv(R.map((r, k) => (k === 0 ? r : r.map((c, j) => (j === 1 ? String(Math.round(((+c - 32) * 5 / 9) * 100) / 100) : c)))))]);
    v.push(["Salt as SG (1.0258)", csv(R.map((r, k) => (k === 0 ? r : r.map((c, j) => (j === 4 ? String(Math.round((1 + +c * 0.000753) * 10000) / 10000) : c)))))]);
    v.push(["probe names renamed by the user (Tmp_DT, pH_DT, ORP_DT…)", csv([H.map((c, j) => (j && j < 8 ? `${c}_DT` : c)), ...R.slice(1)])]);
    v.push(["epoch seconds (1766113200)", csv(mapCol(R, 0, (c) => String(Math.round(usToDate(c).getTime() / 1000))))]);
    // the long layout (one probe value per row), as a record log might give it
    const long = [["Date", "Probe", "Value"]]; for (const r of R.slice(1)) for (let j = 1; j < 8; j++) long.push([r[0], H[j], r[j]]);
    v.push(["one probe value per row (Date, Probe, Value)", csv(long)]);
    groups.push({ name: "apex-fusion-datalog.csv", base: t, v });
  }
  // ---------- GHL ProfiLux ----------
  {
    const t = FX("ghl-profilux-export.csv"), R = rowsOf(t);
    const toDot = (c) => c.replace(/(\d),(\d)/, "$1.$2");
    const v = [];
    v.push(["commas with decimal points", csv(R.map((r, k) => (k ? r.map(toDot) : r)))]);
    v.push(["Date/Time in one cell (18.12.2026 08:00:00)", csv(R.map((r, k) => (k === 0 ? ["Date/Time", ...r.slice(2)] : [`${r[0]} ${r[1]}:00`, ...r.slice(2)])), ";")]);
    v.push(["ISO dates", csv(mapCol(R, 0, (c) => c.split(".").reverse().join("-")), ";")]);
    v.push(["Windows-1252 bytes and CRLF", cp1252(csv(R, ";", "\r\n"))]);
    v.push(["°F instead of °C", csv(R.map((r, k) => (k === 0 ? r.map((c) => c.replace("°C", "°F")) : r.map((c, j) => (j === 2 ? dc(Math.round((+toDot(c) * 9 / 5 + 32) * 10) / 10) : c)))), ";")]);
    v.push(["dates with 2-digit years (18.12.26)", csv(mapCol(R, 0, (c) => c.replace(/\.20(\d\d)$/, ".$1")), ";")]);
    groups.push({ name: "ghl-profilux-export.csv", base: t, v });
  }
  // ---------- Seneye ----------
  {
    const t = FX("seneye-export.csv"), R = rowsOf(t);
    const v = [];
    v.push(["UTC timestamps (…Z)", csv(mapCol(R, 0, (c) => zIso(isoToDate(c))))]);
    v.push(["epoch milliseconds", csv(mapCol(R, 0, (c) => String(isoToDate(c).getTime())))]);
    v.push(["no light columns (Seneye Pond / Home)", csv(R.map((r) => r.slice(0, 4)))]);
    v.push(["semicolons and decimal commas", csv(R.map((r, k) => (k ? r.map((c, j) => (j ? dc(c) : c)) : r)), ";")]);
    v.push(["Temperature (°F)", csv(R.map((r, k) => (k === 0 ? r.map((c) => c.replace("°C", "°F")) : r.map((c, j) => (j === 1 ? String(Math.round((+c * 9 / 5 + 32) * 100) / 100) : c)))))]);
    v.push(["dates as 19/12/2026 00:30", csv(mapCol(R, 0, (c) => { const d = isoToDate(c); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; }))]);
    groups.push({ name: "seneye-export.csv", base: t, v });
  }
  // ---------- Hanna Lab ----------
  {
    const t = FX("hanna-lab-export.csv"), R = rowsOf(t);
    const v = [];
    v.push(["24-hour times", csv(mapCol(R, 1, (c) => { const m = /(\d+):(\d+) (AM|PM)/.exec(c); let h = +m[1] % 12; if (m[3] === "PM") h += 12; return `${pad(h)}:${m[2]}`; }))]);
    v.push(["no Unit column, unit in the value (8.4 dKH)", csv(R.map((r, k) => (k === 0 ? r.slice(0, 5) : [...r.slice(0, 4), `${r[4]} ${r[5]}`])))]);
    v.push(["columns in another order", csv(reorder(R, [3, 4, 5, 0, 1, 2]))]);
    v.push(["Calcium unit mg/L, Alkalinity °dKH", csv(R.map((r, k) => (k === 0 ? r : r.map((c, j) => (j === 5 ? c.replace("ppm", "mg/L").replace("dKH", "°dKH") : c)))))]);
    v.push(["Alkalinity in meq/L", csv(R.map((r, k) => (k && /Alkalinity/.test(r[3]) ? [...r.slice(0, 4), String(Math.round((+r[4] / 2.8) * 1000) / 1000), "meq/L"] : r)))]);
    v.push(["Phosphorus in ppm (0.045) not ppb", csv(R.map((r, k) => (k && r[5] === "ppb" ? [...r.slice(0, 4), String(+r[4] / 1000), "ppm"] : r)))]);
    groups.push({ name: "hanna-lab-export.csv", base: t, v });
  }
  // ---------- ICP ----------
  {
    const t = FX("icp-triton-style.csv");
    const v = [];
    v.push(["BOM + CRLF", "\uFEFF" + t.replace(/\r?\n/g, "\r\n")]);
    v.push(["Sample Date as 01.12.2026", t.replace("Sample Date: 2026-12-01", "Sample Date: 01.12.2026")]);
    v.push(["Unit µg/l spelled ug/L and ppb", t.replace(/µg\/L/g, (m, i) => (i % 2 ? "ug/L" : "ppb"))]);
    v.push(["semicolons and decimal commas", t.split(/\r?\n/).map((l) => I.parseDelimited(l).rows[0] ? I.parseDelimited(l).rows[0].map((c) => c.replace(/^(\d+)\.(\d+)$/, "$1,$2")).join(";") : "").join("\n")]);
    groups.push({ name: "icp-triton-style.csv", base: t, v });
  }
  {
    const t = FX("icp-ati-style.csv"), R = rowsOf(t);
    const v = [];
    v.push(["thousands written with a dot (10.780 mg/L Sodium)", csv(R.map((r, k) => (k && /^\d{4,}$/.test(r[1]) ? [r[0], r[1].replace(/(\d)(\d{3})$/, "$1.$2"), ...r.slice(2)] : r)), ";")]);
    v.push(["commas and decimal points", csv(R.map((r, k) => (k ? r.map((c) => c.replace(/^(\d+),(\d+)$/, "$1.$2")) : r)))]);
    groups.push({ name: "icp-ati-style.csv", base: t, v });
  }
  {
    const t = FX("icp-oceamo-style.csv"), R = rowsOf(t);
    const v = [];
    v.push(["element names, not symbols (Sodium (mg/L))", csv([R[0].map((c) => c.replace(/^([A-Z][a-z]?) /, (m, s) => `${({ Na: "Sodium", Mg: "Magnesium", Ca: "Calcium", K: "Potassium", Sr: "Strontium", B: "Boron", Br: "Bromine", S: "Sulfur", Li: "Lithium", I: "Iodine", Ba: "Barium", Mo: "Molybdenum", Fe: "Iron", Zn: "Zinc" })[s] || s} `)), ...R.slice(1)])]);
    v.push(["columns in another order (Tank first)", csv(reorder(R, [1, 0, ...R[0].map((c, i) => i).slice(2).reverse()]))]);
    groups.push({ name: "icp-oceamo-style.csv", base: t, v });
  }
  for (const g of groups) {
    const base = await sigs({ name: g.name, text: g.base });
    log(`\n=== ${g.name}: sample ${base.err ? base.err : `${base.s.length} tests`}`);
    for (const [label, content] of g.v) {
      const file = typeof content === "string" ? { name: g.name, text: content } : { name: g.name, bytes: content };
      const r = await sigs(file);
      log(`  - ${label}: ${compare(base, r)}`);
      if (r.x && process.env.SHOWMAP) log(`      map ${JSON.stringify(r.x.map)}`);
    }
  }
  fs.writeFileSync(path.join(__dirname, "../../out/d4/d4-variants.txt"), out.join("\n") + "\n");
})().catch((e) => { console.error(e); process.exit(1); });
