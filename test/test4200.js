// Isopod Grove in Leaflitter's look on the dashboard (test4200): dist/ha-animal-room-cards.js + the files in
// build/applook-iso.json (what dist/app-look.js adds for the Isopod page). A card with layout: "app" and host: "dashboard"
// draws the app's five tabs from Home Assistant's data, its saves are the card's own script and todo calls, and the phone
// app's own parts (Pro, samples, backup and restore files, the Home Assistant link and sync, reminders, feedback, What's
// New) are not there. A card without layout: "app" draws exactly as it does with the main bundle alone.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const root = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const LIST = JSON.parse(read("build/applook-iso.json"));
const J = JSON.stringify;
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));

assert.ok(Array.isArray(LIST) && LIST.length && LIST.every((f) => fs.existsSync(path.join(root, f))), "every listed file is there");
assert.strictEqual(LIST[LIST.length - 1], "apps/applook/applook-iso.js", "the dashboard adapter comes last");
assert.ok(LIST.indexOf("apps/isopod/src/isoguide-data.js") < LIST.indexOf("apps/isopod/src/isoguide.js"), "the guide's data before the guide (its own loader would look beside the page)");
assert.ok(!/\bowner\b|\btick\b/i.test(read("apps/applook/applook-iso.js")), "applook-iso.js: no banned words");

const bin = (uid, summary, d, status = "needs_action") => ({ uid, summary, status, description: J({ id: `ha-${uid}`, care: { looks: "ok" }, added: "2026-10-01", ...d }) });
const DATA = () => ({
  "todo.isopods": [
    bin("b1", "Dairy Cow", { count: "60", species: "Porcellio laevis", last_care: "2026-12-01" }),
    bin("b2", "Rubber Ducky", { count: "25", last_care: "2026-12-07" }, "completed"),
    bin("b3", "Powder Orange", { count: "40", problem: "Grain mites on the food dish" }),
    bin("b4", "Springtails", { kind: "springtail" }),
  ],
  "todo.isopod_log": [
    { uid: "l1", summary: "Dec 7 · Rubber Ducky · Misted & Fed", status: "needs_action", description: J({ id: "ha-l1", species: "Rubber Ducky", event: "Misted & Fed", date: "2026-12-07" }) },
    { uid: "l2", summary: "Dec 5 · Dairy Cow · Sold · 10 · $40", status: "needs_action", description: J({ id: "ha-l2", species: "Dairy Cow", event: "Sold", quantity: "10", price: "40", buyer: "Sam", cat: "Isopods", date: "2026-12-05" }) },
  ],
  "todo.isopod_supplies": [{ uid: "s1", summary: "Leaf Litter", status: "needs_action", description: J({ id: "su1", qty: 3, unit: "bags", low: 1 }) }],
  "todo.isopod_notes": [],
});

function world({ withLook }) {
  const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window;
  // Tue Dec 8, 2026 noon Phoenix
  const RealDate = w.Date, t0 = RealDate.now(), fixed = Date.parse("2026-12-08T19:00:00Z");
  w.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(fixed + RealDate.now() - t0); } static now() { return fixed + RealDate.now() - t0; } };
  w.scrollTo = () => {};
  w.eval(read("dist/ha-animal-room-cards.js"));
  if (withLook) for (const f of LIST) w.eval(read(f));
  const toasts = [];
  w.document.body.addEventListener("hass-notification", (e) => toasts.push(String(e.detail.message)));
  return { w, toasts };
}
function mount(w, config) {
  const subs = {}, calls = [], services = [], data = DATA();
  const push = (eid) => subs[eid] && subs[eid]({ items: data[eid] });
  const hass = {
    states: {}, services: { script: { isopod_log: {}, isopod_add: {}, isopod_assistant: {}, isopod_research: {}, page_settings_update: {} } },
    connection: {
      subscribeMessage: (cb, msg) => { subs[msg.entity_id] = cb; setTimeout(() => cb({ items: data[msg.entity_id] || [] }), 0); return Promise.resolve(() => {}); },
      sendMessagePromise: async (m) => {
        if (m.domain === "todo" && m.service === "get_items") { const e = m.target.entity_id; return { response: { [e]: { items: (data[e] || []).map((x) => ({ ...x })) } } }; }
        calls.push(JSON.parse(J(m)));
        if (m.domain === "script" && m.service === "isopod_log") return { response: { ok: true, summary: `${m.service_data.species} · ${m.service_data.event}`, id: "ha-new" } };
        return { response: { ok: true } };
      },
    },
    callService: async (domain, service, d) => {
      services.push({ domain, service, d: JSON.parse(J(d)) });
      if (service === "update_item") { const it = (data[d.entity_id] || []).find((x) => x.uid === d.item); if (it) { if (d.description != null) it.description = d.description; if (d.status) it.status = d.status; } push(d.entity_id); }
    },
  };
  const card = w.document.createElement("isopod-room-card");
  card.setConfig(config);
  w.document.body.appendChild(card);
  card.hass = hass;
  const R = card.shadowRoot;
  return { card, R, $: (id) => R.getElementById(id), calls, services, data };
}
// what the card draws, without the parts that differ from run to run
const clean = (html) => String(html).replace(/\b(data-uid|data-id)="[^"]*"/g, "$1").replace(/\d{13}/g, "T");

(async () => {
  // 1. no layout: "app": the same page with the main bundle alone and with the look files loaded too
  {
    const a = world({ withLook: false }), b = world({ withLook: true });
    for (const cfg of [{}, { title: "Isopod Grove" }, { ask: false, research: false }]) {
      const ha = mount(a.w, cfg), hb = mount(b.w, cfg);
      await tick(60);
      assert.ok(ha.R.querySelector("ha-card"), "the dashboard page");
      assert.strictEqual(clean(hb.R.innerHTML), clean(ha.R.innerHTML), `${J(cfg)}: drawn exactly as before`);
      // a colony's popup too
      for (const h of [ha, hb]) { [...h.R.querySelectorAll("[data-open]")].find((x) => x.dataset.open === "Dairy Cow").click(); }
      await tick(40);
      assert.strictEqual(clean(hb.R.innerHTML), clean(ha.R.innerHTML), `${J(cfg)}: a colony's popup as before`);
      ha.card.remove(); hb.card.remove();
    }
    // layout: "app" with the main bundle alone: the dashboard page (the app layouts aren't in it)
    const hc = mount(a.w, { layout: "app", host: "dashboard" }); await tick(60);
    assert.ok(hc.R.querySelector("ha-card") && !hc.R.querySelector(".iso-app"), "no app look without dist/app-look.js");
    hc.card.remove();
    assert.ok(!a.w.APPKIT && !a.w.ARC.ISOAPP, "the main bundle has no app kit or app layout");
    // host: "app" (the phone app's own card) is left to the app layout as it is: none of the dashboard's changes
    const hd = mount(b.w, { layout: "app", host: "app" }); await tick(60);
    assert.ok(hd.R.querySelector(".iso-app") && !/--al-top/.test(hd.R.innerHTML), "host: app gets the app layout untouched");
    hd.card.remove();
  }

  // 2. layout: "app" on the dashboard: the app's five tabs, drawn from Home Assistant's lists
  const { w, toasts } = world({ withLook: true });
  w.__isoTapGuardMs = 0;
  assert.ok(w.APPKIT && w.ARC.ISOAPP && w.ARC.APPLOOK_ISO, "the look files loaded");
  assert.ok(!w.IsoApp, "no phone app shell on the dashboard");
  const h = mount(w, { type: "custom:isopod-room-card", layout: "app", host: "dashboard", title: "Isopod Grove" });
  await tick(80);
  const pageOf = () => (h.R.querySelector(".iso-app") || {}).dataset || {};
  const text = () => [...h.R.children].filter((e) => e.tagName !== "STYLE").map((e) => e.textContent).join(" ").replace(/\s+/g, " ");
  assert.strictEqual(pageOf().page, "colonies", "starts on Colonies");
  assert.ok(!h.R.querySelector("ha-card"), "not the dashboard page");
  assert.ok(h.R.querySelector(".iso-nav.k-nav"), "the kit's tab bar");
  assert.deepStrictEqual([...h.R.querySelectorAll(".iso-nav [data-tab]")].map((b) => b.textContent.trim().replace(/\d+.*$/, "")), ["Colonies", "Today", "Log", "Money", "More"], "five tabs");
  assert.ok(/Isopod Grove/.test(h.R.querySelector(".iso-bar h1").textContent), "the bar says the card's title");
  for (const n of ["Dairy Cow", "Rubber Ducky", "Powder Orange"]) assert.ok(h.R.querySelector(`[data-open="${n}"]`), `${n} is listed`);
  assert.ok(h.R.querySelector("style") && /--k-accent: #b9eaa0/.test(h.R.querySelector("style").textContent + [...h.R.querySelectorAll("style")].map((s) => s.textContent).join("")), "Leaflitter's palette on the card");
  assert.ok(w.APPKIT.mounted(h.R), "the kit's styles are in the card");
  const css = [...h.R.querySelectorAll("style")].map((s) => s.textContent).join("\n");
  assert.ok(/\.iso-nav\.k-nav \{ position: sticky; bottom: 0/.test(css) && /\.iso-bar\.k-bar \{ position: sticky; top: var\(--al-top\)/.test(css), "bars sticky in Home Assistant's view");
  assert.ok(/--header-height/.test(css), "under Home Assistant's header");
  assert.ok(!h.R.querySelector('img[src="icon-leaflitter.png"]'), "no logo path that would look beside the dashboard page");
  // phone-only parts on Colonies: none
  assert.ok(!h.R.querySelector("[data-app]"), "no phone app actions");
  assert.ok(!/Sample Colonies|Try With Samples|this phone/i.test(text()), "no samples or phone words");

  const tab = async (t) => { h.R.querySelector(`.iso-nav [data-tab="${t}"]`).click(); await tick(40); assert.strictEqual(pageOf().page, t, `${t} opened`); assert.ok(!/Can't Show This Page/.test(text()), `${t} drawn`); };
  await tab("today");
  assert.ok(/Dairy Cow/.test(text()), "Today lists a colony that's due");
  await tab("log");
  assert.ok(/Misted & Fed|Misted \+ Fed/.test(text()) && /Sold/.test(text()), "the Log shows Home Assistant's entries");
  await tab("money");
  assert.ok(h.$("buyopen") && h.$("saleopen"), "Money: Purchase and Sale");
  await tab("more");
  // More: the dashboard's
  for (const id of ["guideopen", "exportopen", "allabels", "asktext", "askbtn"]) assert.ok(h.$(id), `More has #${id}`);
  assert.ok(h.R.querySelector('.iso-app [data-isotool="tools"]'), "More has Colony Tools");
  assert.ok(/Leaf Litter/.test(text()), "More has Supplies");
  assert.ok(!h.R.querySelector("[data-app]"), "no phone app actions on More");
  for (const re of [/\bPro\b/, /Backup File/, /Restore/, /Phone Data/, /Send Feedback/, /What's New/, /Daily Reminder/, /Sync/, /Home Assistant Link/i, /Siphon/, /Corkbark/, /Privacy/]) assert.ok(!re.test(text()), `More leaves out ${re}`);
  // a supply step: the card's own todo.update_item on todo.isopod_supplies
  const n0 = h.services.length;
  h.R.querySelector('[data-supused="s1"]').click(); await tick(60);
  const sv = h.services.slice(n0).find((x) => x.domain === "todo" && x.service === "update_item" && x.d.entity_id === "todo.isopod_supplies");
  assert.ok(sv && JSON.parse(sv.d.description).qty === 2, `Used 1 saved through hass.callService: ${J(h.services.slice(n0))}`);
  assert.ok(/Leaf Litter: Used 1/.test(toasts[toasts.length - 1] || ""), `toast: ${toasts[toasts.length - 1]}`);
  // the Ask box: the card's assistant script (page settings too)
  h.$("asktext").value = "hide money"; h.$("askbtn").click(); await tick(60);
  assert.ok(h.calls.some((c) => c.domain === "script" && c.service === "isopod_assistant"), "Ask: script.isopod_assistant");

  // 3. a colony's page and Misted + Fed: the card's own script.isopod_log
  await tab("colonies");
  h.R.querySelector('[data-open="Dairy Cow"]').click(); await tick(60);
  const m = h.R.querySelector("#ov > .modal");
  assert.ok(m && m.classList.contains("k-detail"), "the colony's page in the kit's detail look");
  assert.ok(h.R.querySelector("#ov .k-tabs"), "the colony page's tabs");
  assert.ok(h.$("binlabel"), "🏷️ Label in the colony's footer");
  assert.ok(!h.$("binsitter"), "no phone Pet Sitter Sheet");
  assert.ok(h.$("rr"), "🔄 Research stays (the dashboard has it)");
  const c0 = h.calls.length;
  h.R.querySelector('#ov [data-q="Misted & Fed"]').click(); await tick(80);
  const sc = h.calls.slice(c0).find((c) => c.type === "call_service" && c.domain === "script" && c.service === "isopod_log");
  assert.ok(sc && sc.service_data.species === "Dairy Cow" && sc.service_data.event === "Misted & Fed", `Misted + Fed: script.isopod_log ${J(h.calls.slice(c0))}`);
  assert.ok(/✅ Logged: Dairy Cow/.test(toasts[toasts.length - 1] || ""), `toast: ${toasts[toasts.length - 1]}`);
  h.$("close").click(); await tick(40);

  // 4. the Log sheet (+ Log)
  h.$("isofab").click(); await tick(40);
  assert.ok(h.$("isosheett") && /^Log$/.test(h.$("isosheett").textContent), "+ Log opens the Log sheet");
  assert.ok(h.$("isotend") && h.R.querySelector('[data-ltkind="buy"]') && h.R.querySelector('[data-ltkind="sale"]'), "Tend All, Purchase, Sale in the sheet");
  h.$("isosheetx").click(); await tick(40);

  // 5. Bin Labels: the sheet opens with every colony; its button downloads (no phone share sheet)
  await tab("more");
  h.$("allabels").click(); await tick(40);
  const go = h.$("isolblgo");
  assert.ok(go && /Download PDF/.test(go.textContent), `labels sheet: ${go && go.textContent}`);
  h.$("isolblx").click(); await tick(40);

  // 6. the species guide opens from More
  await tab("more");
  h.$("guideopen").click(); await tick(60);
  assert.ok(/Guide|Porcellio|Armadillidium/i.test(text()), "the guide opened");
  h.card.remove();

  // 7. a second load of the files changes nothing (other pages' looks may list the kit too)
  for (const f of LIST) w.eval(read(f));
  assert.ok(w.ARC.APPLOOK_ISO && w.ARC.ISOAPP, "still there");
  console.log("test4200 passed");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
