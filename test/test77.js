// Speed with a lot of data: the card's model is built once per change of data (not per render or popup),
// and one quick log in the app draws the page at most twice.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const tanks = [], log = [], today = new Date(); const pad = (n) => String(n).padStart(2, "0");
  const dstr = (back) => { const d = new Date(today.getTime() - back * 864e5); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  for (let t = 0; t < 12; t++) {
    tanks.push({ uid: `ut${t}`, summary: `Tank ${t + 1}`, status: "needs_action", description: J({ id: `t${t + 1}`, name: `Tank ${t + 1}`, group: "Fish", wcDays: 7, livestock: [{ name: "Neon", count: 10 }], updated: 1, v: 1 }) });
    for (let i = 0; i < 100; i++) {
      const date = dstr(i * 3 + 1), sk = Date.parse(`${date}T12:00:00Z`) + t;
      log.push({ uid: `ul${t}-${i}`, summary: `wc Tank ${t + 1}`, status: "needs_action", description: J({ id: `l${t}-${i}`, tankId: `t${t + 1}`, type: i % 2 ? "test" : "wc", pct: 25, date, sortKey: sk, ts: sk, ...(i % 2 ? { p_ph: 7 } : {}), updated: 1, v: 1 }) });
    }
  }
  const files = { "fishroom/tanks.json": J(tanks), "fishroom/log.json": J(log), "fishroom/deleted.json": "[]", "fishroom/supplies.json": "[]" };
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.fetch = async () => { throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return {}; }, async deleteFile({ path: p }) { delete files[p]; }, async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { size: files[p].length }; }, async readdir() { return { files: [] }; }, async mkdir() {}, async rename({ from, to }) { files[to] = files[from]; delete files[from]; } }, App: { addListener() {} }, Preferences: { async get() { return { value: null }; }, async set() {} } } };
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  const card = () => w.document.querySelector("fish-room-card");
  for (let i = 0; i < 100 && !(card() && card().shadowRoot && card().shadowRoot.querySelectorAll("[data-open]").length >= 12); i++) await tick(50);
  const c = card(), R = c.shadowRoot;
  assert.strictEqual(R.querySelectorAll("[data-open]").length, 12, "all tanks shown");
  await tick(300);

  // two renders with no data change build the model once (and it is the same object)
  const m0 = c._model(), n0 = c._modelBuilds;
  c._render(); c._render();
  assert.strictEqual(c._modelBuilds, n0, "no model rebuild across renders");
  assert.strictEqual(c._model(), m0, "same model object");
  assert.ok(c.dueSchedule(14) && c._modelBuilds === n0, "dueSchedule uses the cached model");

  // opening and closing a tank and Money builds nothing
  R.querySelector("[data-open]").click(); await tick(10);
  assert.ok(R.querySelector(".modal"), "popup open");
  R.getElementById("close").click(); await tick(10);
  R.getElementById("moneyopen").click(); await tick(10);
  assert.ok(R.querySelector(".modal"), "money open");
  R.getElementById("close").click(); await tick(10);
  assert.strictEqual(c._modelBuilds, n0, "popups don't rebuild the model");

  // a data change rebuilds it, exactly once
  const nBefore = c._items("todo.fish_log").length;
  R.querySelector("[data-open]").click(); await tick(10);
  let renders = 0; const orig = c._render.bind(c); c._render = (...a) => { renders++; if (process.env.STK) console.log(new Error().stack.split("\n").slice(2,6).map(s=>s.replace(/\(.*\//,"(")).join(" | ")); return orig(...a); };
  const toasts = []; w.document.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  const b = R.querySelector('[data-wc="30"]'); assert.ok(b, "quick Water Change button");
  c._lastTap = null; b.click();
  for (let i = 0; i < 100 && !toasts.length; i++) await tick(20);
  await tick(200);
  assert.ok(toasts.some((m) => /Logged/.test(m)), "logged: " + toasts.join(" | "));
  assert.strictEqual(c._items("todo.fish_log").length, nBefore + 1, "one entry added");
  assert.ok(c._modelBuilds > n0, "the model was rebuilt after the log");
  assert.ok(renders <= 2, `one quick log renders the page at most twice (got ${renders})`);
  const nAfter = c._modelBuilds; c._render(); assert.strictEqual(c._modelBuilds, nAfter, "no rebuild once settled");

  // ---- the save journal of a big list holds only what changed, and a cut-off save still loads back as exactly before or exactly after ----
  {
    const FS = require("../app/www/store.js");
    const mkLog = () => Array.from({ length: 1500 }, (_, i) => ({ uid: `l${i}`, summary: `wc ${i}`, status: "needs_action", description: J({ id: `e${i}`, tankId: "t1", type: "wc", date: "2026-01-01", sortKey: i, pad: "x".repeat(150) }) }));
    const mkTanks = () => [{ uid: "t1", summary: "Tank 1", status: "needs_action", description: J({ id: "t1", name: "Tank 1" }) }];
    const ops = (st) => [{ op: "add", list: "log", summary: "new", description: J({ id: "enew", tankId: "t1" }) }, { op: "update", list: "tanks", uid: "t1", description: J({ id: "t1", name: "Tank 1", changed: 1 }) }];
    const snap = (st) => J([st.lists.tanks, st.lists.log]).replace(/local-[a-z0-9-]+/g, "local-X"); // (the new entry's uid is random)
    // a full run: how big is the journal, how many writes
    let before, after, journalMax = 0, nWrites = 0;
    {
      const files = {}; const st0 = await new FS.Store(FS.memoryBackend(files)).load(); st0.lists.log = mkLog(); st0.lists.tanks = mkTanks();
      for (const n of ["log", "tanks"]) await st0.saveList(n);
      const be = FS.memoryBackend(files), ow = be.write; be.write = async (k, t) => { nWrites++; if (k === "journal.json") journalMax = Math.max(journalMax, t.length); return ow(k, t); };
      const st = await new FS.Store(be).load(); before = snap(st);
      await st.applyOps(ops(st)); after = snap(st);
      assert.ok(journalMax > 0 && journalMax < 20000, `journal for a big list stays small (${journalMax} chars)`);
    }
    for (let die = 1; die <= nWrites; die++) for (const torn of [false, true]) {
      const files = {}; const st0 = await new FS.Store(FS.memoryBackend(files)).load(); st0.lists.log = mkLog(); st0.lists.tanks = mkTanks();
      for (const n of ["log", "tanks"]) await st0.saveList(n);
      let k = 0; const be = FS.memoryBackend(files), ow = be.write;
      be.write = async (name, text) => { if (++k === die) { if (torn) files[name] = text.slice(0, Math.floor(text.length / 2)); throw new Error("dead"); } if (k > die) throw new Error("dead"); return ow(name, text); };
      const st = await new FS.Store(be).load(); st.bigList = 1000;
      await st.applyOps(ops(st)).catch(() => {});
      const again = await new FS.Store(FS.memoryBackend(files)).load();
      const got = snap(again);
      assert.ok(got === before || got === after, `cut off at write ${die}${torn ? " (torn)" : ""}: loads back as exactly before or exactly after`);
    }
  }
  console.log("ok test77");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
