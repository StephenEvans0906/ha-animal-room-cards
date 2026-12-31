// R13a: Siphon Full Log CSV made by E1's repro (Export → Full Log on main), imported back through the repo's own import
// rig (test/import-rig.js, as test6400). Prints what each row became. Run: REPO=<checkout> node sip-fulllog-roundtrip.js [csv]
const path = require("path"), fs = require("fs");
const REPO = path.resolve(process.env.REPO || "/root/w/r13aw");
const { bootApp, rec } = require(path.join(REPO, "test/import-rig"));
const CSV = fs.readFileSync(process.argv[2] || path.join(__dirname, "../../out/e1/e1-sip-log.csv"), "utf8");
const J = JSON.stringify;
(async () => {
  const files = { "fishroom/tanks.json": J([rec("Planted 40", { id: "planted-40", name: "Planted 40", livestock: [{ name: "Ember Tetras", count: 11 }] }), rec("Shrimp 10", { id: "shrimp-10", name: "Shrimp 10", livestock: [{ name: "Blue Dream Shrimp", count: 15 }] })]) };
  const h = await bootApp(files);
  await h.open("siphon-log-2026-12-21.csv", CSV);
  await h.check();
  console.log("note:", h.$("si_fulllog") ? h.$("si_fulllog").textContent.replace(/\s+/g, " ").slice(0, 200) : "(no Full Log note)");
  await h.go();
  for (const l of h.log()) console.log(l.date, l.tankId, l.type, Object.keys(l).filter((k) => /^p_c_/.test(k)).join(","), (l.what || ""), (l.note || "").slice(0, 80));
  const bad = h.log().filter((l) => l.type === "expense" || Object.keys(l).some((k) => /^p_c_/.test(k)));
  console.log(bad.length ? `✗ ${bad.length} rows became a Purchase or a made-up reading` : "✓ no Sale or Added as a Purchase, no Percent / Fee reading");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
