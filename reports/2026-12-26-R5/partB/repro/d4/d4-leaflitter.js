// D4: Leaflitter's restore of the Buyer Book (buyers.json) and room readings (room.json): a full round trip, then
// hostile backup files (built-in names as buyers, script in names, wrong types, a reading dated in the future, huge
// lists), then a buyer whose name is a built-in JavaScript name typed on the phone (Sale → Buyer Book → Waiting For).
const path = require("path"), fs = require("fs");
const REPO = process.env.REPO || "/root/w/r5wB";
const B = require(path.join(REPO, "test/iso-boot.js"));
const { tick } = B;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const restore = async (h, text) => { const ok = await h.w.IsoApp.restore(text); await tick(50); const go = h.w.document.getElementById("rgo"); if (go) { go.click(); await tick(700); } return { ok, toast: h.toast() }; };
const XSS = `<img src=x onerror="window.__pwned=(window.__pwned||0)+1">`;
const injected = (root) => [...root.querySelectorAll("img[src='x'], [onerror]")].length;
const bin = (name, t) => ({ uid: `u-${name}`, summary: name, status: "completed", description: JSON.stringify({ id: `bin-${name.toLowerCase().replace(/\W+/g, "-")}`, added: "2026-12-01", last_care: "2026-12-23", count: 20, v: 1, tgt: { moist: "medium", t } }) });
const sale = (id, buyer, sp = "Rubber Ducky") => ({ uid: `l-${id}`, summary: `2026-12-20 · ${sp} · Sold`, status: "needs_action", description: JSON.stringify({ id: `app-${id}`, date: "2026-12-20", species: sp, event: "Sold", quantity: 5, price: 30, buyer, v: 1, updated: 1, sortKey: Date.parse("2026-12-20") + id }) });
(async () => {
  // ---- 1. round trip ----
  const at = Date.parse("2026-12-24T09:30:00");
  const h = await B.boot({ files: { "fishroom/tanks.json": JSON.stringify([bin("Rubber Ducky", [68, 78])]), "fishroom/log.json": JSON.stringify([sale(1, "Sam Rivera")]), "fishroom/room.json": JSON.stringify({ v: 1, readings: [{ at: at - 864e5, t: 74, h: 60 }, { at, t: 86, h: 70 }] }), "fishroom/buyers.json": JSON.stringify({ v: 1, b: { "sam rivera": { name: "Sam Rivera", note: "Pays fast", wants: [{ id: "w1", what: "Rubber Ducky", n: 10, at: "2026-12-20" }] } } }) } });
  await tick(200);
  const text = JSON.stringify(await h.w.IsoApp.backupFile());
  const n = await B.boot({}); await tick(200);
  let r = await restore(n, text);
  say(`1. round trip: toast "${r.toast}"; buyers equal: ${JSON.stringify(n.w.IsoApp.buyersLoad()) === JSON.stringify(h.w.IsoApp.buyersLoad())}; room equal: ${JSON.stringify(n.w.IsoApp.roomLoad()) === JSON.stringify(h.w.IsoApp.roomLoad())}`);
  // ---- 2. hostile backup files ----
  const doc = JSON.parse(text);
  const cases = {
    "buyers with built-in names (__proto__, constructor, toString) and script": () => { const d = JSON.parse(text); d.buyers = JSON.parse(`{"v":1,"b":{"__proto__":{"note":"proto note","wants":[{"what":"Rubber Ducky","n":2}]},"constructor":{"note":"ctor note","wants":[{"what":"Rubber Ducky","n":3}]},"tostring":{"name":"toString","note":"ts"},"x":{"name":${JSON.stringify(XSS)},"note":${JSON.stringify(XSS)},"wants":[{"what":${JSON.stringify(XSS)},"n":1}]}}}`); return JSON.stringify(d).replace('"b":{', '"b":{"__proto__":{"note":"proto note","wants":[{"what":"Rubber Ducky","n":2}]},'); },
    "buyers and room of the wrong type": () => { const d = JSON.parse(text); d.buyers = { v: 1, b: [1, 2] }; d.room = { readings: "lots", wb: 5 }; return JSON.stringify(d); },
    "room readings with strings, NaN, Infinity, negative and far-future times": () => { const d = JSON.parse(text); d.room = { v: 1, readings: [{ at: "1798000000000", t: "75" }, { at: 1e400, t: 70 }, { at: -5, t: 70 }, { at: Date.parse("2099-01-01"), t: 99 }, { at, t: 80, h: "55" }] }; return JSON.stringify(d).replace("1e+400", "1e400"); },
    "100,000 room readings and 50,000 buyers": () => { const d = JSON.parse(text); d.room = { v: 1, readings: Array.from({ length: 100000 }, (_, i) => ({ at: at - i * 60000, t: 70 + (i % 10) })) }; d.buyers = { v: 1, b: Object.fromEntries(Array.from({ length: 50000 }, (_, i) => [`b${i}`, { name: `Buyer ${i}`, note: "n", wants: Array.from({ length: 40 }, (_, j) => ({ what: `Line ${j}`, n: 1 })) }])) }; return JSON.stringify(d); },
    "deeply nested buyer note (100,000 levels)": () => JSON.stringify(doc).replace('"note":"Pays fast"', `"note":${"[".repeat(100000)}${"]".repeat(100000)}`),
  };
  for (const [label, make] of Object.entries(cases)) {
    const a = await B.boot({}); await tick(150);
    const errs = []; a.w.addEventListener("error", (e) => errs.push(String(e.message)));
    const body = make();
    const t0 = Date.now();
    let res;
    try { r = await restore(a, body); res = `toast "${r.toast}"`; } catch (e) { res = `THREW ${e.message}`; }
    const ms = Date.now() - t0;
    const bk = a.w.IsoApp.buyersLoad(), room = a.w.IsoApp.roomLoad();
    await a.tab("today"); await tick(60);
    const roomLine = a.$(".iso-room") ? a.$(".iso-room").textContent.replace(/\s+/g, " ").slice(0, 120) : "(no room line)";
    say(`2. ${label} (${(body.length / 1048576).toFixed(1)} MB): ${ms} ms; ${res}; buyers kept ${JSON.stringify(Object.keys(bk.b).slice(0, 6))}${Object.keys(bk.b).length > 6 ? ` +${Object.keys(bk.b).length - 6}` : ""}; readings kept ${room.readings.length}${room.readings.length < 8 ? ` ${JSON.stringify(room.readings)}` : ""}; Today: "${roomLine}"; injected ${injected(a.w.document) + injected(a.card.shadowRoot)}; errors ${JSON.stringify(errs.slice(0, 2))}; Object.prototype keys ${JSON.stringify(Object.keys(a.w.Object.prototype))}`);
    if (/far-future/.test(label)) {
      // a reading typed now, after the restore: does Today show it?
      await a.w.IsoApp.roomSave({ ...room, readings: room.readings.concat([{ at: Date.parse("2026-12-24T10:00:00"), t: 72 }]) }); await tick(50);
      a.card._render && a.card._render(); await a.tab("colonies"); await a.tab("today"); await tick(60);
      say(`   then a reading of 72°F typed now: latest = ${JSON.stringify(a.w.IsoRoom.latest())}; Today: "${a.$(".iso-room") ? a.$(".iso-room").textContent.replace(/\s+/g, " ").slice(0, 140) : "(no room line)"}"`);
    }
  }
  // ---- 3. a buyer called "Constructor" typed on the phone ----
  for (const nm of ["Constructor", "toString", "__proto__"]) {
    const a = await B.boot(); await tick(150);
    const C = a.card, s = C._state;
    await C._script("isopod_add", { species: "Rubber Ducky", count: "60" });
    await C._script("isopod_log", { species: "Rubber Ducky", event: "Sold", quantity: "5", price: "30", buyer: nm });
    await C._script("isopod_log", { species: "Rubber Ducky", event: "Sold", quantity: "5", price: "30", buyer: "Sam Rivera" });
    await a.click('[data-isotool="tools"]'); await a.click('#isotoolov [data-isotool="sales"]');
    const top = a.$$("#isotoolov [data-isobuyer]").filter((b) => b.dataset.isobuyer !== "sam rivera");
    if (!top.length) { say(`3. buyer "${nm}": no Top Buyer row`); continue; }
    const errs3 = []; a.w.addEventListener("error", (e) => errs3.push(String(e.message))); a.w.addEventListener("unhandledrejection", (e) => errs3.push(String(e.reason)));
    say(`3. buyer "${nm}": Top Buyers row "${top[0].textContent.replace(/\s+/g, " ").slice(0, 80)}" (key ${top[0].dataset.isobuyer})`);
    try { await a.click(top[0]); } catch (e) { say(`   tap THREW ${e.message}`); }
    if (!a.$("#bb_what")) { say(`   the buyer page didn't open: state isoTool=${s.isoTool}; sheet "${a.$("#isotoolov") ? a.$("#isotoolov").textContent.replace(/\s+/g, " ").slice(0, 160) : "(none)"}"; errors ${JSON.stringify(errs3)}`); continue; }
    a.type("#bb_what", "rubber ducky"); a.type("#bb_n", "4"); await a.click("#bb_want", 200);
    a.type("#bb_note", "Pays fast"); await a.click("#bb_notesave", 200);
    say(`3. buyer "${nm}": toast "${a.toast()}"; buyers.json ${a.files["fishroom/buyers.json"] || "(none)"}; page "${a.$("#isotoolov") ? a.$("#isotoolov").textContent.replace(/\s+/g, " ").slice(0, 120) : ""}"; Object.prototype keys ${JSON.stringify(Object.keys(a.w.Object.prototype))}; Object.wants ${JSON.stringify(a.w.Object.wants)}`);
  }
  fs.writeFileSync(path.join(__dirname, "../../out/d4/d4-leaflitter.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
