// A backup file whose photo "data" holds a quote breaks out of <img src="..."> and puts its own HTML (and an onerror
// script) into the card, both in the thumbnail/banner and in the full-screen viewer. parseBackup and photos.restore only
// check that data starts with "data:image/". Expected: rejected or escaped. Actual: an <img onerror> and a <b id="pwn"> appear.
const path = require("path");
const { REPO, J, tick, rec, boot2 } = require("./h2.js");
const { parseBackup } = require(path.join(REPO, "app/www/store.js"));
(async () => {
  const evil = 'data:image/png;base64,AAAA" onerror="window.__pwned=1" x="';
  const evil2 = 'data:image/png,"><b id="pwn">injected</b><img src="';
  const backup = J({ format: "fish-room-backup", version: 1, lists: { tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [{ name: "Guppy", count: 4 }] })], log: [], supplies: [], deleted: [] },
    photos: [{ key: "tank:ta", at: 2000, data: evil2 }, { key: "tank:ta", at: 1000, data: evil }] });
  const parsed = parseBackup(backup);
  console.log("parseBackup ok:", parsed.ok, "photos passed on:", parsed.photos.length);
  const h = await boot2({ tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [{ name: "Guppy", count: 4 }] })] });
  console.log("restored:", await h.w.ARC.photos.restore(parsed.photos));
  await h.open("Main 40"); await tick(100);
  const ban = h.R.querySelector('[data-thumb="tank:ta"]');
  console.log("banner HTML:", ban ? ban.innerHTML : "(no banner)");
  console.log("injected <b id=pwn> in banner:", !!h.R.getElementById("pwn"));
  if (ban) ban.click(); await tick(80);
  const v = h.R.getElementById("phv");
  console.log("viewer has injected element:", !!(v && v.querySelector("#pwn")));
  // step to the second photo: the onerror attribute lands on the viewer's <img>
  if (v) { v.querySelector('[data-pv="next"]').click(); await tick(); }
  const img = h.R.getElementById("phv") && h.R.getElementById("phv").querySelector(".pvimg img");
  console.log("viewer <img> onerror attribute:", img && img.getAttribute("onerror"));
  const bad = !!h.R.getElementById("pwn") || !!(img && img.getAttribute("onerror"));
  console.log(bad ? "RESULT: BROKEN (HTML from the backup file is injected)" : "RESULT: ok");
})().catch((e) => { console.error(e); process.exit(1); });
