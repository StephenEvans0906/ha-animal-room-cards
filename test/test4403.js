// Photo sync on the dashboard, Leaflitter and Corkbark (test4403; apps/shared/photosync.js, apps/applook/applook-iso.js,
// cards/applook-rep.js): with the add-on loaded and Home Assistant's media folder holding a phone's photos
// (onemoretank/leaflitter/<colony id>__<time>.jpg, onemoretank/corkbark/<animal id>__<time>.jpg), the Isopod Grove card set to
// layout: "app" shows the colony's photo on Colonies through a signed link, and a card without the option draws exactly
// as with the main bundle alone. Corkbark's frame shows Pip's photo on Animals and in the Photos tab (which is back:
// "📷 Photos Are Kept In The Corkbark App" is gone), from this page's own address; adding a photo there uploads it to
// the folder and toasts; deleting one leaves it until Undo has run out, then removes the file; Undo keeps it.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM, VirtualConsole } = require("jsdom");
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const J = JSON.stringify;
const JPG = "data:image/jpeg;base64," + Buffer.from("a phone photo").toString("base64");

// Home Assistant's media folder, as the websocket and the upload endpoint answer for it
function media(app, files) {
  const M = { files: { ...files }, ws: [], posts: [] };
  M.callWS = async (m) => {
    M.ws.push(m);
    if (m.type === "media_source/browse_media") {
      if (m.media_content_id !== `media-source://media_source/local/onemoretank/${app}`) throw { code: "browse_media_failed", message: "Path does not exist." };
      return { children: Object.keys(M.files).map((t) => ({ title: t, media_content_id: `${m.media_content_id}/${t}`, can_expand: false })) };
    }
    if (m.type === "auth/sign_path") return { path: `${m.path}?authSig=signed` };
    if (m.type === "media_source/local_source/remove") { const n = m.media_content_id.split("/").pop(); if (!M.files[n]) throw { code: "not_found", message: "Path does not exist" }; delete M.files[n]; return null; }
    throw { code: "unknown_command", message: "Unknown command" };
  };
  M.fetchWithAuth = async (url, init) => { M.posts.push({ url, id: init.body.get("media_content_id"), name: init.body.get("file").name }); M.files[init.body.get("file").name] = 1; return { ok: true, status: 200 }; };
  return M;
}

(async () => {
  // ---------- Leaflitter's look ----------
  const LIST = JSON.parse(read("build/applook-iso.json"));
  assert.ok(LIST.includes("apps/shared/photosync.js"), "the photo code is in the Isopod part of the add-on");
  const bin = (uid, summary, d) => ({ uid, summary, status: "needs_action", description: J({ id: `ha-${uid}`, care: { looks: "ok" }, added: "2026-10-01", ...d }) });
  const DATA = () => ({ "todo.isopods": [bin("b1", "Dairy Cow", { count: "60", species: "Porcellio laevis" }), bin("b2", "Rubber Ducky", { count: "25" })], "todo.isopod_log": [], "todo.isopod_supplies": [], "todo.isopod_notes": [] });
  const AT = Date.parse("2026-12-06T12:00:00Z");
  const isoWorld = (withLook, config) => {
    const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only", url: "https://ha.local/isopods" });
    const w = dom.window; w.scrollTo = () => {};
    w.eval(read("dist/ha-animal-room-cards.js"));
    if (withLook) for (const f of LIST) w.eval(read(f));
    const data = DATA(), M = media("leaflitter", { [`ha-b1__${AT}.jpg`]: 1 });
    const hass = { states: {}, services: { script: { isopod_log: {}, isopod_add: {} } }, callWS: M.callWS, fetchWithAuth: M.fetchWithAuth,
      connection: { subscribeMessage: (cb, msg) => { setTimeout(() => cb({ items: data[msg.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async (m) => (m.domain === "todo" && m.service === "get_items" ? { response: { [m.target.entity_id]: { items: data[m.target.entity_id] || [] } } } : { response: { ok: true } }) },
      callService: async () => {} };
    const card = w.document.createElement("isopod-room-card"); card.setConfig(config); w.document.body.appendChild(card); card.hass = hass;
    return { w, card, M };
  };
  {
    const a = isoWorld(true, { layout: "app", host: "dashboard" });
    await sleep(200); a.card._render(); await sleep(300);
    const img = a.card.shadowRoot.querySelector('[data-thumb="tank:iso-ha-b1"] img');
    assert.ok(img && img.getAttribute("src") === `/media/local/onemoretank/leaflitter/ha-b1__${AT}.jpg?authSig=signed`, `Colonies shows Dairy Cow's photo from Home Assistant (got ${img && img.getAttribute("src")})`);
    assert.ok(!a.card.shadowRoot.querySelector('[data-thumb="tank:iso-ha-b2"] img'), "Rubber Ducky has none");
    // a photo added here goes to the folder, named by the colony's id
    const at = await a.card._P().add("tank:iso-ha-b2", JPG);
    assert.deepStrictEqual(a.M.posts, [{ url: "/api/media_source/local_source/upload", id: "media-source://media_source/local/onemoretank/leaflitter", name: `ha-b2__${at}.jpg` }]);
    // without layout: "app" (and without the add-on): the same page, no photos from Home Assistant
    const p1 = isoWorld(true, {}), p0 = isoWorld(false, {});
    await sleep(300);
    const clean = (h) => String(h).replace(/\b(data-uid|data-id)="[^"]*"/g, "$1").replace(/\d{13}/g, "T");
    assert.strictEqual(clean(p1.card.shadowRoot.innerHTML), clean(p0.card.shadowRoot.innerHTML), "a plain Isopod Grove card draws exactly as before");
    assert.ok(!p1.M.ws.some((m) => m.type === "media_source/browse_media"), "and never reads the media folder");
  }

  // ---------- Corkbark's frame ----------
  const RR = require("./applook-rep-rig");
  const NOW = Date.parse("2026-12-24T17:00:00Z");
  const data = await RR.fixtures(NOW);
  const errors = [], vc = new VirtualConsole();
  vc.on("jsdomError", (e) => { if (!/Not implemented: window\.scrollTo|Not implemented: HTMLCanvasElement/.test(e.message)) errors.push(e.message); });
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "http://ha.local:8123/lovelace/reptiles", pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window; w.Date.now = () => NOW;
  w.eval(read("dist/ha-animal-room-cards.js")); w.eval(RR.bundle());
  const PIP1 = NOW - 20 * 864e5, PIP2 = NOW - 2 * 864e5;
  const M = media("corkbark", { [`pip__${PIP1}.jpg`]: 1, [`pip__${PIP2}.jpg`]: 1 });
  const H = RR.fakeHass(data); H.hass.callWS = M.callWS; H.hass.fetchWithAuth = M.fetchWithAuth;
  const c = w.document.createElement("reptile-room-card");
  c.setConfig({ type: "custom:reptile-room-card", layout: "app", app_base: "file://" + ROOT + "/apps/reptile/www/" });
  w.document.body.appendChild(c); c.hass = H.hass;
  await sleep(700);
  const f = c.querySelector("iframe[data-corkbark]"), fw = f.contentWindow, d = f.contentDocument;
  const $ = (s) => d.querySelector(s);
  const tap = async (s, ms = 120) => { const el = $(s); assert.ok(el, "no element " + s); el.click(); await sleep(ms); };
  const SIGNED = (at) => `http://ha.local:8123/media/local/onemoretank/corkbark/pip__${at}.jpg?authSig=signed`;
  assert.strictEqual(fw.__reptile.photos.pip, SIGNED(PIP2), "Pip's cover is the newest photo, from this page's own address");
  await tap('[data-act="tab"][data-t="animals"]'); await tap('[data-act="animal"][data-id="pip"]');
  assert.ok($('[data-act="atab"][data-t="photos"]'), "the Photos tab is there");
  assert.ok([...d.querySelectorAll("img")].some((i) => i.getAttribute("src") === SIGNED(PIP2)), "Pip's page shows the photo");
  await tap('[data-act="atab"][data-t="photos"]', 300);
  const cells = d.querySelectorAll('[data-act="phview"][data-id="pip"]');
  assert.strictEqual(cells.length, 2, "both photos in the timeline");
  assert.ok(!/Photos Are Kept In The Corkbark App/.test(d.body.textContent), "no 'kept in the app' notice");
  // add one (as the app's own Add A Photo does once the picture is shrunk)
  assert.ok(await fw.__reptile.addPhotoUrl("pip", JPG), "added");
  await sleep(200);
  assert.strictEqual(M.posts.length, 1); assert.ok(/^pip__\d+\.jpg$/.test(M.posts[0].name) && M.posts[0].id === "media-source://media_source/local/onemoretank/corkbark", "uploaded to the folder: " + M.posts[0].name);
  assert.strictEqual(d.getElementById("toastmsg").textContent, "✅ Photo Added");
  // delete: the file stays while Undo is offered, then goes
  const db = fw.__reptile.db;
  const before = await db.removePhoto("pip", PIP1);
  assert.ok(before && before.length === 3 && M.files[`pip__${PIP1}.jpg`], "removed from the timeline, the file kept for Undo");
  assert.ok(!(await db.photoList("pip")).some((e) => e.at === PIP1), "out of the timeline");
  await db.photoUndo("pip", before);
  assert.ok((await db.photoList("pip")).some((e) => e.at === PIP1), "Undo puts it back");
  await db.removePhoto("pip", PIP1); assert.strictEqual(await db.purgePhoto("pip", PIP1), true);
  assert.ok(!M.files[`pip__${PIP1}.jpg`] && M.ws.some((m) => m.type === "media_source/local_source/remove"), "once Undo ran out the file is removed in Home Assistant");
  assert.deepStrictEqual(errors, [], "no page errors");
  console.log("test4403 passed: Leaflitter's and Corkbark's dashboard looks show the phone's photos from Home Assistant's media folder, add to it and delete from it");
  process.exit(0); // (the app's own timers, Undo's among them, would run on after the test)
})().catch((e) => { console.error(e); process.exit(1); });
