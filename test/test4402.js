// Photo sync on the dashboard (test4402; apps/shared/photosync.js PhotoSync.mergedStore, apps/dashboard/applook-fish.js):
// a Fish Room card with layout: "app" (the add-on loaded) shows the photo a phone sent to Home Assistant's media folder
// (onemoretank/siphon/<tank id>__<time>.jpg) on its Tanks card and the tank page's hero, through a signed link
// (auth/sign_path) and never the file's own path; the viewer's Delete asks twice, then removes the file
// (media_source/local_source/remove) and toasts; a photo added on the dashboard is uploaded (POST
// /api/media_source/local_source/upload, multipart: media_content_id + file) under the tank's name and toasts; a refusal
// (not an admin) toasts in words and keeps nothing. A plain card on the same page draws as before (this test browser has
// no IndexedDB, so it shows no photo spots, exactly as without the add-on).
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const { JSDOM } = require("jsdom");
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const NOW = "2026-12-20T10:00:00";

(async () => {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://ha.local/fish-room/0" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  const RD = w.Date, t0 = RD.now(), fixed = new RD(NOW).getTime();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  const ND = global.__realDate || (global.__realDate = global.Date), n0 = ND.now();
  global.Date = class extends ND { constructor(...a) { if (a.length) super(...a); else super(fixed + ND.now() - n0); } static now() { return fixed + ND.now() - n0; } };
  // Home Assistant's ha-card
  w.customElements.define("ha-card", class extends w.HTMLElement { constructor() { super(); this.attachShadow({ mode: "open" }).innerHTML = "<style>:host{display:block}</style><slot></slot>"; } });
  w.eval(read("dist/ha-animal-room-cards.js"));
  assert.ok(w.ARC.chunk && w.ARC.chunk.has("extras"), "the dashboard bundle keeps the app layout's methods in its extras file");
  const list = JSON.parse(read("build/applook-fish.json"));
  assert.ok(Array.isArray(list) && list.length && list.every((f) => fs.existsSync(path.join(ROOT, f))), "build/applook-fish.json: files that exist");
  assert.ok(list.includes("apps/dashboard/applook-fish.js") && list.indexOf("cards/applayout.js") < list.indexOf("apps/dashboard/applook-fish.js"), "applayout.js before applook-fish.js");
  for (const f of list) w.eval(read(f));
  assert.ok(w.ARC.LOOK && w.ARC.LOOK.fish && w.ARC.APP && w.APPKIT, "the look, the app layout and the kit are in");
  // not in yet: an app-look card waits for the extras file (as the browser fetches it: here read in by hand)
  const C = w.customElements.get("fish-room-card");
  const pre = new C(); pre.setConfig({ type: "custom:fish-room-card", layout: "app" });
  assert.strictEqual(pre._app(), false, "no app layout before the extras file is in");
  w.eval(read("dist/ha-animal-room-cards.extras.js"));
  assert.ok(w.ARC.fishExtras, "extras in");
  for (const k of ["calc", "share", "journal"]) w.eval(read(`dist/ha-animal-room-cards.${k}.js`)); // (fetched on first use in a browser)
  assert.strictEqual(pre._app(), true, "then the app layout");

  // the stand-in Home Assistant: four todo lists in memory, every call recorded
  const { Store, memoryBackend } = require(path.join(ROOT, "app/www/store.js"));
  const LocalHass = require(path.join(ROOT, "app/www/localhass.js"));
  const st = await new Store(memoryBackend({})).load();
  const local = LocalHass.createLocalHass(st, w.FishLogic);
  const run = async (service, data) => { const r = await local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true }); assert.ok(r && r.response && r.response.ok !== false, `seed ${service}: ${JSON.stringify(r && r.response)}`); };
  await run("fish_tank_update", { add: true, tank: "Planted Community", changes: { group: "Fish", started: "2025-03-15", size: "40 gal", volume: 40, volumeUnit: "gal", wcDays: 7, feedDays: 1, food: "Micro Pellets", livestock: [{ name: "Ember Tetras", count: 12 }], equipmentList: [{ name: "Canister Filter", kind: "canister", every: 30 }] } });
  await run("fish_tank_update", { add: true, tank: "Shrimp Rack", changes: { group: "Shrimp", size: "10 gal", wcDays: 10, livestock: [] } });
  await run("fish_log", { tank: "Planted Community", type: "wc", pct: 30, date: "2026-12-12" });
  await run("fish_log", { tank: "Shrimp Rack", type: "wc", pct: 20, date: "2026-12-14" });
  await run("fish_log", { tank: "Planted Community", type: "test", date: "2026-12-18", extra: { p_temp: 78, p_no3: 10 } });
  await run("fish_log", { tank: "Planted Community", type: "expense", what: "Plants", price: 24, date: "2026-12-06", extra: { cat: "Plants" } });
  // (Home Assistant answers todo.get_items over its websocket: the card reads the lists fresh before it saves)
  const getItems = (m) => { const eid = m.target && m.target.entity_id, n = LocalHass.ENTITY[eid]; if (!n) return Promise.reject(new Error(`no ${eid}`)); return Promise.resolve({ context: {}, response: { [eid]: { items: st.lists[n].map((x) => ({ ...x })) } } }); };
  assert.ok(w.PhotoSync && typeof w.PhotoSync.mergedStore === "function", "the photo code is in the add-on");
  // Home Assistant's media folder: one photo of Planted Community, sent by the phone
  const tid = (() => { for (const it of st.lists.tanks) { const d = JSON.parse(it.description); if (it.summary === "Planted Community") return d.id; } return null; })();
  assert.ok(tid, "the tank has an id");
  const JPG = "data:image/jpeg;base64," + Buffer.from("not really a jpeg").toString("base64");
  const media = { [w.PhotoSync.nameOf("siphon", { key: `tank:${tid}`, at: Date.parse("2026-12-18T09:00:00") })]: 1 };
  const ws = [];
  let refuse = 0;
  const callWS = async (m) => {
    ws.push(m);
    if (m.type === "media_source/browse_media") {
      assert.strictEqual(m.media_content_id, "media-source://media_source/local/onemoretank/siphon");
      return { children: Object.keys(media).map((t) => ({ title: t, media_class: "image", media_content_id: `${m.media_content_id}/${t}`, can_expand: false })) };
    }
    if (m.type === "auth/sign_path") return { path: `${m.path}?authSig=sig.${Object.keys(media).length}` };
    if (m.type === "media_source/local_source/remove") { const n = m.media_content_id.split("/").pop(); if (!media[n]) throw { code: "not_found", message: "Path does not exist" }; delete media[n]; return null; }
    throw { code: "unknown_command", message: "Unknown command" };
  };
  const posts = [];
  const fetchWithAuth = async (url, init) => {
    posts.push({ url, init });
    if (refuse) return { ok: false, status: refuse };
    const f = init.body.get("file"); media[f.name] = 1; return { ok: true, status: 200, json: async () => ({}) };
  };
  const hass = { ...local.hass, local: false, user: { name: "Test", is_admin: true }, states: {}, callWS, fetchWithAuth,
    callService: (d, s, data) => local.hass.callService(d, s, data),
    connection: { ...local.hass.connection, sendMessagePromise: (m) => (m && m.type === "call_service" && m.domain === "todo" && m.service === "get_items" ? getItems(m) : local.hass.connection.sendMessagePromise(m)) } };
  const toasts = [];
  w.document.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  const mount = (cfg) => { const c = w.document.createElement("fish-room-card"); c.setConfig({ type: "custom:fish-room-card", ...cfg }); w.document.body.appendChild(c); c.hass = hass; return c; };
  const plain = mount({});
  const off = mount({ layout: "app", ha_photos: false });
  const card = mount({ layout: "app" });
  await tick(300); card._render(); await tick(300);
  const R = card.shadowRoot, s = card._state;
  const imgs = (root) => [...root.querySelectorAll("[data-thumb] img")].map((i) => i.getAttribute("src"));

  // ---- the plain card: as before (no photo spots in a browser that can't keep photos) ----
  assert.strictEqual(plain._P(), w.ARC.photos, "a plain card draws from this browser's own photos");
  assert.strictEqual(plain.shadowRoot.querySelectorAll("[data-thumb], .phbtn").length, 0, "no photo spots on the plain card");
  // ---- the app look: Home Assistant's photo on the tank's card ----
  assert.strictEqual(off._P(), w.ARC.photos, "ha_photos: false keeps an app-look card to this browser's own photos");
  assert.notStrictEqual(card._P(), w.ARC.photos, "the app look's card draws from Home Assistant's photos too");
  const want = new RegExp(`^/media/local/onemoretank/siphon/${tid}__${Date.parse("2026-12-18T09:00:00")}\\.jpg\\?authSig=`);
  assert.ok(imgs(R).some((u) => want.test(u)), `the Tanks card shows the phone's photo through a signed link (got ${JSON.stringify(imgs(R))})`);
  assert.ok(ws.some((m) => m.type === "auth/sign_path" && m.path.startsWith("/media/local/onemoretank/siphon/")), "signed with auth/sign_path");
  // the tank page: the hero
  s.open = card._model().tanks.find((t) => t.name === "Planted Community").uid; card._render(); await tick(200);
  const hero = R.querySelector(".phhero");
  assert.ok(hero && !hero.hidden && hero.querySelector("img") && want.test(hero.querySelector("img").getAttribute("src")), "the tank page's hero is the photo");
  // ---- the viewer: Delete asks first, then removes the file in Home Assistant ----
  await card._phOpen(`tank:${tid}`, hero); await tick();
  const pv = card._pvEl; assert.ok(pv && pv.querySelector(".pvimg img"), "the viewer shows it");
  const del = () => pv.querySelector('[data-pv="del"]');
  del().click(); await tick();
  assert.ok(/Tap Again To Delete/.test(del().textContent) && Object.keys(media).length === 1, "the first tap only asks");
  del().click(); await tick(200);
  assert.strictEqual(Object.keys(media).length, 0, "the second tap removes it from Home Assistant's folder");
  assert.ok(ws.some((m) => m.type === "media_source/local_source/remove" && m.media_content_id.startsWith("media-source://media_source/local/onemoretank/siphon/")), "through media_source/local_source/remove");
  assert.strictEqual(toasts.pop(), "✅ Photo Deleted");
  // ---- a photo added on the dashboard goes to Home Assistant ----
  const P = card._P();
  const at = await P.add(`tank:${tid}`, JPG);
  assert.ok(posts.length === 1 && posts[0].url === "/api/media_source/local_source/upload" && posts[0].init.method === "POST", "uploaded with Home Assistant's upload endpoint");
  assert.strictEqual(posts[0].init.body.get("media_content_id"), "media-source://media_source/local/onemoretank/siphon");
  assert.strictEqual(posts[0].init.body.get("file").name, `${tid}__${at}.jpg`, "named by the tank's id and the photo's time");
  assert.ok(media[`${tid}__${at}.jpg`], "it is in the folder");
  assert.strictEqual((await P.list(`tank:${tid}`)).length, 1, "and in the card's list at once");
  // the card's own Add Photo path (resize, then save): its toast says so; a refusal says why
  const file = new w.File([Buffer.from("x")], "x.jpg", { type: "image/jpeg" });
  const r0 = w.ARC.photos.resize; w.ARC.photos.resize = async () => JPG;
  try {
    await card._phSave(`tank:${tid}`, file); await tick(100);
    assert.strictEqual(toasts.pop(), "✅ Photo Saved", "the dashboard's Add Photo toasts");
    refuse = 401; const n = Object.keys(media).length;
    await card._phSave(`tank:${tid}`, file); await tick(100);
    assert.strictEqual(toasts.pop(), "⚠️ Couldn't Save The Photo: Home Assistant Only Takes Photos From An Admin User", "a refusal is said in words");
    assert.strictEqual(Object.keys(media).length, n, "nothing kept");
  } finally { w.ARC.photos.resize = r0; refuse = 0; }
  // the plain card still has no photo spots and never asked Home Assistant for its own
  plain._render(); await tick(100);
  assert.strictEqual(plain.shadowRoot.querySelectorAll("[data-thumb], .phbtn").length, 0, "the plain card is unchanged");
  console.log("test4402 passed: the dashboard's Fish Room app look shows, adds and deletes Home Assistant media photos; a plain card is as before");
})().catch((e) => { console.error(e); process.exit(1); });
