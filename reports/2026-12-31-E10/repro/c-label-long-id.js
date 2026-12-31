// E10 (Corkbark): one animal whose id is over 200 characters (its name has over 200 letters: the dashboard card and the
// Home Assistant chat take any length, and the app keeps such a record as it comes) makes More → Enclosure Labels throw
// (TypeError at rlabel.js qr() → null), for every animal, not just that one. Also: where the QR stops fitting, and the
// same check for Leaflitter's labels (isolabel.js). REPO=<checkout> node c-label-long-id.js
const fs = require("fs"), path = require("path");
const L = require("./cork-lib.js");
const out = []; const say = (s) => { out.push(s); console.log(s); };
(async () => {
  const LB = require(path.join(L.REPO, "apps/reptile/www/rlabel.js"));
  let n = 1; while (LB.qr(LB.link("a".repeat(n)))) n++;
  say(`rlabel.qr gives null from an id of ${n} characters (corkbark://a/<id>, QR versions 1-10)`);
  const long = "Big Normal Male From The Spring Show " + "Pastel ".repeat(30);
  const id = long.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  const rec = (nm, i) => ({ uid: `u${i}`, summary: nm, status: "needs_action", description: JSON.stringify({ id: i === 0 ? id : `pip${i}`, name: nm, species: "Ball Python", group: "snake", feedDays: 7, acquired: "2026-10-01", added: "2026-10-01", archived: false, updated: 1, v: 1 }) });
  const T = await L.boot({ store: L.seedStore({ animals: [rec(long.trim(), 0), rec("Pip", 1), rec("Noodle", 2)] }) });
  say(`the long animal's id is ${id.length} characters`);
  const e0 = T.errors.length;
  await L.act(T, "tab", { t: "more" }); await L.act(T, "more:labels"); await L.sleep(60);
  const sheet = (T.$("#sheethost") || { textContent: "" }).textContent.replace(/\s+/g, " ").trim();
  say(`More → Enclosure Labels: sheet "${sheet.slice(0, 160)}"`);
  say(`errors: ${T.errors.slice(e0).map((e) => String(e).split("\n")[0].slice(0, 160)).join(" | ") || "none"}`);
  // one label for Pip alone (not the long one): fine?
  await L.act(T, "close"); await L.act(T, "labelopen", { id: "pip1" }); await L.sleep(60);
  say(`Pip's own Print Label: "${(T.$("#sheethost") || { textContent: "" }).textContent.replace(/\s+/g, " ").trim().slice(0, 120)}" · new errors ${T.errors.length - e0}`);
  // Leaflitter (Rule 0): its links use the bin id too
  const IL = fs.readFileSync(path.join(L.REPO, "apps/isopod/src/isolabel.js"), "utf8");
  say(`Leaflitter isolabel.js: qr() null check before .size: ${/const q = qr\(F\.url\)[^;]*;/.test(IL) && !/if \(!q\)/.test(IL) ? "none (same pattern)" : "present"}; new bin ids are capped (bin-<time>-<30 letters>), so only a restored or synced record with a long id could reach it`);
  fs.writeFileSync(path.join(__dirname, "../out/c-label-long-id.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
