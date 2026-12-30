// test5602 (iPad prep, docs/launch/ipad.md): the 13" iPad screenshot sets. Each v2 screenshot script has an --ipad option
// (as --tablet: scripts/store-shots-ipad.js has the size, the drawn iPad and the rendering), every image has an iPad draw
// function, and the three committed sets are eight 2064x2752 RGB PNGs, named as the iPhone set, in the ipad-13 folder
// beside it, which App Store Connect's 13" slot (APP_IPAD_PRO_3GEN_129) and scripts/roomapp-ios/shots.js accept.
const fs = require("fs"), path = require("path"), os = require("os"), assert = require("assert");
const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const I = require("../scripts/store-shots-ipad.js");
const Shots = require("../scripts/roomapp-ios/shots.js");

// 1. the size: Apple's 13" iPad, laid out 1080 wide at the iPad's 3:4 and drawn at exactly its pixels; the app at a 13" iPad's points
assert.deepStrictEqual([I.SIZE.w, I.SIZE.h, I.SIZE.dir], [2064, 2752, "ipad-13"]);
assert.strictEqual(I.W * I.K, 2064); assert.strictEqual(I.H * I.K, 2752, "1440 rows at 2064/1080 are 2752 pixels, no rounding");
assert.deepStrictEqual(I.VIEW, { width: 1032, height: 1376 }, "a 13\" iPad upright, in points");
assert.ok(I.VIEW.width >= 840 && I.VIEW.height >= 500, "the expanded layout (rail, wide grids, dialogs)");
assert.ok(/Macintosh/.test(I.UA) && !/iPhone|iPad|Android/.test(I.UA), "an iPad's WebView user agent (it says Macintosh)");
assert.deepStrictEqual(I.INSETS, { top: 24, bottom: 20 });
assert.ok(Shots.ALL["ipad-13"].sizes.includes(`${I.SIZE.w}x${I.SIZE.h}`) && Shots.ALL["ipad-13"].type === "APP_IPAD_PRO_3GEN_129");

// 2. the drawn iPad and the check
const cap = { src: "data:image/png;base64,AAAA", w: 1032, h: 1376 };
const html = I.ipad(cap, 700, { x: 10, y: 20 });
assert.ok(html.includes(cap.src) && html.includes("10:00") && /border-radius/.test(html), "the screen, the time, round corners");
assert.ok(I.ipadH(cap, 700) > 700 && I.ipadH(cap, 700) < 1000, "upright");
const at = I.ipadAt(cap, 700, { x: 10, y: 20 }, 0, 0); assert.ok(at.x > 10 && at.y > 20 && at.k > 0.6 && at.k < 0.7);
assert.ok(I.frame({ full: cap, head: "<h1>x</h1>" }).includes("<h1>x</h1>"));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "t5602-"));
try {
  const png = (w, h, type) => { const b = Buffer.alloc(33); b.write("\x89PNG\r\n\x1a\n", 0, "latin1"); b.writeUInt32BE(13, 8); b.write("IHDR", 12); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); b[24] = 8; b[25] = type; return b; };
  fs.writeFileSync(path.join(tmp, "ok.png"), png(2064, 2752, 2)); I.checkPng(path.join(tmp, "ok.png"));
  fs.writeFileSync(path.join(tmp, "alpha.png"), png(2064, 2752, 6)); assert.throws(() => I.checkPng(path.join(tmp, "alpha.png")), /RGB/, "no alpha");
  fs.writeFileSync(path.join(tmp, "small.png"), png(2048, 2732, 2)); assert.throws(() => I.checkPng(path.join(tmp, "small.png")), /2064x2752/);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }

// 3. the three scripts: --ipad, the shared module, an iPad draw function for every image, the iPad page
const APPS = [
  { app: "Siphon", script: "scripts/store-shots-v2.js", dir: "store/ios/screenshots-v2" },
  { app: "Corkbark", script: "scripts/reptile-store-shots-v2.js", dir: "store/ios-corkbark/screenshots-v2" },
  { app: "Leaflitter", script: "scripts/isopod-store-shots-v2.js", dir: "store/ios-leaflitter/screenshots-v2" },
];
for (const a of APPS) {
  const src = read(a.script);
  assert.ok(src.includes('"--ipad"') && src.includes('require("./store-shots-ipad.js")'), a.script + ": --ipad and the shared module");
  const t = [...src.matchAll(/tdraw: (\w+),/g)].map((m) => m[1]), i = [...src.matchAll(/idraw: (\w+),/g)].map((m) => m[1]);
  assert.strictEqual(i.length, t.length, a.script + ": an iPad draw function beside every tablet one");
  for (const f of i) assert.ok(new RegExp(`function ${f}\\(`).test(src), `${a.script}: ${f} is defined`);
  assert.ok(src.includes("I.UA") && src.includes("I.checkWords"), a.script + ": the iPad's user agent, and no phone words on its screens");
  assert.ok(!/No iPad set/.test(src), a.script + ": the header says how the iPad set is made");
  assert.ok(src.includes(I.SIZE.dir) || src.includes("I.SIZE.dir"), a.script + ": writes ipad-13");
}

// 4. the committed sets: eight, the iPhone set's names, 2064x2752 RGB, under 10 MB, and the contact sheet
for (const a of APPS) {
  const dir = path.join(ROOT, a.dir, "ipad-13"), phone = Shots.list(path.join(ROOT, a.dir, "6.9")).map((f) => path.basename(f));
  const l = Shots.list(dir);
  assert.deepStrictEqual(l.map((f) => path.basename(f)), phone, a.app + ": the iPhone set's eight, in its order");
  assert.strictEqual(l.length, 8, a.app);
  for (const f of l) {
    const b = fs.readFileSync(f);
    assert.strictEqual(Shots.png(b), "2064x2752", f); assert.strictEqual(b[25], 2, f + ": RGB, no alpha"); assert.ok(b.length < 10 * 1048576, f + ": under 10 MB");
  }
  assert.ok(fs.existsSync(path.join(ROOT, a.dir, "compare-ipad.png")), a.app + ": compare-ipad.png");
  assert.ok(read("docs/launch/ipad.md").includes("`" + a.dir + "/ipad-13/`"), a.app + ": the doc names the folder");
}
// (nothing iPad goes to Apple before the switch: the iPad sizes join only for an app with iPad on)
const on = JSON.parse(read("store/ipad.json"));
for (const app of ["siphon", "corkbark", "leaflitter"]) assert.strictEqual("ipad-13" in Shots.sizes(app), on[app] === true, app);
console.log("ok test5602");
