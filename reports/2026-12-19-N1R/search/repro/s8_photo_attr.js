// A photo record from a backup file passes the "data:image/" checks (store.js parseBackup, ARC.photos.restore) but its
// data is put into <img src="..."> without esc(): a quote in it closes the attribute and adds new ones.
const { boot, rec, tick, read, REPO, fakeIndexedDB } = require("./harness");
const path = require("path");
const { parseBackup } = require(path.join(REPO, "app/www/store.js"));
(async () => {
  const evil = 'data:image/png;base64,AA" onerror="window.__pwned=1" x="';
  const backup = JSON.stringify({ format: "fish-room-backup", version: 1, lists: { tanks: [], log: [], supplies: [] }, photos: [{ key: "tank:ta", at: 1, data: evil }] });
  const parsed = parseBackup(backup);
  console.log("parseBackup ok:", parsed.ok, "| photos kept:", (parsed.photos || []).length, parsed.ok ? "" : parsed.error);
  const h = await boot({ tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", livestock: [] })] }, { setup: (w) => { w.indexedDB = fakeIndexedDB(); } });
  const n = await h.w.ARC.photos.restore([{ key: "tank:ta", at: 1, data: evil }]);
  console.log("ARC.photos.restore added:", n);
  await h.open("Main 40"); await tick(120);
  const img = h.R.querySelector('[data-thumb="tank:ta"] img');
  console.log("banner <img> attributes:", img ? [...img.attributes].map((a) => `${a.name}=${JSON.stringify(a.value)}`).join("  ") : "(none)");
  h.R.querySelector('[data-thumb="tank:ta"]').click(); await tick(80);
  const vimg = h.R.querySelector("#phv img");
  console.log("viewer <img> attributes:", vimg ? [...vimg.attributes].map((a) => `${a.name}=${JSON.stringify(a.value)}`).join("  ") : "(none)");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
