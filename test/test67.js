// First-tank water change choice, and the per-phone °F / °C setting (data stays °F).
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

// One card on its own data. without: scripts this "Home Assistant" doesn't have (the card must fall back).
async function boot(lists, { without = [], units = false, pref = null } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  // the page's clock can be moved forward (left open over midnight)
  const RD = w.Date; let shift = 0;
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + shift); } static now() { return RD.now() + shift; } };
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const SCRIPTS = Object.fromEntries(Object.entries(FishLogic.SCRIPTS).filter(([k]) => !without.includes(k)));
  const logic = { ...FishLogic, SCRIPTS, runScript: (store, svc, data, o) => (SCRIPTS[svc] ? FishLogic.runScript(store, svc, data, o) : Promise.resolve({ ok: false, error: `Service script.${svc} not found` })) };
  const local = LocalHass.createLocalHass(st, logic);
  const h = { w, st, local, calls: [], svc: [], toasts: [], failScript: null, failSvc: null };
  const hass = {
    ...local.hass,
    connection: {
      ...local.hass.connection,
      sendMessagePromise: (m) => { h.calls.push({ service: m.service, data: m.service_data }); return h.failScript && h.failScript(m.service, m.service_data) ? Promise.resolve({ response: { ok: false, error: "boom" } }) : local.hass.connection.sendMessagePromise(m); },
    },
    callService: (d, s, x) => { h.svc.push({ s, x }); return h.failSvc && h.failSvc(s, x) ? Promise.reject(new Error("boom")) : local.hass.callService(d, s, x); },
  };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  if (pref) w.localStorage.setItem("fishroom/pref.tempUnit", pref);
  card.setConfig({ type: "custom:fish-room-card", ask: false, ...(units ? { units_pref: true } : {}) });
  w.document.body.appendChild(card); card.hass = hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R, $: (id) => R.getElementById(id),
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    tankByName: (n) => P(st.lists.tanks.find((x) => x.summary === n).description),
    set: (id, v, ev = "input") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    open: async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); },
  });
  return h;
}

const today = () => new Date().toISOString().slice(0, 10);
const tankRec = (extra = {}) => rec("Alpha", { id: "alpha", name: "Alpha", group: "Fish", size: "20g", wcDays: 7, waterParams: [{ k: "temp", lo: 75, hi: 80 }, { k: "ph" }], ...extra });
const txt = (el) => el.textContent.replace(/\s+/g, " ");
const logTemp = (h, v) => h.st.lists.log.map((x) => P(x.description)).filter((d) => d.type === "test" && d.p_temp != null);
async function logTest(h, v) {
  h.R.querySelector("[data-test]").click(); await tick();
  h.set("f_p_temp", v); h.$("logbtn").click(); await tick(60);
}
(async () => {
  // ---- 1. first-tank water change choice ----
  {
    const h = await boot({});
    h.$("firsttank").click(); await tick();
    assert.ok(h.$("wcq"), "panel shows with no tanks");
    assert.ok(txt(h.$("wcq")).includes("Water Change Reminders?"), "question");
    assert.ok(h.$("wcq7").textContent.includes("Remind Me Every 7 Days") && h.$("wcq0").textContent.includes("Just Track (No Reminders)"), "two buttons");
    assert.strictEqual(h.$("wcq7").getAttribute("aria-pressed"), "false");
    h.$("wcq7").click(); await tick();
    assert.strictEqual(h.$("ed_wcDays").value, "7", "7 filled"); assert.strictEqual(h.$("wcq7").getAttribute("aria-pressed"), "true"); assert.strictEqual(h.$("wcq0").getAttribute("aria-pressed"), "false");
    assert.ok(h.last().startsWith("✅"), "toast: " + h.last());
    h.set("ed_name", "First"); h.$("edsave").click(); await tick(80);
    assert.strictEqual(h.tankByName("First").wcDays, 7, "saved 7");
    // a tank exists now: every new tank still asks (W1 11)
    h.$("addtankbtn").click(); await tick();
    assert.ok(h.$("ed_wcDays") && h.$("wcq"), "panel shown on later tanks too");
  }
  {
    const h = await boot({});
    h.$("firsttank").click(); await tick();
    h.$("wcq7").click(); await tick(); h.$("wcq0").click(); await tick();
    assert.strictEqual(h.$("ed_wcDays").value, "", "just track blanks the box"); assert.strictEqual(h.$("wcq0").getAttribute("aria-pressed"), "true"); assert.strictEqual(h.$("wcq7").getAttribute("aria-pressed"), "false");
    h.set("ed_name", "Second"); h.$("edsave").click(); await tick(80);
    assert.strictEqual(h.tankByName("Second").wcDays, 0, "saved 0");
    const h2 = await boot({});
    h2.$("firsttank").click(); await tick(); h2.set("ed_name", "Plain"); h2.$("edsave").click(); await tick(80);
    assert.strictEqual(h2.tankByName("Plain").wcDays, 0, "nothing chosen: blank saves 0");
    const h3 = await boot({});
    h3.$("firsttank").click(); await tick(); h3.$("wcq7").click(); await tick(); h3.set("ed_wcDays", "10"); h3.set("ed_name", "Ten"); h3.$("edsave").click(); await tick(80);
    assert.strictEqual(h3.tankByName("Ten").wcDays, 10, "can still type any number");
  }

  // ---- 2. °F / °C ----
  {
    const h = await boot({ tanks: [tankRec()] }, { units: true, pref: "C" });
    assert.strictEqual(h.card._tempUnit(), "C");
    await h.open("Alpha");
    await logTest(h, "25");
    let t = logTemp(h); assert.strictEqual(t.length, 1); assert.strictEqual(t[0].p_temp, 77, "25 °C saved as 77 °F");
    let m = txt(h.R.querySelector(".modal"));
    assert.ok(m.includes("23.9–26.7°C"), "target shown in C: " + m.slice(0, 600));
    assert.ok(m.includes("25°C") && !m.includes("77°F"), "result shown as 25 °C: " + m);
    assert.ok(!/⚠️ Temp/.test(m), "25 C is in range 23.9-26.7");
    // out of range in C
    await logTest(h, "30");
    t = logTemp(h); assert.ok(t.some((d) => d.p_temp === 86), "30 C saved as 86 F");
    m = txt(h.R.querySelector(".modal")); assert.ok(m.includes("30°C") && m.includes("⚠️"), "out of range badge in C: " + m);
    // range limit 0-49 C
    h.R.querySelector("[data-test]").click(); await tick();
    h.set("f_p_temp", "50"); h.$("logbtn").click(); await tick(40);
    assert.ok(/Temp 50 Is Not Possible \(0 To 49\)/.test(h.last()), h.last());
    h.set("f_p_temp", "-1"); h.$("logbtn").click(); await tick(40);
    assert.ok(h.last().startsWith("⚠️"), h.last());
    // graph shows C low/high
    assert.ok(/low 25°C · high 30°C/.test(txt(h.R.querySelector(".modal"))));
    // edit entry shows C and saves F
    h.R.querySelectorAll("#ov [data-editlog]")[0].click(); await tick();
    const shown = h.$("le_p_temp").value;
    assert.ok(shown === "25" || shown === "30", "edit entry shows C: " + shown);
    h.set("le_p_temp", shown === "25" ? "26" : "31"); h.$("lesave").click(); await tick(60);
    t = logTemp(h); assert.ok(t.some((d) => d.p_temp === (shown === "25" ? 78.8 : 87.8)), "edit saved in F: " + J(t.map((d) => d.p_temp)));
    // Edit Tank: targets show C and an untouched save keeps the stored F
    h.$("editbtn").click(); await tick();
    const row = [...h.R.querySelectorAll("#rows_wp .erow")].find((r) => r.querySelector(".r-k").value === "temp");
    assert.strictEqual(row.querySelector(".r-lo").value, "23.9"); assert.strictEqual(row.querySelector(".r-hi").value, "26.7");
    h.$("edsave").click(); await tick(80);
    let wp = h.tankByName("Alpha").waterParams.find((p) => p.k === "temp"); assert.deepStrictEqual([wp.lo, wp.hi], [75, 80], "untouched targets keep stored F");
    await h.open("Alpha"); h.$("editbtn").click(); await tick();
    const row2 = [...h.R.querySelectorAll("#rows_wp .erow")].find((r) => r.querySelector(".r-k").value === "temp");
    row2.querySelector(".r-lo").value = "22"; row2.querySelector(".r-hi").value = "28"; h.$("edsave").click(); await tick(80);
    wp = h.tankByName("Alpha").waterParams.find((p) => p.k === "temp"); assert.deepStrictEqual([wp.lo, wp.hi], [71.6, 82.4], "22-28 C saved as F");
    // a preset fills C targets
    await h.open("Alpha"); h.$("editbtn").click(); await tick();
    h.set("ed_waterPreset", "tropical", "change"); await tick();
    const prow = [...h.R.querySelectorAll("#rows_wp .erow")].find((r) => r.querySelector(".r-k").value === "temp");
    assert.strictEqual(prow.querySelector(".r-lo").value, "23.9"); assert.strictEqual(prow.querySelector(".r-hi").value, "26.7");
    // CSV stays F
    const ex = h.card._exportData("log"); assert.ok(ex.text.includes("Temp (°F)"), "CSV column labelled F"); assert.ok(/,77,|,86,/.test(ex.text), "CSV values in F");
    // switch back to F
    h.w.localStorage.setItem("fishroom/pref.tempUnit", "F"); h.card._render(); await tick();
    assert.strictEqual(h.card._tempUnit(), "F");
  }
  {
    // a stored 80 F reads 26.7 C; back to F reads 80°F
    const log = rec("Test", { id: "l1", type: "test", tankId: "alpha", date: today(), sortKey: Date.now(), p_temp: 80 });
    const h = await boot({ tanks: [tankRec()], log: [log] }, { units: true, pref: "C" });
    await h.open("Alpha");
    assert.ok(txt(h.R.querySelector(".modal")).includes("26.7°C"), "80 F shows 26.7 C");
    h.w.localStorage.setItem("fishroom/pref.tempUnit", "F"); h.card._render(); await tick();
    const m = txt(h.R.querySelector(".modal")); assert.ok(m.includes("80°F") && !m.includes("°C"), "F again: " + m);
  }
  {
    // dashboard (no units_pref): the pref is ignored
    const log = rec("Test", { id: "l1", type: "test", tankId: "alpha", date: today(), sortKey: Date.now(), p_temp: 80 });
    const h = await boot({ tanks: [tankRec()], log: [log] }, { units: false, pref: "C" });
    assert.strictEqual(h.card._tempUnit(), "F");
    await h.open("Alpha");
    const m = txt(h.R.querySelector(".modal")); assert.ok(m.includes("80°F") && !m.includes("°C"), "dashboard stays F: " + m);
    await logTest(h, "78"); assert.ok(logTemp(h).some((d) => d.p_temp === 78), "typed as F");
  }

  // ---- Phone Data toggle ----
  {
    const files = { "fishroom/tanks.json": J([{ uid: "u1", summary: "A", status: "needs_action", description: J({ id: "t1", name: "A", group: "Fish" }) }]) };
    for (const k of ["log", "deleted", "supplies"]) files[`fishroom/${k}.json`] = "[]";
    const listeners = {};
    const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window; w.fetch = async () => { throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
    Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
    w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } }, Share: {}, Browser: {}, App: { addListener(n, f) { listeners[n] = f; }, async getLaunchUrl() { return null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } } } };
    w.ARC_DEVICE_DATES = true; // as app/www/index.html sets it: the app follows the phone's clock
    for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
    await tick(200);
    const $ = (id) => w.document.getElementById(id), toastText = () => $("toasttext").textContent;
    assert.strictEqual($("tempunit").textContent, "Temperature: °F");
    $("tempunit").click(); await tick(520);
    assert.strictEqual($("tempunit").textContent, "Temperature: °C"); assert.strictEqual(toastText(), "✅ Temperature In °C"); assert.strictEqual(w.localStorage.getItem("fishroom/pref.tempUnit"), "C");
    assert.strictEqual(w.document.querySelector("fish-room-card")._tempUnit(), "C", "the app card follows the pref");
    $("tempunit").click(); await tick(520);
    assert.strictEqual($("tempunit").textContent, "Temperature: °F"); assert.strictEqual(toastText(), "✅ Temperature In °F"); assert.strictEqual(w.localStorage.getItem("fishroom/pref.tempUnit"), "F");
  }
  console.log("test67 ok");
  process.exit(0);
})().catch((e) => { console.error("FAIL test67", e); process.exit(1); });
