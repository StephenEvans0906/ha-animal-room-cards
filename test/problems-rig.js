// Shared boot for the problem-report tests (test400-409): the app (app/www/index.html + its scripts, problems.js
// included) in jsdom with the phone's files in memory and every plugin call recorded. Not a test itself.
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const J = JSON.stringify;
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

// made-up data full of words that must never leave the phone
const SECRET = {
  tanks: ["Grandma Rose's Reef", "Zebra Den 40", "Kitchen Nano"],
  livestock: ["Mystery Snail Gertrude", "Ember Tetra Squad"],
  notes: ["Gerald the pleco looked pale after the trip to Ohio", "Bought at PetBarn on Elm Street"],
  supply: "Seachem Prime Big Bottle",
};
function sampleLists() {
  const tanks = [
    rec(SECRET.tanks[0], { id: "t1", name: SECRET.tanks[0], gallons: 75, notes: SECRET.notes[0], livestock: [{ name: SECRET.livestock[0], count: 3 }], type: "salt" }),
    rec(SECRET.tanks[1], { id: "t2", name: SECRET.tanks[1], gallons: 40, livestock: [{ name: SECRET.livestock[1], count: 14 }] }),
    rec(SECRET.tanks[2], { id: "t3", name: SECRET.tanks[2], gallons: 5 }),
  ];
  const log = [rec(`Test ${SECRET.tanks[0]}`, { id: "l1", type: "test", tank: SECRET.tanks[0], date: "2026-12-20", values: { ph: 8.2, no3: 15 }, note: SECRET.notes[1] })];
  const supplies = [rec(SECRET.supply, { id: "s1", name: SECRET.supply, qty: 2 })];
  return { tanks, log, supplies };
}

async function boot({ files = {}, data = true, build = { number: 412, commit: "abc1234def", date: "2026-12-23" }, plugin = true, alive = false, ls = {}, crash = null, tipsSeen = true, extra = {}, email, noProblems = false } = {}) {
  const calls = [];
  if (data) { const l = sampleLists(); for (const k of Object.keys(l)) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = J(l[k]); }
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  if (crash) files["problems/crash.json"] = J(crash);
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  const net = [];
  w.fetch = async (u) => { net.push(["fetch", String(u)]); if (String(u) === "build.json" && build) return { json: async () => build }; throw new Error("x"); };
  const XHR = w.XMLHttpRequest; w.XMLHttpRequest = function () { net.push(["xhr"]); return new XHR(); };
  w.navigator.sendBeacon = () => { net.push(["beacon"]); return true; };
  w.WebSocket = function () { net.push(["ws"]); throw new Error("no"); };
  if (tipsSeen) w.localStorage.setItem("fishroom/pref.tipsSeen", "1");
  if (alive) w.localStorage.setItem("siphon/problems.alive", "1");
  for (const [k, v] of Object.entries(ls)) w.localStorage.setItem(k, v);
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const P = {
    Filesystem: {
      async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; },
      async writeFile({ path: p, data, directory }) { calls.push(["writeFile", p, directory]); files[p] = data; return { uri: `file:///data/user/0/app.siphon.tanks/${directory === "CACHE" ? "cache" : "files"}/${p}` }; },
      async deleteFile({ path: p }) { calls.push(["deleteFile", p]); delete files[p]; },
      async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return {}; },
    },
    Share: { async share(o) { calls.push(["share", o]); if (w.__shareCancel) throw new Error("Share canceled"); return {}; } },
    Clipboard: { async write(o) { calls.push(["clip", o.string]); } },
    Browser: {},
    SiphonWidget: { async refresh() { if (w.__widgetFail) throw new Error(`Widget broke on ${SECRET.tanks[1]}`); return { ok: true }; }, async takeQueue() { return { queue: "[]", open: "" }; }, async putBack() { return { ok: true }; } },
    App: { addListener(ev, fn) { (w.__app = w.__app || {})[ev] = fn; }, async getLaunchUrl() { return null; } },
    CapacitorHttp: { async request(o) { net.push(["http", o.url]); throw new Error("offline"); } },
    ...extra,
  };
  if (plugin) {
    P.SiphonProblems = {
      async info() { calls.push(["info"]); return { android: "15", sdk: 35, model: "Google Pixel 8" }; },
      async takeCrash() { calls.push(["takeCrash"]); const t = files["problems/crash.json"]; delete files["problems/crash.json"]; return t ? { crash: t } : {}; },
      async email(o) { calls.push(["email", o]); if (w.__emailFail) throw new Error("No Email App On This Phone"); },
    };
  }
  w.Capacitor = { isNativePlatform: () => true, Plugins: P };
  w.ARC_DEVICE_DATES = true;
  // the inline script's support address (outside-only jsdom doesn't run inline scripts)
  w.SIPHON_FEEDBACK_EMAIL = email !== undefined ? email : (/SIPHON_FEEDBACK_EMAIL = "([^"]*)"/.exec(read("app/www/index.html")) || [])[1];
  const errors = [];
  w.addEventListener("error", (e) => errors.push(e.message));
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/species-data.js", "app/www/species.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", ...(noProblems ? [] : ["app/www/problems.js"]), "app/www/app.js"]) w.eval(read(f));
  await tick(300);
  const $ = (id) => w.document.getElementById(id);
  const log = () => { const t = files["problems/log.json"]; return t ? JSON.parse(t).entries : []; };
  return { w, files, calls, net, errors, $, log, toast: () => $("toasttext").textContent, toastShown: () => !$("toast").classList.contains("hidden"), P: w.Capacitor.Plugins };
}
// every string of SECRET that appears in text (should be none)
function leaks(text) {
  const all = [...SECRET.tanks, ...SECRET.livestock, ...SECRET.notes, SECRET.supply];
  const out = [];
  const low = String(text).toLowerCase();
  for (const s of all) if (low.includes(s.toLowerCase())) out.push(s);
  for (const word of ["Gertrude", "Gerald", "Ohio", "PetBarn", "Elm Street", "Grandma"]) if (low.includes(word.toLowerCase())) out.push(word);
  return out;
}
module.exports = { boot, tick, read, leaks, SECRET, sampleLists, rec, J };
