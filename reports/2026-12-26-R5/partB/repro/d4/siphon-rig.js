// Shared rig for the spreadsheet import tests (test180–189): boots the real app (index.html + app.js + importer.js) in jsdom on
// a fake phone file system, and drives Import From Spreadsheet Or App.
const fs = require("fs");
const path = require("path");
const REPO = process.env.REPO || "/root/w/r5wB";
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const J = JSON.stringify, P = JSON.parse;
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const FREE = { number: 5, commit: "abcdef1", date: "2026-12-19", store: "play", proForAll: false };
const PRO = { number: 5, commit: "abcdef1", date: "2026-12-19" }; // a test build: Pro
async function bootApp(files = {}, build = PRO) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.fetch = async (u) => { if (String(u) === "build.json" && build) return { json: async () => build }; throw new Error("x"); };
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder; w.Uint8Array = Uint8Array;
  w.DecompressionStream = DecompressionStream; w.Response = Response; w.Blob = Blob;
  w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; }, async mkdir() {} } } };
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/importer.js", "app/www/app.js"]) w.eval(read(f));
  await tick(250);
  const $ = (id) => w.document.getElementById(id);
  const h = {
    w, files, $,
    tanks: () => P(files["fishroom/tanks.json"]).map((t) => ({ ...P(t.description), _summary: t.summary })),
    log: () => P(files["fishroom/log.json"]).map((t) => ({ ...P(t.description), _summary: t.summary })),
    deleted: () => P(files["fishroom/deleted.json"]).map((t) => P(t.description)),
    // open a file as if chosen (text, or bytes for .xlsx)
    async open(name, content) {
      const bytes = typeof content === "string" ? new TextEncoder().encode(content) : content;
      await w.SiphonSheetImport.open({ name, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
      await tick(20);
    },
    select(id, v) { const el = $(id); if (!el) throw new Error(`no ${id}`); el.value = v; el.dispatchEvent(new w.Event("change", { bubbles: true })); },
    type(id, v) { const el = $(id); el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); },
    async check() { $("si_check").click(); for (let i = 0; i < 400 && !$("si_go") && !$("si_warn"); i++) await tick(25); },
    async go() { $("si_go").click(); for (let i = 0; i < 800 && !$("sheetimp").classList.contains("hidden") && !$("si_warn"); i++) await tick(25); await tick(60); },
    colSel: (heading) => { const lab = [...w.document.querySelectorAll(".sicols label")].find((l) => l.firstChild.textContent === heading); return lab ? $(lab.getAttribute("for")) : null; },
    toast: () => $("toasttext").textContent,
    undo: async () => { $("toastact").click(); await tick(250); },
  };
  return h;
}
const fixture = (n) => fs.readFileSync(path.join(REPO, "test/fixtures/import", n));
module.exports = { bootApp, rec, tick, J, P, FREE, PRO, fixture };
