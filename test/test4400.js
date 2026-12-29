// Photo sync, the pure parts (test4400; apps/shared/photosync.js, docs/launch/roomapps-photosync.md): file names (every
// app's keys go in and come back out, odd characters are safe for Home Assistant, a name that isn't ours is ignored), the
// size a photo is sent at, what a sync plans (a first sync never deletes, a delete needs the last sync to have seen the
// photo on both sides, a wiped side is copied back instead of deleting, a cover picked on one side moves to the other),
// and the words of the result.
const assert = require("assert");
const PS = require("../apps/shared/photosync.js");

// ---------- names ----------
const cases = [
  ["siphon", "tank:t-1767000000000", "t-1767000000000__5.jpg"],
  ["siphon", "row:t-1:r_2", "t-1.row.r=5F2__5.jpg"],
  ["siphon", "plant:t-1:p-9", "t-1.plant.p-9__5.jpg"],
  ["siphon", "entry:lg-12", "lg-12.entry__5.jpg"],
  ["corkbark", "animal:pip_1", "pip=5F1__5.jpg"],
  ["leaflitter", "tank:iso-b17", "b17__5.jpg"],
  ["leaflitter", "row:iso-b17:e3", "b17.row.e3__5.jpg"],
];
for (const [app, key, name] of cases) {
  assert.strictEqual(PS.nameOf(app, { key, at: 5 }), name, `${app} ${key} -> ${name}`);
  assert.deepStrictEqual(PS.parseName(app, name), { key, at: 5, cover: false, name }, `${app} ${name} -> ${key}`);
  const c = PS.nameOf(app, { key, at: 5, cover: true });
  assert.ok(c.endsWith("__5__cover.jpg") && PS.parseName(app, c).cover === true, `${app}: the cover mark`);
}
// any id goes in and comes back: unicode, spaces, dots, underscores, "=" itself; never a character Home Assistant refuses
for (const id of ["Ünïcødé 🐍", "a.b..c", "x__y", "a=b", "~home", "a/b\\c", "-"]) {
  const n = PS.nameOf("siphon", { key: `tank:${id}`, at: 1767000000123 });
  assert.ok(/^[A-Za-z0-9=._-]+$/.test(n) && !/~|\.\.|\/|\\/.test(n), `a safe name for ${JSON.stringify(id)}: ${n}`);
  assert.strictEqual(PS.parseName("siphon", n).key, `tank:${id}`, `${JSON.stringify(id)} comes back`);
  assert.strictEqual(n.split("__").length, 2, "only one __ before the time");
}
// keys an app doesn't sync, and names that aren't ours
assert.strictEqual(PS.nameOf("leaflitter", { key: "tank:b17", at: 5 }), null, "Leaflitter keys carry iso-");
assert.strictEqual(PS.nameOf("siphon", { key: "tank:", at: 5 }), null, "an empty id");
assert.strictEqual(PS.nameOf("siphon", { key: "tank:x", at: 0 }), null, "no time");
assert.strictEqual(PS.nameOf("siphon", { key: "tank:x", at: 1.5 }), null, "a time that isn't whole");
assert.strictEqual(PS.nameOf("nope", { key: "tank:x", at: 5 }), null, "an app that isn't one of the three");
for (const n of ["holiday.jpg", "x__5.png", "x__abc.jpg", "x.tank__5.jpg", "x=G1__5.jpg", "x..row.y__5.jpg", "a.b.c.d__5.jpg", "__5.jpg"]) assert.strictEqual(PS.parseName("siphon", n), null, `not ours: ${n}`);
assert.strictEqual(PS.folderId("corkbark"), "media-source://media_source/local/onemoretank/corkbark");
assert.strictEqual(PS.mediaPath("leaflitter", "b17__5.jpg"), "/media/local/onemoretank/leaflitter/b17__5.jpg");
assert.ok(PS.isSigned("/media/local/onemoretank/siphon/t-1__5.jpg?authSig=abc.DEF-_1"), "a signed link");
assert.ok(PS.isSigned("http://ha.example:8123/media/local/onemoretank/siphon/t-1__5.jpg?authSig=abc"), "a signed link with this page's address");
for (const u of ["/media/local/onemoretank/siphon/t-1__5.jpg", "/media/local/other/x.jpg?authSig=a", "javascript:alert(1)//?authSig=a", '/media/local/onemoretank/siphon/a"b.jpg?authSig=a', "data:image/png;base64,AAAA"]) assert.ok(!PS.isSigned(u), `not a signed link: ${u}`);

// ---------- sizes ----------
assert.deepStrictEqual(PS.fitSize(4032, 3024), { w: 1600, h: 1200 }, "a phone camera photo: 1600 on the long side");
assert.deepStrictEqual(PS.fitSize(3024, 4032), { w: 1200, h: 1600 }, "portrait too");
assert.deepStrictEqual(PS.fitSize(1280, 960), { w: 1280, h: 960 }, "never enlarged");
assert.deepStrictEqual(PS.fitSize(0, 10), { w: 0, h: 0 }, "no size");
assert.strictEqual(PS.MAX_SIDE, 1600); assert.strictEqual(PS.QUALITY, 0.8);

// ---------- what a sync plans ----------
const P = (key, at, cover) => ({ key, at, cover: !!cover, ref: `${key}@${at}` });
const H = (key, at, cover) => ({ key, at, cover: !!cover, name: PS.nameOf("siphon", { key, at, cover }) });
const ids = (l) => l.map((x) => `${x.key}|${x.at}`).sort();
// a first sync: everything goes across, nothing is deleted
let p = PS.plan({ phone: [P("tank:a", 1), P("tank:a", 2)], ha: [H("tank:b", 3)], base: null });
assert.deepStrictEqual(ids(p.upload), ["tank:a|1", "tank:a|2"]); assert.deepStrictEqual(ids(p.download), ["tank:b|3"]);
assert.ok(!p.removeHA.length && !p.removePhone.length, "a first sync deletes nothing");
assert.deepStrictEqual(p.upload.map((x) => x.at), [2, 1], "newest first");
// the same first sync with Home Assistant's folder empty and a phone that has nothing: still nothing deleted
p = PS.plan({ phone: [], ha: [H("tank:b", 3)], base: {} });
assert.deepStrictEqual(ids(p.download), ["tank:b|3"], "an empty base is a first sync too");
// after a sync: a photo deleted on the phone goes from Home Assistant, one deleted in Home Assistant goes from the phone
const base = { "tank:a|1": false, "tank:a|2": false, "tank:a|3": false, "tank:a|4": false, "tank:a|5": false, "tank:a|6": false, "tank:a|7": false, "tank:a|8": false, "tank:a|9": false, "tank:a|10": false };
const all = Object.keys(base).map((k) => +k.split("|")[1]);
p = PS.plan({ phone: all.filter((a) => a !== 3).map((a) => P("tank:a", a)), ha: all.filter((a) => a !== 7).map((a) => H("tank:a", a)), base });
assert.deepStrictEqual(ids(p.removeHA), ["tank:a|3"], "deleted on the phone: deleted in Home Assistant");
assert.deepStrictEqual(ids(p.removePhone), ["tank:a|7"], "deleted in Home Assistant: deleted on the phone");
assert.ok(!p.upload.length && !p.download.length, "nothing else");
assert.strictEqual(Object.keys(p.keep).length, 8, "the rest are kept and known");
// a photo the last sync never saw on both sides is never deleted (it was never uploaded)
p = PS.plan({ phone: [P("tank:a", 1), P("tank:z", 99)], ha: [H("tank:a", 1)], base: { "tank:a|1": false } });
assert.deepStrictEqual(ids(p.upload), ["tank:z|99"], "a phone photo Home Assistant never had is uploaded, not deleted");
// a wiped Home Assistant folder: nothing deleted on the phone, everything sent again
p = PS.plan({ phone: all.map((a) => P("tank:a", a)), ha: [], base });
assert.strictEqual(p.removePhone.length, 0, "an empty folder never deletes the phone's photos");
assert.strictEqual(p.upload.length, 10); assert.strictEqual(p.held.ha, 10);
// even a small one: 2 photos known, the folder empty
p = PS.plan({ phone: [P("tank:a", 1), P("tank:a", 2)], ha: [], base: { "tank:a|1": false, "tank:a|2": false } });
assert.strictEqual(p.removePhone.length, 0, "2 of 2 gone from an empty folder: kept"); assert.strictEqual(p.upload.length, 2);
// a phone that lost its photos: nothing deleted in Home Assistant, they come back
p = PS.plan({ phone: [], ha: all.map((a) => H("tank:a", a)), base });
assert.strictEqual(p.removeHA.length, 0, "a phone with no photos never deletes Home Assistant's"); assert.strictEqual(p.download.length, 10); assert.strictEqual(p.held.phone, 10);
// many gone at once (more than 5 and more than a third of what the last sync saw): copied back, not deleted
const big = {}; for (let i = 1; i <= 15; i++) big[`tank:a|${i}`] = false;
const fifteen = Object.keys(big).map((k) => +k.split("|")[1]);
p = PS.plan({ phone: fifteen.map((a) => P("tank:a", a)), ha: fifteen.filter((a) => a > 6).map((a) => H("tank:a", a)), base: big });
assert.strictEqual(p.removePhone.length, 0, "6 of 15 gone from Home Assistant at once: kept on the phone"); assert.strictEqual(p.held.ha, 6);
p = PS.plan({ phone: fifteen.map((a) => P("tank:a", a)), ha: fifteen.filter((a) => a > 5).map((a) => H("tank:a", a)), base: big });
assert.strictEqual(p.removePhone.length, 5, "5 gone: deleted (an ordinary tidy-up)");
// covers: picked on the phone (not the newest) -> renamed in Home Assistant; picked in Home Assistant -> set on the phone
p = PS.plan({ phone: [P("tank:a", 1, true), P("tank:a", 2)], ha: [H("tank:a", 1), H("tank:a", 2)], base: { "tank:a|1": false, "tank:a|2": false } });
assert.strictEqual(p.renameHA.length, 1); assert.strictEqual(p.renameHA[0].p.at, 1); assert.strictEqual(p.renameHA[0].p.c, true);
p = PS.plan({ phone: [P("tank:a", 1), P("tank:a", 2)], ha: [H("tank:a", 1, true), H("tank:a", 2)], base: { "tank:a|1": false, "tank:a|2": false } });
assert.strictEqual(p.coverPhone.length, 1); assert.strictEqual(p.coverPhone[0].cover, true); assert.strictEqual(p.renameHA.length, 0);
// the newest photo marked as cover is just the newest (no rename back and forth)
p = PS.plan({ phone: [P("tank:a", 1), P("tank:a", 2, true)], ha: [H("tank:a", 1), H("tank:a", 2)], base: null });
assert.ok(!p.renameHA.length && !p.coverPhone.length && Object.keys(p.keep).length === 2, "cover on the newest = no mark");
// two files of one photo (a rename cut short): the one that agrees with the phone stays, the other goes
p = PS.plan({ phone: [P("tank:a", 1, true), P("tank:a", 2)], ha: [H("tank:a", 1), H("tank:a", 1, true), H("tank:a", 2)], base: { "tank:a|1": true, "tank:a|2": false } });
assert.strictEqual(p.dupes.length, 1); assert.ok(!p.dupes[0].cover, "the unmarked copy goes"); assert.strictEqual(p.keep["tank:a|1"], true);

// ---------- words ----------
assert.strictEqual(PS.summary({ sent: 3, got: 1, removedHA: 0, removedPhone: 0, failed: [], held: { ha: 0, phone: 0 }, later: 0 }), "📷 3 Photos Sent, 1 Received");
assert.strictEqual(PS.summary({ sent: 0, got: 1, failed: [] }), "📷 1 Photo Received");
assert.strictEqual(PS.summary({ sent: 0, got: 0, removedHA: 0, removedPhone: 0, failed: [], held: { ha: 0, phone: 0 }, later: 0 }), "", "nothing happened: nothing said");
assert.strictEqual(PS.summary({ sent: 1, failed: [{ op: "upload", why: "Home Assistant Only Takes Photos From An Admin User" }, { op: "upload", why: "x" }, { op: "upload", why: "x" }] }), "📷 1 Photo Sent · 📷 3 Photos Not Sent: Home Assistant Only Takes Photos From An Admin User");
assert.strictEqual(PS.summary({ error: "Can't Reach Home Assistant" }), "📷 Photos Not Synced: Can't Reach Home Assistant");
assert.ok(/12 Photos Missing In Home Assistant: Sent Again, Nothing Deleted On This Phone/.test(PS.summary({ held: { ha: 12, phone: 0 } })));
assert.ok(/📷 4 Photos More Next Sync/.test(PS.summary({ later: 4 })));
assert.strictEqual(PS.why({ status: 401 }), "Home Assistant Only Takes Photos From An Admin User");
assert.strictEqual(PS.why({ code: "unauthorized" }), "Home Assistant Only Takes Photos From An Admin User");
assert.strictEqual(PS.why({ status: 413 }), "The Photo Is Too Big For Home Assistant");
assert.strictEqual(PS.why({ status: 500 }), "Home Assistant Couldn't Save It In Its Media Folder");
assert.strictEqual(PS.why({ code: "unknown_command" }), "Home Assistant Has No Media Folder (Media Source Is Off)");
assert.strictEqual(PS.why(new Error("It took too long to answer (timed out)")), "Can't Reach Home Assistant");
// shipped words: Title Case, no "owner", never "tick"
const src = require("fs").readFileSync(require("path").join(__dirname, "../apps/shared/photosync.js"), "utf8");
assert.ok(!/owner/i.test(src) && !/\btick/i.test(src), "no 'owner', never 'tick'");
console.log("test4400 passed: photo file names, sizes, the sync plan's safety rules and the result's words");
