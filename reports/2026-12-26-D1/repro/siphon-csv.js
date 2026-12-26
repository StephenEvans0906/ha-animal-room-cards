// D1 Siphon export -> import: the Full Log CSV (Export -> Full Log) read back by the importer (Phone Data -> Import From
// Spreadsheet) into a phone that has the same tanks. Lists what comes back and what doesn't (time, cause, health cases,
// doses, the room equipment purchase).
//   REPO=<checkout> node siphon-csv.js
const path = require("path");
const S = require("./sip.js");
const { J, P, tick } = S;
const I = require(path.join(S.REPO, "app/www/importer.js"));
const FL = require(path.join(S.REPO, "app/www/fishlogic.js"));
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
(async () => {
  S.setClock("2026-12-20T10:00:00");
  const A = await S.boot({ read: S.newReader(), label: "A" });
  await S.makeNew(A);
  const csv = A.card()._exportData("log").text;
  require("fs").writeFileSync(path.join(S.OUT, "out", "siphon-full-log.csv"), csv);
  const read = await I.readFile({ name: "siphon-log.csv", text: csv });
  const sheet = read.sheets[0];
  const an = I.analyze(sheet);
  say("importer reads the Full Log as:", J({ kind: an.kind, mapping: an.mapping }).slice(0, 900));
  const qs = I.questions ? I.questions(an, an.mapping) : [];
  say("questions asked:", J(qs).slice(0, 400));
  // the same tanks on the new phone (as a person would make them first)
  const tanks = P(A.files["fishroom/tanks.json"]).map((x) => ({ ...x, description: J({ ...P(x.description), autoDoses: undefined }) }));
  const lists = { tanks: P(A.files["fishroom/tanks.json"]), log: [], supplies: [], deleted: [] };
  const p = await I.plan([{ sheet, an, mapping: an.mapping }], { dates: "ymd" }, { tanks: lists.tanks.map((t) => ({ name: t.summary, id: P(t.description).id })) });
  const b = await I.build(lists, p, {}, FL, { now: Date.now() });
  if (!b.ok) { say("build refused:", b.error); }
  const logs = (b.ops || []).filter((o) => o.list === "log" && o.op === "add").map((o) => P(o.description));
  const src = P(A.files["fishroom/log.json"]).map((x) => P(x.description));
  say(`entries: ${src.length} on the phone -> ${logs.length} imported`);
  const by = (arr) => arr.reduce((m, d) => ((m[d.type] = (m[d.type] || 0) + 1), m), {});
  say("by type, phone:", J(by(src)), "| imported:", J(by(logs)));
  say("tests with a time, phone:", J(src.filter((d) => d.time).map((d) => d.time)), "| imported:", J(logs.filter((d) => d.time).map((d) => d.time)));
  say("losses with a cause, phone:", J(src.filter((d) => d.cause).map((d) => d.cause)), "| imported:", J(logs.filter((d) => d.type === "loss").map((d) => d.cause || "(none)")));
  say("health cases, phone:", J(src.filter((d) => d.type === "health").map((d) => [d.symptoms, d.outcome || "open"])), "| imported:", J(logs.filter((d) => d.type === "health").map((d) => [d.symptoms, d.outcome || "open"])), "| imported as other types:", J(logs.filter((d) => /health/i.test(J(d)) && d.type !== "health").map((d) => d.type)));
  say("dose amounts, phone:", J(src.filter((d) => d.type === "dose").map((d) => [d.amount, d.unit])), "| imported:", J(logs.filter((d) => d.type === "dose").map((d) => [d.amount, d.unit])));
  say("skipped / notes:", J((p.notes || p.skipped || []).slice ? (p.notes || p.skipped || []).slice(0, 10) : p.notes).slice(0, 800));
  require("fs").writeFileSync(path.join(S.OUT, "out", "siphon-csv.txt"), out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
