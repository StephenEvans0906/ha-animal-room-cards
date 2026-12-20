// N1R: the photo data-URL check (ARC.photos.validData, store.js parseBackup, photos.restore, photos.add, list/all on rows
// already stored by an older build) against odd inputs, plus how the accepted ones are drawn (esc'd src, no attributes).
const path = require("path");
const { REPO, J, tick, rec, B64, boot2, serialIDB } = require("./h2.js");
const { parseBackup } = require(path.join(REPO, "app/www/store.js"));
const ok = B64("hello photo bytes");
const cases = {
  jpeg: `data:image/jpeg;base64,${ok}`, png: `data:image/png;base64,${ok}`, webp: `data:image/webp;base64,${ok}`, gif: `data:image/gif;base64,${ok}`,
  padded1: `data:image/png;base64,${ok}=`, padded2: `data:image/png;base64,${ok}==`, padded3: `data:image/png;base64,${ok}===`,
  svg: `data:image/svg+xml;base64,${B64('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>')}`, svgPlain: `data:image/svg+xml,<svg onload=alert(1)>`,
  bmp: `data:image/bmp;base64,${ok}`, avif: `data:image/avif;base64,${ok}`, heic: `data:image/heic;base64,${ok}`, jpg: `data:image/jpg;base64,${ok}`,
  upper: `DATA:IMAGE/PNG;BASE64,${ok}`, mixedType: `data:image/PNG;base64,${ok}`, upperB64Word: `data:image/png;BASE64,${ok}`,
  spaceInside: `data:image/png;base64,${ok.slice(0, 4)} ${ok.slice(4)}`, newlineInside: `data:image/png;base64,${ok.slice(0, 4)}\n${ok.slice(4)}`,
  trailingNewline: `data:image/png;base64,${ok}\n`, leadingSpace: ` data:image/png;base64,${ok}`, crlfEnd: `data:image/png;base64,${ok}\r\n`,
  quote: `data:image/png;base64,${ok}"onerror="x`, angle: `data:image/png;base64,${ok}><b>`, js: `javascript:alert(1)//data:image/png;base64,${ok}`,
  jsAfter: `data:image/png;base64,${ok}javascript:alert(1)`, hash: `data:image/png;base64,${ok}#x`, pct22: `data:image/png;base64,${ok}%22`,
  charset: `data:image/png;charset=utf-8;base64,${ok}`, nameParam: `data:image/png;name=a.png;base64,${ok}`, noBase64: `data:image/png,${ok}`,
  emptyPayload: `data:image/png;base64,`, onlyPad: `data:image/png;base64,==`, urlSafe: `data:image/png;base64,ab-_cd`, unicodeLookalike: `data:image/png;base64,${ok}\u0430`,
  nullByte: `data:image/png;base64,${ok}\u0000`, lineSep: `data:image/png;base64,${ok}\u2028`, nonString: 12345,
};
(async () => {
  const w = (await boot2({ tanks: [] })).w, P = w.ARC.photos;
  const rows = [];
  for (const [name, data] of Object.entries(cases)) {
    const parsed = parseBackup(J({ format: "fish-room-backup", version: 1, lists: { tanks: [], log: [], supplies: [], deleted: [] }, photos: [{ key: "tank:ta", at: 1, data }] }));
    let added; try { await P.add("tank:" + name, data); added = true; } catch (e) { added = e.message; }
    rows.push({ name, validData: P.validData(data), parseBackupKeeps: parsed.photos.length, restore: await P.restore([{ key: "tank:r" + name, at: 1, data }]), add: added });
  }
  rows.forEach((r) => console.log(J(r)));
  // agreement between the two copies of the rule
  console.log("store.js and shared.js agree on every case:", rows.every((r) => !!r.parseBackupKeeps === r.validData));
  // rows already in storage from the old build (anything starting "data:image/"): list() and all() leave them out
  const idb = serialIDB();
  const h = await boot2({ tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [] })] }, { idb });
  await h.w.ARC.photos.count(); // open the database
  const db = idb._dbs["siphon-photos"];
  db.rows.push({ id: 900, key: "tank:ta", at: 5, data: 'data:image/png,"><b id="pwn">x</b>' }, { id: 901, key: "tank:ta", at: 4, data: cases.png });
  db.seq = 901;
  console.log("old bad row in storage:", J({ list: (await h.w.ARC.photos.list("tank:ta")).map((x) => x.id), all: (await h.w.ARC.photos.all()).map((x) => x.id), count: await h.w.ARC.photos.count() }));
  await h.open("Main 40"); await tick(100);
  const ban = h.R.querySelector('#ov [data-thumb="tank:ta"]');
  console.log("banner:", J({ html: ban && ban.innerHTML.slice(0, 80), injected: !!h.R.getElementById("pwn") }));
  // the orphan count: is the bad stored row (a tank photo) counted? does Export -> Delete see it?
  // huge base64: time for the check
  for (const mb of [1, 20, 60]) {
    const big = "data:image/png;base64," + "A".repeat(mb * 1024 * 1024), t0 = Date.now(); const v = P.validData(big); const tBad = Date.now();
    const bad = big + "!"; const v2 = P.validData(bad);
    console.log(J({ mb, valid: v, ms: tBad - t0, invalidEndMs: Date.now() - tBad, invalidValid: v2 }));
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
