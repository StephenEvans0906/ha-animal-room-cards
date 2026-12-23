// Problem reports (problems.js): scrub() takes out the person's data (whole strings from the lists, single words of
// names, capitalized words of notes, quoted text, numbers, emails, links, file paths) and keeps code locations.
const assert = require("assert");
const PR = require("../app/www/problems.js");
const { sampleLists, SECRET, leaks } = require("./problems-rig.js");

const d = PR.dictFrom(sampleLists());
// code fields (ids, types, dates) are not words the person typed; every word they typed is in, lower case
assert.ok(!d.includes("t1") && !d.includes("salt") && !d.includes("l1"), "code fields left out of the dictionary");
for (const w of ["gertrude", "grandma", "rose's", "rose", "gerald", "ohio", "petbarn", "elm", "street", "zebra", "den", "kitchen", "nano", "seachem"]) assert.ok(d.includes(w), `dictionary has the word ${w}`);
const cases = [
  `⚠️ Only 3 ${SECRET.livestock[0]} In ${SECRET.tanks[0]}`,
  `Couldn't save ${SECRET.tanks[1].toUpperCase()}: disk full`,
  `JSONException: Value ${SECRET.tanks[2]} at name of type java.lang.String`,
  `Gertrude was not found`,
  `note: ${SECRET.notes[0]}`,
  `"My Secret Tank" isn't allowed`,
  `Write to tester@example.com about it`,
  `Couldn't open content://com.android.externalstorage.documents/tree/primary%3ADocuments%2FFish`,
  `Couldn't write /storage/emulated/0/Documents/Rose Fish/backup.json`,
  `Rose's tank broke`,
  `pH 7.4 and nitrate 40 ppm, paid $12.99`,
];
for (const c of cases) {
  const s = PR.scrub(c, d);
  assert.deepStrictEqual(leaks(s), [], `no user text in: ${s}`);
  assert.ok(!/\d/.test(s.replace(/[\w.-]+\.(js|java):\d+(:\d+)?/g, "")), `no numbers in: ${s}`);
}
assert.ok(!PR.scrub(cases[5], d).includes("My Secret Tank"), "double-quoted text goes");
assert.ok(PR.scrub(cases[6], d).includes("‹email›") && !PR.scrub(cases[6], d).includes("example.com"), "emails go");
assert.ok(PR.scrub(cases[7], d).includes("‹link›") && !PR.scrub(cases[7], d).includes("Documents"), "content links go");
assert.ok(PR.scrub(cases[8], d).includes("‹path›"), "file paths go");
assert.strictEqual(PR.scrub("pH 7.4 and nitrate 40 ppm", []), "pH # and nitrate # ppm", "values are numbers: they go");
// what stays: code, property names, the app's own file locations
assert.strictEqual(PR.scrub("TypeError: Cannot read properties of undefined (reading 'name')", d), "TypeError: Cannot read properties of undefined (reading 'name')");
assert.strictEqual(PR.scrub("Failed at https://localhost/card/animal-room-cards.js:1234:5", d), "Failed at animal-room-cards.js:1234:5");
assert.ok(PR.scrub("Bad 'Zebra Den 40' row", []).includes("‹text›"), "Title Case single-quoted text goes even when not in the lists");
assert.ok(PR.scrub("x".repeat(900), []).length <= 300, "long text is cut");
// stacks: only code locations, scrubbed too
const st = PR.scrubStack(`Error: ${SECRET.tanks[0]}\n    at render (https://localhost/card/animal-room-cards.js:10:2)\n    at Kitchen Nano (https://localhost/app.js:3:4)\nsome random line ${SECRET.notes[1]}\n  at io.github.stephenevans0906.fishroom.SiphonWidget.onUpdate(SiphonWidget.java:55)\nCaused by: org.json.JSONException: Value ${SECRET.tanks[1]}`, d);
assert.deepStrictEqual(leaks(st), [], "stack scrubbed");
assert.ok(st.includes("animal-room-cards.js:10:2") && st.includes("SiphonWidget.java:55") && !st.includes("random line"), "stack keeps code locations only");
// names that were never saved (not in the lists) still go: only Siphon's own words and code stay
const never = [
  ["⚠️ Zorblax Is Already A Tank", "Zorblax"],
  ["Couldn't open file:///storage/emulated/0/Kevin Docs/a.json", "Kevin"],
  ["Couldn't reach smith.duckdns.org", "duckdns"],
  ["gertrude is sick", "gertrude"],
  ["Backup folder Smith Family Fish is gone", "Smith"],
  ["Not Added: Quorbix Tetra", "Quorbix"],
];
for (const [msg, word] of never) { const out = PR.scrub(msg, d); assert.ok(!out.toLowerCase().includes(word.toLowerCase()), `${word} gone: ${out}`); }
// normalized: a decomposed é and a curly apostrophe still match the saved name
const d2 = PR.dictFrom({ tanks: [{ summary: "Zoë's Café", description: "{}" }] });
assert.ok(!/Zo|Caf/.test(PR.scrub("Couldn't Save Zoë's Café", d2)), "accented names go");
assert.ok(!/Zo|Caf/.test(PR.scrub("Couldn't save Zoe\u0308's Cafe\u0301".normalize("NFD"), d2)), "NFD names match");
assert.ok(!/Zo/.test(PR.scrub("Couldn’t save Zoë’s Café", d2)), "curly apostrophes match");
// a huge dictionary keeps the short names (no cap)
const big = { tanks: Array.from({ length: 9000 }, (_, i) => ({ summary: `Long Tank Name Number ${"x".repeat(30)} ${i}`, description: "{}" })).concat([{ summary: "Bo", description: "{}" }]) };
const dBig = PR.dictFrom(big);
assert.ok(dBig.includes("bo"), "short name kept in a big dictionary");
const t0 = Date.now(); assert.ok(!/\bBo\b/.test(PR.scrub("Bo broke", dBig))); PR.scrub("again Bo", dBig);
assert.ok(Date.now() - t0 < 4000, `fast enough with the regex cached (${Date.now() - t0} ms)`);
// what still reads: the app's own wording and code
assert.strictEqual(PR.scrub("⚠️ Couldn't Save: No space left on device", d), "⚠️ Couldn't Save: No space left on device");
assert.strictEqual(PR.scrub("SiphonBackup.stage failed: java.lang.IllegalStateException", d), "SiphonBackup.stage failed: java.lang.IllegalStateException");
assert.strictEqual(PR.scrub("fish_log: Couldn't save on this phone: disk full", d), "fish_log: Couldn't save on this phone: disk full");
// stacks: free text that only looks like a frame goes
const st2 = PR.scrubStack("Kevin Smith @ home\n    at Kevin Smith (app.js:3:4)\n    at render (https://localhost/app.js:9:1)\n  at java.lang.Thread.run(Native Method)", d);
assert.ok(!/Kevin|home/.test(st2) && /at render \(app\.js:9:1\)/.test(st2) && /Native Method/.test(st2), st2);
console.log("test400 ok");
