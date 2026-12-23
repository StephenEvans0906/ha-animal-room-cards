// Wording Sweep (test505): no full sentence on the main screens is written in Title Case. It renders the main page, a
// tank popup (every Log Something kind), Edit Tank, Money (tabs, Transactions), Purchase, Sale, Supplies, Calculators,
// Export, the guided welcome and the app's own page (index.html, Phone Data and its sheets), and reads every piece of
// text outside labels (buttons, headings, labels, options, chips, badges, statuses). A sentence (4+ words) with 2 or
// more capitalized small words after its first ("The", "To", "Your", "Is"…) fails, unless they belong to a name in
// the app (Siphon Pro, Home Assistant, Cloud Backup, Phone Data…) or the test's own data. AGENTS.md rule 4.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const { Store, memoryBackend } = require("../app/www/store.js");
const LocalHass = require("../app/www/localhass.js");
const FishLogic = require("../app/www/fishlogic.js");
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();

async function bootApp(files, build) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.fetch = async (u) => { if (String(u) === "build.json" && build !== undefined) return { json: async () => build }; throw new Error("x"); };
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; }, async mkdir() {} } } };
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(250);
  return { w, files, $: (id) => w.document.getElementById(id) };
}

async function boot(lists, { now = "2026-12-21T12:00:00", pro = null, gate = false } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  const RD = w.Date, t0 = RD.now(), fixed = new RD(now).getTime();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  // the same clock in Node too: the log rules (LocalHass + FishLogic) run here and date new entries by it
  const ND = global.__realDate || (global.__realDate = global.Date), n0 = ND.now();
  global.Date = class extends ND { constructor(...a) { if (a.length) super(...a); else super(fixed + ND.now() - n0); } static now() { return fixed + ND.now() - n0; } };
  if (pro !== null) w.SiphonPro = { active: pro };
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const local = LocalHass.createLocalHass(st, FishLogic);
  const h = { w, st, toasts: [], pro: [] };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  w.document.addEventListener("siphon-pro", (e) => h.pro.push(e.detail.why));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false, ...(gate ? { pro_gate: true } : {}) });
  w.document.body.appendChild(card); card.hass = local.hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R, $: (id) => R.getElementById(id), M: w.ARC.MONEY,
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    set: (id, v, ev = "change") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    tap: async (sel) => { const el = R.querySelector(sel); assert.ok(el, `${sel} is there`); el.click(); await tick(); },
    label: () => sq(R.querySelector(".mlabel").textContent),
    sum: () => (R.querySelector(".msum") ? R.querySelector(".msum").textContent.replace(/\s+/g, "") : null),
    count: () => sq(R.querySelector(".mcount") && R.querySelector(".mcount").textContent),
    rows: () => [...R.querySelectorAll(".mbody .mtable .mrow:not(.mthead)")].map((r) => [...r.children].map((c) => sq((c.querySelector(".ma-x") || c).textContent))),
    lines: () => [...R.querySelectorAll("#ov .logline")].map((l) => sq(l.textContent)),
  });
  return h;
}

// capitalized small words that give a Title Case sentence away
const SMALL = new Set("The A An To Of And Or In On For With Your It Its It's Is Are Was Were This That These Those From At By As Be Can Can't Will Won't Isn't Doesn't Don't Has Have Not No Then If When So But Into They You You're We Our Their Them Any Each Than Too Also Been Do Does Did Up Out Over After Before Until While Which What Who How Why Where Here There Some More Less Only Still Yet Now Just Again Back Away Already Ever Never Every".split(" "));
// names in the app (and proper nouns) whose words may be capitalized inside a sentence
const NAMES = ["Siphon Pro", "Siphon Free", "Home Assistant", "Google Play", "Google Drive", "Play Store", "Cloud Backup", "Tank Journal", "Share Tank", "Backup & Phone Data", "Phone Data", "Quick Tips", "Edit Tank", "Edit Entry", "Log Something", "Replace Everything", "Phone Reminders", "Back Up Now", "Report A Problem", "Send Feedback", "Try Sample Tanks", "Not Recorded", "Use The Full Tank Form", "Out Of Range", "Rate Siphon On Google Play", "Restore From A File", "Undo Last Import", "Show Quick Tips", "Log It And Snooze", "In 2 Hours", "Allow Notifications", "Send A Test Reminder", "Made With Siphon"];
const LABEL_SEL = "button, label, b, strong, option, select, h1, h2, h3, h4, summary, th, .sect, .sect2, .elabel, .mtitle, .badge, .rfl, .tstat, .tname, .chip, .mchip, .qb, .lsgone, .mthead, .kv > span:first-child, .tsub, .mlabel, .onbq, [role=heading], [role=tab], title, style, script";
function sentenceScan(root, user) {
  const bad = [];
  const tw = root.ownerDocument ? root.ownerDocument.createTreeWalker(root, 4) : root.createTreeWalker(root, 4);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const el = n.parentElement; if (!el || el.closest(LABEL_SEL)) continue;
    let t = sq(n.nodeValue); if (!t) continue;
    for (const nm of NAMES) t = t.split(nm).join("Name");
    for (const s of t.split(/(?<=[.?!])\s+|\s·\s|\s—\s|:\s/)) {
      const w = s.split(/\s+/).map((x) => x.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, "")).filter((x) => /[A-Za-z]/.test(x));
      if (w.length < 4) continue;
      const caps = w.slice(1).filter((x) => SMALL.has(x) && !user.has(x));
      if (caps.length >= 2) bad.push(`${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}.${String(el.className).split(" ")[0]}: "${s.slice(0, 90)}" (${caps.join(", ")})`);
    }
  }
  return bad;
}

(async () => {
  const T = rec("Big", { id: "big", name: "Big", group: "Fish", wcDays: 7, livestock: [{ name: "Neon Tetra", count: 3 }, { name: "Old", count: 0 }], equipmentList: [{ name: "FX4", kind: "canister", every: 60, last: "2026-11-01" }], doses: [{ what: "Easy Green", amount: 2, unit: "mL", every: 7 }], waterParams: [{ k: "no3", lo: 0, hi: 20 }] });
  const Sh = rec("Rack", { id: "rk", name: "Rack", group: "Shrimp", wcDays: 7, livestock: [{ name: "Fire Red", count: 30 }] });
  const L = (d, k) => rec(`e${k}`, { id: `x${k}`, sortKey: Date.parse(d.date) + k, ...d });
  const log = [L({ type: "sale", date: "2026-12-10", tankId: "rk", what: "Fire Red", count: 5, price: 20, cat: "Shrimp", buyer: "Sam" }, 1), L({ type: "wc", date: "2026-12-12", tankId: "big", pct: 20 }, 2),
    // nitrate climbing since the water change: the 💡 insight sentence
    L({ type: "test", date: "2026-12-12", tankId: "big", p_no3: 10 }, 3), L({ type: "test", date: "2026-12-20", tankId: "big", p_no3: 26 }, 4)];
  const h = await boot({ tanks: [T, Sh], log, supplies: [rec("Flakes", { id: "s1", qty: 1, unit: "jar", low: 2 })] });
  const user = new Set(["Neon", "Tetra", "Old", "Fire", "Red", "Big", "Rack", "Sam", "Easy", "Green", "Flakes"]);
  const all = [];
  const look = (tag) => { for (const b of sentenceScan(h.R, user)) all.push(`${tag}: ${b}`); };
  look("main page");
  [...h.R.querySelectorAll("[data-open]")][0].click(); await tick(); look("tank popup");
  for (const ev of ["wc", "test", "loss", "sale", "count", "added", "filter", "dose", "treat", "expense", "trim", "feed", "note"]) { try { h.set("ev", ev); await tick(); look(`log ${ev}`); } catch (e) { /* not a kind here */ } }
  h.$("editbtn").click(); await tick(); look("edit tank");
  h.$("close").click(); await tick();
  for (const [sel, tag] of [["#moneyopen", "money"], ["#buyopen", "purchase"], ["#saleopen", "sale"]]) { if (!h.R.querySelector(sel)) continue; await h.tap(sel); look(tag); if (tag === "money") for (const t of ["item", "buyer", "cat"]) { const b = h.R.querySelector(`[data-mtab="${t}"]`); if (b) { b.click(); await tick(); look(`money ${t}`); } } if (h.$("close")) { h.$("close").click(); await tick(); } }
  for (const id of ["calcopen", "exportbtn", "supadd"]) { const b = h.$(id); if (b) { b.click(); await tick(); look(id); if (h.$("close")) { h.$("close").click(); await tick(); } } }
  // an empty card: the welcome
  const e = await boot({}); for (const b of sentenceScan(e.R, new Set())) all.push(`welcome: ${b}`);
  // the app's own page, with Phone Data open
  const app = await bootApp({ "fishroom/tanks.json": J([T]) }); await tick(300);
  const d = app.$("dataopen"); if (d) { d.click(); await tick(); }
  for (const b of sentenceScan(app.w.document.body, user)) all.push(`app: ${b}`);
  // and in the source: a string that is a sentence (it ends a sentence with . ? or !) in Title Case
  const fs2 = require("fs"), path2 = require("path");
  const files = ["cards/animal-room-cards.js", "cards/shared.js", "cards/journal.js", "cards/calculators.js", "cards/share-card.js", "cards/applayout.js", ...fs2.readdirSync(path2.join(__dirname, "../app/www")).filter((f) => /\.js$/.test(f)).map((f) => "app/www/" + f)];
  for (const f of files) {
    read(f).split("\n").forEach((line, i) => {
      if (/^\s*(\/\/|\*)/.test(line)) return;
      for (const m of line.matchAll(/"((?:[^"\\]|\\.)*)"|`((?:[^`\\$]|\\.|\$(?!\{))*)(?=`|\$\{)/g)) {
        let t = (m[1] != null ? m[1] : m[2] || "").replace(/<[^>]*>/g, " ");
        for (const nm of NAMES) t = t.split(nm).join("Name");
        for (const s0 of t.split(/(?<=[.?!])\s+/)) {
          if (!/[.?!]["”)]?$/.test(s0.trim())) continue;
          const s = s0.replace(/^.*?:\s/, "");
          const w = s.split(/\s+/).map((x) => x.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, "")).filter((x) => /[A-Za-z]/.test(x));
          if (w.length < 4) continue;
          const caps = w.slice(1).filter((x) => SMALL.has(x));
          if (caps.length >= 2) all.push(`${f}:${i + 1}: "${s.trim().slice(0, 90)}" (${caps.join(", ")})`);
        }
      }
    });
  }
  assert.deepStrictEqual(all, [], "Title Case sentences (sentence case, AGENTS.md rule 4):\n" + all.join("\n"));
  console.log("test505 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
