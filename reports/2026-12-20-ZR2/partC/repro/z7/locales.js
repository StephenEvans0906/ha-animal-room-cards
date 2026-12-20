// Z7 locales and names, in the real app shell: comma decimals, °C, litres and cm, non-Latin and RTL names, emoji,
// 200-character names, composed vs decomposed accents. Everything goes through the forms a person uses.
// Run: REPO=<checkout> node locales.js
const L = require("./lib.js");
const { tick, J, P } = L;
const out = []; let fails = 0;
const ok = (name, cond, detail = "") => { out.push(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : `  -> ${detail}`}`); if (!cond) fails++; };
const info = (s) => out.push(`INFO  ${s}`);
const LONG = ("Very Long Planted Community Tank Name With Many Words " + "x".repeat(200)).slice(0, 200);
const LONGROW = ("Extremely Long Livestock Name Caridina Cantonensis Crystal Red Grade SSS " + "y".repeat(200)).slice(0, 200);
const NAMES = { cjk: "水草缸 60cm", rtl: "אקווריום הסלון", emoji: "🐟🦐 Shrimp Rack", long: LONG };
const ROWS = { cjk: ["ネオンテトラ", 20], rtl: ["דג זהב", 4], ar: ["سمك الزينة", 6], ru: ["Неоновая тетра", 12], th: ["ปลานีออน", 7], emo: ["🦐🦐", 30], long: [LONGROW, 9], nfc: ["Caf\u00e9 Pleco", 3] };
(async () => {
  const at = L.AT;
  const h = await L.bootApp({ tanks: [], log: [] }, { waitTanks: 0, tempUnit: "C" });
  await tick(300);
  const R = h.R, $ = h.$;
  const addTank = async (name, rows, vol = "75,5", unit = "L") => {
    R().getElementById("addtankbtn") ? R().getElementById("addtankbtn").click() : R().getElementById("firsttank").click(); await tick(20);
    h.set("ed_name", name); h.set("ed_volume", vol); if ($("ed_volumeUnit")) h.set("ed_volumeUnit", unit, "change");
    for (const [n, c] of rows) { R().querySelector('[data-addrow="ls"]').click(); const row = [...R().querySelectorAll('.erow[data-row="ls"]')].pop(); row.querySelector(".r-name").value = n; row.querySelector(".r-count").value = String(c); }
    const n0 = h.toasts.length; $("edsave").click(); const said = await h.waitToast(n0, 5000); await tick(150); return said;
  };
  // 1. tanks with these names, litres, comma decimals
  info(`°C on (localStorage fishroom/pref.tempUnit = C), US English otherwise (jsdom navigator.language ${h.w.navigator.language})`);
  let said = await addTank(NAMES.cjk, [ROWS.cjk, ROWS.ru, ROWS.th]); info(`add ${NAMES.cjk}: ${said}`);
  said = await addTank(NAMES.rtl, [ROWS.rtl, ROWS.ar]); info(`add ${NAMES.rtl}: ${said}`);
  said = await addTank(NAMES.emoji, [ROWS.emo, ROWS.nfc], "12", "gal"); info(`add ${NAMES.emoji}: ${said}`);
  said = await addTank(NAMES.long, [ROWS.long], "200", "L"); info(`add 200-char name: ${said}`);
  const tanks = h.tanks();
  ok("4 tanks saved with their names exactly", J(tanks.map((t) => t.name).sort()) === J(Object.values(NAMES).sort()), J(tanks.map((t) => t.name)));
  const cjk = tanks.find((t) => t.name === NAMES.cjk);
  ok('volume typed "75,5" L is kept as 75.5 L', cjk && cjk.volume === 75.5 && cjk.volumeUnit === "L", J(cjk && { volume: cjk.volume, unit: cjk.volumeUnit, size: cjk.size }));
  ok("livestock names kept exactly (CJK, Cyrillic, Thai combining marks)", cjk && J(cjk.livestock.map((x) => [x.name, x.count])) === J([ROWS.cjk, ROWS.ru, ROWS.th]), J(cjk && cjk.livestock.map((x) => [x.name, x.count])));
  const emo = tanks.find((t) => t.name === NAMES.emoji);
  info(`row ids: ${tanks.flatMap((t) => t.livestock.map((x) => `${x.name.slice(0, 20)} → ${x.base && x.base.rid}`)).join(" | ")}`);
  ok("every row has its own row id", new Set(tanks.flatMap((t) => t.livestock.map((x) => x.base && x.base.rid))).size === tanks.reduce((n, t) => n + t.livestock.length, 0));
  ok("Added entries logged for every row (so Money and the recount see them)", h.logs().filter((l) => l.type === "added").length === 8, J(h.logs().map((l) => [l.type, l.what, l.count])));
  info(`tile texts: ${[...R().querySelectorAll("[data-open]")].map((b) => b.textContent.replace(/\s+/g, " ").trim().slice(0, 60)).join(" | ")}`);

  // 2. the Log form with these names and comma decimals
  const logIn = async (tank, ev, fields) => {
    h.openTank(tank.slice(0, 12)); await tick(20); h.set("ev", ev, "change"); await tick(10);
    if (fields.f_what != null && $("f_what_sel")) { const sel = $("f_what_sel"); const opt = [...sel.options].find((o) => o.value === fields.f_what); sel.value = opt ? opt.value : "__other__"; sel.dispatchEvent(new h.w.Event("change", { bubbles: true })); await tick(10); if (opt) { fields = { ...fields }; delete fields.f_what; } }
    for (const [id, v] of Object.entries(fields)) { const el = $(id); if (!el) { info(`(no #${id} on the ${ev} form: ${[...R().querySelectorAll(".modal input, .modal select")].map((x) => x.id).filter(Boolean).join(",")})`); continue; } el.value = v; el.dispatchEvent(new h.w.Event("input", { bubbles: true })); el.dispatchEvent(new h.w.Event("change", { bubbles: true })); }
    const n0 = h.toasts.length; $("logbtn").click(); let s = await h.waitToast(n0, 1500); await tick(150);
    const dym = R().querySelector(".dym"); if (dym) { s = `${s || ""} [Did You Mean box: ${dym.textContent.replace(/\s+/g, " ").trim().slice(0, 160)}]`; const yes = dym.querySelector("button"); if (yes) { const n1 = h.toasts.length; yes.click(); s += ` → tapped "${yes.textContent.trim().slice(0, 40)}": ${await h.waitToast(n1, 3000)}`; await tick(150); } }
    h.close(); await tick(20); return s;
  };
  said = await logIn(NAMES.rtl, "sale", { f_what: ROWS.rtl[0], f_count: "2", f_price: "12,50", f_buyer: "חנות" }); info(`RTL sale: ${said}`);
  said = await logIn(NAMES.cjk, "loss", { f_what: "неоновая ТЕТРА", f_count: "1" }); info(`Cyrillic loss typed in other case: ${said}`);
  said = await logIn(NAMES.emoji, "added", { f_what: "🦐🦐", f_count: "5", f_price: "7,5" }); info(`emoji added: ${said}`);
  said = await logIn(NAMES.emoji, "sale", { f_what: "Cafe\u0301 Pleco", f_count: "1", f_price: "3" }); info(`NFD "Café" sale (decomposed é, as some keyboards type it): ${said}`);
  said = await logIn(NAMES.long, "loss", { f_what: LONGROW, f_count: "1" }); info(`200-char row loss: ${said}`);
  said = await logIn(NAMES.cjk, "test", { f_p_temp: "26,7", f_p_ph: "7,2", f_p_nh3: "0,25", f_p_no3: "12,5" }); info(`°C test with commas: ${said}`);
  said = await logIn(NAMES.cjk, "test", { f_p_nh3: "0,250" }); info(`ammonia "0,250": ${said}`);
  said = await logIn(NAMES.cjk, "dose", { f_what: "Ferts", f_amount: "0,250", f_unit: "mL" }); info(`dose "0,250" mL: ${said}`);
  said = await logIn(NAMES.cjk, "added", { f_what: ROWS.cjk[0], f_count: "1.000" }); info(`added "1.000" (German for one thousand): ${said}`);
  const logs = h.logs();
  const sale = logs.find((l) => l.type === "sale" && l.what === ROWS.rtl[0]);
  ok('sale price "12,50" saved as 12.5', sale && sale.price === 12.5, J(sale));
  const tst = logs.find((l) => l.type === "test" && l.p_ph != null);
  info(`°C test stored: ${J(tst && { p_temp: tst.p_temp, p_ph: tst.p_ph, p_nh3: tst.p_nh3, p_no3: tst.p_no3 })}`);
  ok('temperature "26,7" °C stored as °F (80.1) and pH "7,2" as 7.2', tst && Math.abs(tst.p_temp - 80.06) < 0.1 && tst.p_ph === 7.2, J(tst));
  const nh3 = logs.filter((l) => l.type === "test" && l.p_nh3 != null).pop();
  ok('ammonia typed "0,250" (comma decimal, 0.25 ppm) is not saved as 250', !(nh3 && nh3.p_nh3 === 250), J(nh3 && { p_nh3: nh3.p_nh3, summary: nh3.summary }));
  const dose = logs.find((l) => l.type === "dose");
  ok('dose "0,250" mL is not saved as 250 mL', !(dose && dose.amount === 250), J(dose && { amount: dose.amount, unit: dose.unit, summary: dose.summary }));
  const big = logs.filter((l) => l.type === "added" && l.what === ROWS.cjk[0]).pop();
  ok('a count typed "1.000" is not silently saved as 1', !(big && big.count === 1), J(big && { count: big.count, summary: big.summary }));
  const m = h.card()._model(), byT = Object.fromEntries(m.tanks.map((t) => [t.name, t]));
  const cnt = (tn, rn) => { const t = byT[tn]; const r = t && t.livestock.find((x) => x.name === rn); return r ? r.count : undefined; };
  ok("RTL row: 4 − 2 sold = 2", cnt(NAMES.rtl, ROWS.rtl[0]) === 2, cnt(NAMES.rtl, ROWS.rtl[0]));
  ok("Cyrillic row: a loss typed in other letter case counts on it (12 → 11)", cnt(NAMES.cjk, ROWS.ru[0]) === 11, J(byT[NAMES.cjk].livestock.map((x) => [x.name, x.count])));
  ok("emoji-only row: 30 + 5 = 35", cnt(NAMES.emoji, "🦐🦐") === 35, J(byT[NAMES.emoji].livestock.map((x) => [x.name, x.count])));
  const cafe = byT[NAMES.emoji].livestock.filter((x) => x.name.normalize("NFC") === "Caf\u00e9 Pleco");
  ok("decomposed \"Café\" sale counts on the composed \"Café Pleco\" row (no second row, 3 − 1 = 2)", cafe.length === 1 && cafe[0].count === 2, J(byT[NAMES.emoji].livestock.map((x) => [x.name, x.name.length, x.count])));
  ok("200-character row: 9 − 1 = 8", cnt(NAMES.long, LONGROW) === 8, J(byT[NAMES.long].livestock.map((x) => [x.name.length, x.count])));
  // 3. the screen shows °C, the names, the comma value
  h.openTank(NAMES.cjk.slice(0, 5)); await tick(30);
  const pop = R().querySelector(".modal").textContent.replace(/\s+/g, " ");
  ok("tank popup shows the test in °C (26.7°C)", /26\.7\s*°C/.test(pop), (pop.match(/Temp[^·]{0,40}/) || [""])[0]);
  info(`popup head: ${pop.slice(0, 260)}`);
  h.close();
  // 4. search
  R().getElementById("searchbtn").click(); await tick(10);
  const search = (q) => { const el = $("sq"); el.value = q; el.dispatchEvent(new h.w.Event("input", { bubbles: true })); return $("sres").textContent.replace(/\s+/g, " "); };
  for (const [q, want] of [["水草", NAMES.cjk], ["ネオン", ROWS.cjk[0]], ["неон", ROWS.ru[0]], ["זהב", ROWS.rtl[0]], ["الزينة", ROWS.ar[0]], ["🦐", "🦐🦐"], ["café", "Café"], ["cafe", "Café"], ["Cafe\u0301", "Café"], ["Extremely Long", "Extremely Long"], ["ปลา", ROWS.th[0]]]) {
    const r = search(q); ok(`search "${q}" finds ${want.slice(0, 20)}`, r.includes(want.slice(0, 15)) || r.normalize("NFC").includes(want.slice(0, 15).normalize("NFC")), r.slice(0, 160));
  }
  h.close();
  // 5. export CSV and JSON, import into a fresh phone, sync to HA and back
  R().getElementById("exportopen").click(); await tick(20); $("ex_log").click(); await tick(200);
  const csvF = Object.keys(h.files).find((k) => /siphon-log/.test(k)), csv = h.files[csvF] || "";
  ok("CSV keeps every name (UTF-8 with BOM)", csv.charCodeAt(0) === 0xfeff && [ROWS.rtl[0], ROWS.cjk[0], "🦐🦐", LONGROW].every((n) => csv.includes(n)), csv.slice(0, 200));
  info(`CSV head: ${csv.split("\n")[0].slice(1, 200)}`);
  h.close(); R().getElementById("exportopen").click(); await tick(20); $("ex_json").click(); await tick(300);
  const jsF = Object.keys(h.files).find((k) => /siphon-backup/.test(k)), bk = h.files[jsF] || "";
  h.close();
  const g = await L.bootApp({ tanks: [], log: [] }, { waitTanks: 0, tempUnit: "C" }); await tick(200);
  g.$a("dataopen").click(); g.$a("pasteopen").click(); g.$a("pastetext").value = bk; g.$a("pastego").click(); await tick(50); g.$a("pgo").click(); await tick(800);
  const same = (a, b) => J(a.map((t) => [t.name, t.volume, t.volumeUnit, t.livestock.map((x) => [x.name, x.count])]).sort()) === J(b.map((t) => [t.name, t.volume, t.volumeUnit, t.livestock.map((x) => [x.name, x.count])]).sort());
  ok("backup → import on another phone: tanks, names, volumes and counts the same", same(h.tanks(), g.tanks()) && g.logs().length === h.logs().length, g.$a("msg").textContent);
  const ha = L.fakeHA({ tanks: [], log: [], supplies: [], deleted: [] });
  const s = await L.bootApp({ tanks: P(h.files["fishroom/tanks.json"]), log: P(h.files["fishroom/log.json"]), supplies: [], deleted: [] }, { ha, waitTanks: 4 });
  for (let i = 0; i < 400 && !/Waiting For Your OK/.test(s.$a("syncline").textContent); i++) await tick(10);
  s.$a("syncline").click(); s.$a("sp_go").click(); for (let i = 0; i < 400 && !/Synced/.test(s.$a("syncline").textContent); i++) await tick(10);
  const back = ha.lists["todo.fish_tanks"].map((x) => ({ summary: x.summary, ...P(x.description) }));
  ok("synced to Home Assistant: names, volume units and counts intact", same(h.tanks(), back), J(back.map((t) => t.name)));
  ok("HA log summaries carry the names", ha.lists["todo.fish_log"].some((x) => x.summary.includes(ROWS.rtl[0])) && ha.lists["todo.fish_log"].some((x) => x.summary.includes("🦐🦐")), J(ha.lists["todo.fish_log"].slice(0, 3).map((x) => x.summary)));
  info(`longest HA log summary: ${Math.max(...ha.lists["todo.fish_log"].map((x) => x.summary.length))} chars`);
  // 6. what can't be checked here
  info("bidi isolation: no dir=\"auto\" or <bdi> anywhere in the card or app shell, so an RTL name inside an LTR line (\"Sale · דג זהב · 2\") is ordered by the browser's bidi rules; jsdom has no layout, so how it looks on a phone isn't checked");
  console.log(out.join("\n")); console.log(`\n${out.filter((x) => x.startsWith("PASS")).length} passed, ${fails} failed`);
  process.exit(0);
})().catch((e) => { console.error(e); console.log(out.join("\n")); process.exit(2); });
