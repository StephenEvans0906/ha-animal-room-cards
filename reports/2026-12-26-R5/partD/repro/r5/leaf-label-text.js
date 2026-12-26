// R5 (r5D): Leaflitter's bin label QR now holds leaflitter://colony/<id> (no web page, D7 #6 fix), but the Play
// listing and the privacy page still say a scan opens a web page and needs the internet.
//   REPO=<checkout> node leaf-label-text.js
const path = require("path"), fs = require("fs"); const REPO = process.env.REPO || "/root/w/r5wD";
const { boot } = require(path.join(REPO, "test/iso-boot.js"));
(async () => {
  const a = await boot(); await a.card._script("isopod_add", { species: "Dairy Cow", count: "40" }); await new Promise((r) => setTimeout(r, 80));
  let b = a.bins()[0]; const LB = a.w.ARC.ISOLABEL;
  if (a.card._ensureBinId) { await a.card._ensureBinId(b); await new Promise((r) => setTimeout(r, 80)); b = a.bins()[0]; } // (a bin gets its id when its label sheet opens)
  console.log("bin id:", b.d && b.d.id, "· label QR link (isolabel.js linkOf):", LB.linkOf({ _d: b.d }));
  const pick = (f, re) => fs.readFileSync(path.join(REPO, f), "utf8").split("\n").map((l, i) => [i + 1, l]).filter(([, l]) => re.test(l)).map(([n, l]) => `  ${f}:${n}: ${l.trim().replace(/<[^>]+>/g, "").slice(0, 240)}`);
  console.log("texts that describe the label link:");
  console.log([...pick("apps/isopod/store/listing.md", /label/i), ...pick("site/isopod/privacy.html", /label's QR|bin label/i), ...pick("site/leaflitter/help/index.html", /QR code/i)].join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
