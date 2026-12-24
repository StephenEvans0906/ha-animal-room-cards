// Share Tank in the Fish card (jsdom): 📸 Share Tank in the tank popup opens "Share Tank" (preview, Layout, Colors, Show,
// Fun Stats, Corner), choices kept on this device, ✕ goes back to the tank; the data handed to the image carries no water
// values; Share / Save To Photos through the app's window.ARC.sharePng, Download PNG in a browser; every way ends in a
// toast (shared, not shared, saved, downloaded, or why not); hiding "Made With Siphon" is Siphon Pro.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const FX = require("./share-fixtures.js");

const tanks = [
  rec("The Jungle", { id: "j", name: "The Jungle", group: "Fish", volume: 29, volumeUnit: "gal", dimL: 30, dimW: 12, dimH: 18, dimUnit: "in", started: "2025-11-06", wcDays: 7,
    livestock: FX.planted.livestock, plants2: FX.planted.plants.map((n, i) => ({ id: "p" + i, name: n, cells: ["mc"], tags: [] })).concat([{ id: "gone", name: "Dead Plant", cells: [], tags: [], gone: "2026-01-01" }]),
    equipmentList: [{ name: "Chihiros WRGB II", kind: "light", every: 0 }, { name: "Fluval 307", kind: "canister", every: 30 }, { name: "Hydor Heater", kind: "heater", every: 0 }], waterParams: [{ k: "no3", lo: 0, hi: 20 }] }),
  rec(`<b>Bad</b> & "Co"`, { id: "x", name: `<b>Bad</b> & "Co"`, group: "Shrimp", livestock: [{ name: "Blue Dream", count: 40 }] }),
];
const log = [rec("t", { id: "t1", tankId: "j", type: "test", p_no3: 40, p_ph: 6.8, date: "2026-12-20", sortKey: 1 })];
for (let i = 0; i < 52; i++) log.push(rec("wc", { id: "w" + i, tankId: "j", type: "wc", pct: 30, date: `2026-${String(1 + (i % 11)).padStart(2, "0")}-0${1 + (i % 9)}`, sortKey: 10 + i }));
log.push(rec("b", { id: "b1", tankId: "j", type: "birth", what: "Harlequin Rasbora", count: 14, date: "2026-10-01", sortKey: 100 }));
const DATA = { "todo.fish_tanks": tanks, "todo.fish_log": log, "todo.fish_notes": [], "todo.fish_supplies": [], "todo.fish_deleted": [] };

async function boot({ gate = false, pro = null, app = false } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.HTMLCanvasElement.prototype.getContext = () => null; // jsdom has no canvas
  const RD = w.Date, fixed = new RD("2026-12-23T12:00:00").getTime(), t0 = RD.now();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  if (pro !== null) w.SiphonPro = { active: pro };
  for (const f of ["cards/shared.js", "cards/share-card.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  const h = { w, toasts: [], pro: [], made: [], shared: [] };
  // jsdom has no canvas: the image maker is stood in for (test352 makes real PNGs in Chromium)
  w.ARC.shareCard.png = async (data, opts) => { h.made.push({ data, opts }); if (h.pngFail) throw new Error("Out Of Memory"); return { name: "siphon-the-jungle-" + opts.layout + ".png", base64: "iVBORw0KGgo=", dataUrl: "data:image/png;base64,iVBORw0KGgo=", list: {} }; };
  if (app) w.ARC.sharePng = async (o) => { h.shared.push(o); if (h.shareFail) throw new Error("No space left on device"); if (h.shareCancel) return "Not Shared"; return o.mode === "save" ? "Saved To Photos (Pictures/Siphon)" : `Shared ${o.title}`; };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail.message));
  w.document.addEventListener("siphon-pro", (e) => h.pro.push(e.detail.why));
  const F = w.document.createElement("fish-room-card"); F.setConfig({ ask: false, ...(gate ? { pro_gate: true } : {}) }); w.document.body.appendChild(F);
  F.hass = { states: {}, connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: DATA[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async () => ({ response: { ok: true } }) }, callService: async () => {} };
  await tick(60);
  Object.assign(h, { F, R: F.shadowRoot, last: () => h.toasts[h.toasts.length - 1], open: async (uid = "u-j") => { F.shadowRoot.querySelector(`[data-open="${uid}"]`).click(); await tick(); F.shadowRoot.getElementById("sharebtn").click(); await tick(); } });
  return h;
}
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();

(async () => {
  // 1. the button, the popup, what it shows; ✕ goes back to the tank; outside tap too
  {
    const h = await boot();
    const { R } = h;
    R.querySelector('[data-open="u-j"]').click(); await tick();
    const b = R.getElementById("sharebtn");
    assert.ok(b && sq(b.textContent) === "📸 Share Tank", "📸 Share Tank in the tank popup");
    b.click(); await tick();
    assert.strictEqual(sq(R.getElementById("mtitle").textContent), "Share Tank");
    assert.strictEqual(sq(R.querySelector(".msub").textContent), "The Jungle");
    const cv = R.getElementById("shcanvas");
    assert.ok(cv && cv.getAttribute("role") === "img" && /Preview: The Jungle, Square 1080 × 1080/.test(cv.getAttribute("aria-label")), "a labelled preview");
    assert.deepStrictEqual([...R.querySelectorAll("[data-shlayout]")].map((x) => sq(x.querySelector("b").textContent)), ["Square", "Story", "Landscape"]);
    assert.deepStrictEqual([...R.querySelectorAll("[data-shtheme]")].map((x) => sq(x.textContent)), ["Deep Teal", "Light", "Planted Green", "Reef Blue"]);
    assert.deepStrictEqual([...R.querySelectorAll('[aria-labelledby="shl_show"] button')].map((x) => sq(x.textContent)), ["No Photo Yet", "Size", "Age", "Style", "Livestock", "Plants", "Equipment"], "Show toggles (no photo yet: Photo can't be picked)");
    assert.ok(R.querySelector('[aria-labelledby="shl_show"] button').disabled);
    assert.deepStrictEqual([...R.querySelectorAll('[aria-labelledby="shl_stats"] button')].map((x) => sq(x.textContent)), ["Days Running", "Species Count", "Born Here", "Water Changes"]);
    assert.ok(R.getElementById("shdl") && !R.getElementById("shsave"), "a browser: Download PNG (no Save To Photos)");
    // Title Case and no water talk anywhere in the popup
    const ov = R.getElementById("ov");
    for (const el of ov.querySelectorAll("button, .shlab, .mtitle, [aria-label]")) {
      const t = sq(el.getAttribute("aria-label") || el.textContent);
      for (const w of t.split(/[\s·×/,]+/)) if (/^[a-z]/.test(w) && !["gal", "in"].includes(w)) assert.fail(`Title Case: "${w}" in "${t}"`);
    }
    assert.ok(!/nitrate|ppm|\bpH\b|overdue|target/i.test(ov.textContent), "the popup says nothing about water");
    // the data for the image: brag facts only
    const t = h.F._model().tanks.find((x) => x.id === "j");
    const data = JSON.parse(J(h.F._shareData(t)));
    assert.strictEqual(data.wcs, 52, "water changes counted"); assert.strictEqual(data.births, 14, "born here");
    assert.strictEqual(data.dims, "30 × 12 × 18 in"); assert.strictEqual(data.volume, 29);
    assert.deepStrictEqual(data.plants, FX.planted.plants, "active plants only: " + J(data.plants));
    assert.deepStrictEqual(data.gear.map((g) => g.name), ["Chihiros WRGB II", "Fluval 307"], "lights and filters picked by default, not the heater");
    assert.ok(!/p_no3|p_ph|no3|waterParams|statusText|outRange|health/.test(J(data)), "no water values in what the image gets");
    const F2 = JSON.parse(J(h.w.ARC.shareCard.facts(data, {})));
    assert.deepStrictEqual(F2.sub, ["29 Gallons", "30 × 12 × 18 in", "Since November 2025"]);
    // ✕: back to the tank popup; tap outside: the same
    R.getElementById("close").click(); await tick();
    assert.strictEqual(sq(R.getElementById("mtitle").textContent), "The Jungle", "✕ goes back to the tank");
    R.getElementById("sharebtn").click(); await tick();
    R.getElementById("ov").dispatchEvent(new h.w.MouseEvent("click", { bubbles: true })); await tick();
    assert.strictEqual(sq(R.getElementById("mtitle").textContent), "The Jungle", "a tap outside goes back to the tank");
    R.getElementById("close").click(); await tick();
    assert.ok(!R.getElementById("ov"), "✕ on the tank closes it");
    // a name with markup is shown as text
    await h.open("u-x");
    assert.strictEqual(R.querySelector(".msub").textContent, `<b>Bad</b> & "Co"`); assert.ok(!R.querySelector(".msub b"), "escaped");
  }

  // 2. choices: layout, colours, toggles, equipment picks; kept on this device; the image gets them
  {
    const h = await boot();
    const { R, w } = h;
    await h.open();
    R.querySelector('[data-shlayout="story"]').click(); await tick();
    assert.strictEqual(R.querySelector('[data-shlayout="story"]').getAttribute("aria-pressed"), "true");
    assert.ok(/Story 1080 × 1920/.test(R.getElementById("shcanvas").getAttribute("aria-label")) && R.getElementById("shcanvas").classList.contains("sh-story"));
    R.querySelector('[data-shtheme="reef"]').click(); await tick();
    R.querySelector('[data-shshow="plants"]').click(); await tick();
    assert.strictEqual(R.querySelector('[data-shshow="plants"]').getAttribute("aria-pressed"), "false", "Plants off");
    R.querySelector('[data-shshow="wcs"]').click(); await tick();
    const pref = JSON.parse(w.localStorage.getItem("fishroom/pref.share"));
    assert.strictEqual(pref.layout, "story"); assert.strictEqual(pref.theme, "reef"); assert.strictEqual(pref.show.plants, false); assert.strictEqual(pref.show.wcs, false);
    // equipment: off by default; on shows each piece to pick
    assert.ok(!R.querySelector("[data-shgear]"));
    R.querySelector('[data-shshow="gear"]').click(); await tick();
    assert.deepStrictEqual([...R.querySelectorAll("[data-shgear]")].map((x) => `${x.textContent}:${x.getAttribute("aria-pressed")}`), ["Chihiros WRGB II:true", "Fluval 307:true", "Hydor Heater:false"]);
    R.querySelector('[data-shgear="Hydor Heater"]').click(); await tick();
    R.querySelector('[data-shgear="Fluval 307"]').click(); await tick();
    R.getElementById("shdl").click(); await tick(60);
    const m = JSON.parse(J(h.made[h.made.length - 1]));
    assert.strictEqual(m.opts.layout, "story"); assert.strictEqual(m.opts.theme, "reef");
    assert.strictEqual(m.opts.show.plants, false); assert.strictEqual(m.opts.show.wcs, false); assert.strictEqual(m.opts.show.gear, true);
    assert.deepStrictEqual(m.data.gear.map((g) => g.name), ["Chihiros WRGB II", "Hydor Heater"], "the picked equipment");
    // reopened on this device: the same choices
    R.getElementById("close").click(); await tick(); R.getElementById("close").click(); await tick();
    await h.open();
    assert.strictEqual(R.querySelector('[data-shlayout="story"]').getAttribute("aria-pressed"), "true", "layout kept");
    assert.strictEqual(R.querySelector('[data-shtheme="reef"]').getAttribute("aria-pressed"), "true", "colours kept");
    // a damaged choice in storage: defaults
    w.localStorage.setItem("fishroom/pref.share", "{bad json");
    R.getElementById("close").click(); await tick(); R.getElementById("close").click(); await tick();
    await h.open();
    assert.strictEqual(R.querySelector('[data-shlayout="square"]').getAttribute("aria-pressed"), "true", "damaged pref: Square");
  }

  // 3. a browser: Download PNG, its toast; a failure to make the image says so
  {
    const h = await boot();
    const { R, w } = h;
    let clicked = null;
    w.URL.createObjectURL = () => "blob:x"; w.URL.revokeObjectURL = () => {};
    w.HTMLAnchorElement.prototype.click = function () { clicked = this.download; };
    await h.open();
    R.getElementById("shdl").click(); await tick(60);
    assert.strictEqual(clicked, "siphon-the-jungle-square.png"); assert.strictEqual(h.last(), "✅ Downloaded siphon-the-jungle-square.png");
    h.pngFail = true; R.getElementById("shdl").click(); await tick(60);
    assert.strictEqual(h.last(), "⚠️ Couldn't Make The Image: Out Of Memory");
    assert.ok(!R.getElementById("shdl").disabled, "the button works again after a failure");
  }

  // 4. the app: Share and Save To Photos through window.ARC.sharePng; cancel, failure, a double tap
  {
    const h = await boot({ app: true });
    const { R } = h;
    await h.open();
    assert.ok(R.getElementById("shgo") && R.getElementById("shsave") && !R.getElementById("shdl"), "the app: Share and Save To Photos");
    assert.strictEqual(sq(R.getElementById("shgo").textContent), "📤 Share"); assert.strictEqual(sq(R.getElementById("shsave").textContent), "🖼️ Save To Photos");
    R.getElementById("shgo").click(); await tick(60);
    assert.deepStrictEqual({ ...JSON.parse(J(h.shared[0])), base64: "" }, { name: "siphon-the-jungle-square.png", base64: "", title: "The Jungle", mode: "share" });
    assert.strictEqual(h.last(), "✅ Shared The Jungle");
    R.getElementById("shsave").click(); await tick(60);
    assert.strictEqual(h.shared[1].mode, "save"); assert.strictEqual(h.last(), "✅ Saved To Photos (Pictures/Siphon)");
    h.shareCancel = true; R.getElementById("shgo").click(); await tick(60);
    assert.strictEqual(h.last(), "Not Shared", "closing the share sheet isn't an error");
    h.shareCancel = false; h.shareFail = true; R.getElementById("shsave").click(); await tick(60);
    assert.strictEqual(h.last(), "⚠️ Couldn't Save To Photos: No space left on device");
    R.getElementById("shgo").click(); await tick(60);
    assert.strictEqual(h.last(), "⚠️ Couldn't Share: No space left on device");
    // a second tap while the image is being made: one image, a message
    h.shareFail = false; const n = h.made.length;
    R.getElementById("shgo").click(); h.F._shareGo(h.F._model().tanks.find((x) => x.id === "j"), "share"); await tick(80);
    assert.strictEqual(h.made.length, n + 1, "one image for a double tap");
    assert.ok(h.toasts.includes("Just A Moment, Still Making The Image"));
  }

  // 5. Siphon Pro: only Pro hides "Made With Siphon"; Free sees it locked and a way to Pro; the dashboard (no gate) may
  {
    const free = await boot({ gate: true, pro: false, app: true });
    await free.open();
    const mk = free.R.querySelector("[data-shmark]");
    assert.ok(mk.disabled && mk.getAttribute("aria-pressed") === "true", "Free: the mark stays");
    free.R.getElementById("shpro").click();
    assert.deepStrictEqual(free.pro, ["share"], "⭐ Hide It With Siphon Pro opens Siphon Pro");
    free.w.localStorage.setItem("fishroom/pref.share", J({ mark: false }));
    free.R.getElementById("shgo").click(); await tick(60);
    assert.strictEqual(free.made[0].opts.mark, true, "a stored 'off' doesn't count without Pro");
    const pro = await boot({ gate: true, pro: true, app: true });
    await pro.open();
    pro.R.querySelector("[data-shmark]").click(); await tick();
    assert.strictEqual(pro.R.querySelector("[data-shmark]").getAttribute("aria-pressed"), "false", "Pro turns it off");
    pro.R.getElementById("shgo").click(); await tick(60);
    assert.strictEqual(pro.made[0].opts.mark, false);
    const dash = await boot();
    await dash.open();
    assert.ok(!dash.R.querySelector("[data-shmark]").disabled && !dash.R.getElementById("shpro"), "the dashboard has no Pro gate");
  }

  // 6. without the share module (an older bundle) there's no button and nothing breaks
  {
    const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window; for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
    const F = w.document.createElement("fish-room-card"); F.setConfig({}); w.document.body.appendChild(F);
    F.hass = { states: {}, connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: DATA[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async () => ({ response: { ok: true } }) }, callService: async () => {} };
    await tick(60); F.shadowRoot.querySelector('[data-open="u-j"]').click(); await tick();
    assert.ok(!F.shadowRoot.getElementById("sharebtn"));
  }

  // 6b. review fixes: a widget tap while Share is up opens the tank's form; Share's busy flag isn't the card's save lock;
  // an older free-text size still shows; reopening a tank after closing everything shows the tank, not Share
  {
    const h = await boot({ app: true });
    const { R, F } = h;
    await h.open();
    assert.ok(F.widgetOpen("j", "test")); await tick();
    assert.strictEqual(sq(R.getElementById("mtitle").textContent), "The Jungle", "a widget row opens the tank, not Share");
    assert.strictEqual(R.getElementById("ev").value, "test");
    R.getElementById("sharebtn").click(); await tick();
    let release; h.w.ARC.sharePng = () => new Promise((r) => { release = r; });
    R.getElementById("shgo").click(); await tick(60);
    assert.ok(!F._state.busy, "a share sheet left open doesn't hold the card's save lock");
    release("Shared The Jungle"); await tick(40);
    assert.strictEqual(h.last(), "✅ Shared The Jungle");
    F._closeAll(); await tick();
    R.querySelector('[data-open="u-j"]').click(); await tick();
    assert.strictEqual(sq(R.getElementById("mtitle").textContent), "The Jungle", "reopened: the tank popup");
    const old = JSON.parse(J(F._shareData({ ...F._model().tanks.find((x) => x.id === "j"), volume: "", dimL: "", dimW: "", dimH: "", size: "24x12x16 in" })));
    assert.strictEqual(old.dims, "24 × 12 × 16 in"); assert.ok(Math.abs(old.calcVol - 19.95) < 0.1, "an old free-text size: dimensions and the volume they make");
  }

  // 7. the bundle and the app load the module before the card
  {
    const build = read("build/build.js");
    assert.ok(build.includes('share: { files: ["cards/share-card.js"] }'), "the dashboard fetches it on first use (its own chunk, build/lazy.js)");
    const html = read("app/www/index.html");
    assert.ok(html.indexOf("card/share-card.js") > 0 && html.indexOf("card/share-card.js") < html.indexOf("card/animal-room-cards.js"));
    assert.ok(read("app/scripts/copy-card.js").includes('"share-card.js"'));
    assert.ok(read("dist/ha-animal-room-cards.share.js").includes("ARC.shareCard={") && !read("dist/ha-animal-room-cards.js").includes("ARC.shareCard={"), "the share chunk has the engine");
    const java = read("app/android/app/src/main/java/io/github/stephenevans0906/fishroom/SiphonPhotosPlugin.java");
    assert.ok(/@CapacitorPlugin\(name = "SiphonPhotos"\)/.test(java) && /RELATIVE_PATH, Environment\.DIRECTORY_PICTURES \+ "\/Siphon"/.test(java) && /IS_PENDING, 0/.test(java), "Save To Photos plugin: Pictures/Siphon through MediaStore");
    assert.ok(read("app/android/app/src/main/java/io/github/stephenevans0906/fishroom/MainActivity.java").includes("registerPlugin(SiphonPhotosPlugin.class)"));
  }
  console.log("test351 ok");
})().catch((e) => { console.error(e); process.exit(1); });
