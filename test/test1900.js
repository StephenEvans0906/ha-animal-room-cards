// Data safety, Corkbark photos out of Android's cloud backup (test1900): photo files live in reptileroom/photos/, which the
// Android backup rules leave out of Google's cloud backup (25 MB per app: past it NOTHING is backed up, lists too); the
// lists stay in reptileroom/ and in the cloud backup. Older versions kept the photo files beside the lists: the start-up
// move (rstore.js db.movePhotos) copies each, reads the copy back, and only then takes the older one away. Checked over
// the four older builds' phone storage (test/fixtures/upgrade/corkbark-*.json): every photo byte for byte, a move stopped
// at every single step (the app killed part way) loses nothing, a full phone or a copy that reads back wrong keeps the
// older file, running it again changes nothing, new photos and restores go to photos/ only, and the rules say so.
const fs = require("fs"), path = require("path");
const { boot } = require("./reptile-app-rig.js");
const S = require("../apps/reptile/www/rstore.js");
let failed = 0;
const check = (ok, msg) => { if (ok) console.log(`ok - ${msg}`); else { failed++; console.log(`FAIL - ${msg}`); } };
const DIR = path.join(__dirname, "fixtures/upgrade");
const NOW = Date.parse("2026-12-24T15:00:00");
const isPhoto = (k) => /^reptileroom\/(photo-[\w-]+(\.\d+)?\.txt|photos-[\w-]+\.json)$/.test(k);
const mem = (init) => { const m = new Map(Object.entries(init || {})); return { m, get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const obj = (ls) => Object.fromEntries(ls.m);
// every photo of every animal, with its data: what the owner sees
async function seen(db) {
  const out = {};
  for (const it of db.lists.animals) { const id = JSON.parse(it.description).id; out[id] = { cover: await db.photo(id), t: (await db.timelineData(id)).map((e) => `${e.at}|${e.cover}|${e.cap}|${e.data}`) }; }
  return JSON.stringify(out);
}
// a backend that "dies" (every call throws) after `k` writes or removes: the app killed part way through the move
function dying(ls, k) {
  const be = S.localBackend(ls); let n = 0, dead = false;
  const step = () => { if (dead || ++n > k) { dead = true; throw new Error("killed"); } };
  return { read: async (x) => { if (dead) throw new Error("killed"); return be.read(x); }, write: async (x, t) => { step(); return be.write(x, t); }, remove: async (x) => { step(); return be.remove(x); }, list: be.list, get dead() { return dead; } };
}

(async () => {
  const fx = fs.readdirSync(DIR).filter((f) => /^corkbark-\w+\.json$/.test(f)).sort();
  check(fx.length >= 4, `the older Corkbark builds (${fx.length})`);
  for (const f of fx) {
    const F = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")), tag = F.commit, st = F.storage.localStorage;
    const old = Object.keys(st).filter(isPhoto);
    // what the older build's phone shows, read by the current code before any move
    const ref = await seen(await S.open(S.localBackend(mem(st))));
    // ---- the app starts: the files move, nothing else changes ----
    const h = await boot({ ...st }, NOW);
    const r = await h.R.db.movePhotos(); // (waits for the start-up move, then finds nothing left)
    const d = h.dump();
    check(old.length > 0 && old.every((k) => !(k in d)), `${tag}: no photo file left beside the lists (${old.length} moved)`);
    check(old.every((k) => d[k.replace("reptileroom/", "reptileroom/photos/")] === st[k]), `${tag}: each one in photos/, byte for byte`);
    check(Object.keys(st).filter((k) => !isPhoto(k)).every((k) => d[k] === st[k] || /log|animals|settings/.test(k)), `${tag}: the lists stay where they were`);
    check(r.moved === 0 && r.left === 0, `${tag}: running it again finds nothing to do (${JSON.stringify(r)})`);
    check((await seen(h.R.db)) === ref, `${tag}: every photo, cover and caption the same as before the move`);
    const d2 = h.dump(); await h.R.db.movePhotos(); await h.R.db.tidyPhotos();
    check(JSON.stringify(h.dump()) === JSON.stringify(d2), `${tag}: a third run and the tidy change nothing`);
    const h2 = await boot(h.dump(), NOW + 60000); await h2.R.db.movePhotos();
    check((await seen(h2.R.db)) === ref, `${tag}: after a restart, still every photo`);
    // ---- stopped at every step: nothing is ever lost, and the next start finishes the job ----
    let worst = "";
    for (let k = 0; k <= old.length * 2 + 1; k++) {
      const ls = mem(st), be = dying(ls, k), db = await S.open(be);
      try { await db.movePhotos(); } catch (e) { /* killed */ }
      const mid = await seen(await S.open(S.localBackend(ls)));
      if (mid !== ref) { worst = worst || `stopped after ${k} steps: photos differ`; continue; }
      const db2 = await S.open(S.localBackend(ls)); const r2 = await db2.movePhotos(); await db2.tidyPhotos();
      if (r2.left || (await seen(db2)) !== ref || old.some((x) => ls.getItem(x) != null)) worst = worst || `stopped after ${k} steps: the next start didn't finish (${JSON.stringify(r2)})`;
    }
    check(!worst, `${tag}: stopped at each of ${old.length * 2 + 2} points, every photo is still there and the next start finishes ${worst}`);
  }

  // ---- a half-written copy (the app killed while writing one) is written again from the older file ----
  const F = JSON.parse(fs.readFileSync(path.join(DIR, "corkbark-89b0110.json"), "utf8")), st = F.storage.localStorage;
  const one = Object.keys(st).find((k) => /photo-noodle\.\d+\.txt$/.test(k)), copy = one.replace("reptileroom/", "reptileroom/photos/");
  const ref = await seen(await S.open(S.localBackend(mem(st))));
  {
    const ls = mem({ ...st, [copy]: st[one].slice(0, 300) });
    const db = await S.open(S.localBackend(ls));
    check((await seen(db)) === ref, "a half-written copy: the older file is the one shown");
    const r = await db.movePhotos();
    check(ls.getItem(copy) === st[one] && ls.getItem(one) == null && r.left === 0, "and the move writes it again whole before the older file goes");
  }
  // ---- a full phone: the copy can't be written; the older file stays and is still shown ----
  {
    const ls = mem(st), be = S.localBackend(ls), w = be.write;
    be.write = async (n, t) => { if (n.startsWith("photos/")) throw new Error("disk full"); return w(n, t); };
    const db = await S.open(be); const r = await db.movePhotos();
    check(r.moved === 0 && r.left > 0 && Object.keys(st).filter(isPhoto).every((k) => ls.getItem(k) === st[k]), `a full phone: nothing moved, every older file kept (${JSON.stringify(r)})`);
    check((await seen(db)) === ref, "and every photo still shows");
  }
  // ---- a copy that reads back different (a bad write): the older file stays ----
  {
    const ls = mem(st), be = S.localBackend(ls), w = be.write;
    be.write = async (n, t) => w(n, n.startsWith("photos/photo-noodle") ? t.slice(0, -4) + "AAAA" : t);
    const db = await S.open(be); const r = await db.movePhotos();
    const noodle = Object.keys(st).filter((k) => /photo-noodle\.\d+\.txt$/.test(k));
    check(r.left === noodle.length && noodle.every((k) => ls.getItem(k) === st[k]), `a copy that doesn't read back the same: the older file stays (${r.left} left)`);
    check((await seen(db)) === ref, "and the photos shown are the older, good ones");
    // the next start, with a good write, finishes
    const db2 = await S.open(S.localBackend(ls)); const r2 = await db2.movePhotos();
    check(r2.moved === noodle.length && r2.left === 0 && (await seen(db2)) === ref, "the next start with a good write finishes the move");
  }
  // ---- a photo added, Undo-deleted, restored: only photos/ is written ----
  {
    const h = await boot({ ...st }, NOW); await h.R.db.movePhotos();
    const IMG = "data:image/jpeg;base64,NEWPHOTOAAAA";
    const e = await h.R.db.addPhoto("noodle", IMG, NOW);
    const d = h.dump();
    check(d[`reptileroom/photos/photo-noodle.${e.at}.txt`] === IMG && !Object.keys(d).some(isPhoto), "a new photo is written in photos/ only");
    const text = await h.R.db.exportBackup(new Date(NOW));
    const fresh = await boot({}, NOW + 1000);
    fresh.R.importText(text); await fresh.sleep(40);
    const go = [...fresh.w.document.querySelectorAll(".sheet [data-act]")].find((b) => /restore|replace/i.test(b.textContent) && !/cancel/i.test(b.textContent));
    if (go) { go.click(); await fresh.sleep(300); }
    const fd = fresh.dump(), nPh = Object.keys(fd).filter((k) => /^reptileroom\/photos\/photo-/.test(k)).length;
    check(nPh === 14 && !Object.keys(fd).some(isPhoto), `a backup restored on a fresh phone writes every photo in photos/ only (${nPh})`);
    check(Object.keys(fd).filter((k) => !k.startsWith("reptileroom/photos/") && k.startsWith("reptileroom/")).every((k) => fd[k].length < 400000), "what's beside the lists stays small (no photo there)");
  }
  // ---- the Android backup rules: photos and the Undo Restore copy out of the cloud backup, the lists in ----
  const RES = path.join(__dirname, "../apps/reptile/android/app/src/main");
  const man = fs.readFileSync(path.join(RES, "AndroidManifest.xml"), "utf8");
  check(/android:dataExtractionRules="@xml\/data_extraction_rules"/.test(man) && /android:fullBackupContent="@xml\/backup_rules"/.test(man), "the manifest points at the backup rules");
  const dx = fs.readFileSync(path.join(RES, "res/xml/data_extraction_rules.xml"), "utf8"), bx = fs.readFileSync(path.join(RES, "res/xml/backup_rules.xml"), "utf8");
  const cloud = (dx.match(/<cloud-backup>([\s\S]*?)<\/cloud-backup>/) || [])[1] || "", move = (dx.match(/<device-transfer>([\s\S]*?)<\/device-transfer>/) || [])[1] || "";
  const ex = (x) => [...x.replace(/<!--[\s\S]*?-->/g, "").matchAll(/<exclude domain="(\w+)" path="([^"]+)"/g)].map((m) => `${m[1]}:${m[2]}`);
  for (const [name, list] of [["cloud backup (Android 12+)", ex(cloud)], ["backup (Android 11 and older)", ex(bx)]]) {
    check(list.includes("file:reptileroom/photos") && list.includes("file:reptileroom/before-restore.json"), `${name}: leaves out the photos and the Undo Restore copy`);
    check(!list.some((x) => x === "file:reptileroom" || x === "file:." || /reptileroom\/(animals|log|settings|freezer)/.test(x)), `${name}: keeps the lists`);
    check(!/<include /.test(name === "cloud backup (Android 12+)" ? cloud : bx), `${name}: no include list (everything else is backed up)`);
  }
  check(!ex(move).some((x) => /photos|before-restore|animals|log|settings/.test(x)) && ex(move).includes("file:reptileroom/ha-auth.json") && ex(cloud).includes("file:reptileroom/ha-auth.json") && ex(bx).includes("file:reptileroom/ha-auth.json"), "phone-to-phone transfer keeps everything, photos included; the Home Assistant sign-in never moves");
  const XS = fs.readFileSync(path.join(__dirname, "../apps/reptile/www/rstore.js"), "utf8");
  check(/const PD = "photos\/"/.test(XS) && /exclude domain="file" path="reptileroom\/photos"/.test(dx), "the folder the store writes is the one the rule leaves out");
  check(/db\.movePhotos\(\)/.test(fs.readFileSync(path.join(__dirname, "../apps/reptile/www/rapp.js"), "utf8")), "rapp.js moves the photos at start-up");

  if (failed) { console.log(`test1900: ${failed} failed`); process.exit(1); }
  console.log("test1900: all passed"); process.exit(0);
})().catch((e) => { console.log("FAIL", e && e.stack || e); process.exit(1); });
