// Home card: template subscriptions, hero headlines, tiles on-state (entity & on_t),
// show_t for buttons and sections, confirm modal + callService, agenda cap & +N More rollup,
// navigate history.pushState, packages sorting & rest count, and HTML escaping.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, {
  url: "http://localhost/",
  runScripts: "outside-only",
});
const w = dom.window;
w.eval(fs.readFileSync(path.join(__dirname, "../cards/home-card.js"), "utf8"));

const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const waitRender = () => new Promise((resolve) => setTimeout(resolve, 40));

// Fixed local date: Sunday Dec 13, 2026 12:00 PM
const DEC13_NOON = new w.Date(2026, 11, 13, 12, 0, 0).getTime();
w.Date.now = () => DEC13_NOON;

(async () => {
  try {
    // Registration, stub config, card size
    const Ctor = w.customElements.get("home-card");
    assert.ok(Ctor, "home-card custom element registered");
    const stub = Ctor.getStubConfig();
    assert.ok(stub && Array.isArray(stub.sections), "getStubConfig returns sections array");
    assert.ok(
      Array.isArray(w.customCards) && w.customCards.some((c) => c.type === "home-card"),
      "window.customCards includes home-card"
    );

    const card = w.document.createElement("home-card");
    assert.strictEqual(card.getCardSize(), 12, "getCardSize returns 12");

    const config = {
      templates: {
        attn: "{{ state_attr('sensor.brief', 'attention') }}",
        fan_on: "{{ is_state('fan.office', 'on') }}",
        btn_show: "{{ is_state('binary_sensor.truck_plugged', 'on') }}",
        sec_show: "{{ is_state('input_boolean.show_animals', 'on') }}",
        truck_pct: "{{ states('sensor.truck_soc') }}",
        truck_line: "{{ states('sensor.truck_range') }}",
        ag_today: "{{ state_attr('sensor.agenda', 'today') }}",
        animals_ok: "{{ is_state('binary_sensor.animals_ok', 'on') }}",
        animals_summary: "{{ states('sensor.animals_summary') }}",
      },
      hero: {
        attention_t: "attn",
        weather: "weather.home",
      },
      sections: [
        {
          type: "tiles",
          title: "Quick Controls",
          items: [
            { name: "Kitchen", entity: "light.kitchen", tap: { action: "toggle" } },
            { name: "Office Fan", on_t: "fan_on", tap: { action: "navigate", path: "/climate" } },
          ],
        },
        {
          type: "truck",
          title: "Truck",
          pct_t: "truck_pct",
          line_t: "truck_line",
          buttons: [
            {
              name: "Unlock",
              icon: "mdi:lock-open",
              tap: {
                action: "perform",
                service: "script.unlock_truck",
                data: { force: true },
                confirm: "Unlock the truck?",
              },
            },
            {
              name: "Charge",
              icon: "mdi:ev-station",
              show_t: "btn_show",
              tap: { action: "perform", service: "script.start_charge" },
            },
          ],
        },
        {
          type: "agenda",
          title: "Agenda",
          groups: [
            { label: "Today", text_t: "ag_today", max: 3, more_suffix: "More Today" },
          ],
        },
        {
          type: "packages",
          title: "Packages",
          entity: "todo.packages",
          max: 2,
        },
        {
          type: "animals",
          title: "Animals",
          ok_t: "animals_ok",
          summary_t: "animals_summary",
          show_t: "sec_show",
        },
      ],
    };

    const subs = [];
    const unsubCalls = [];
    const serviceCalls = [];
    const wsCalls = [];

    const pkgItems = [
      { uid: "1", status: "needs_action", summary: "Late Box", due: "2026-12-15", description: "Carrier: UPS" },
      { uid: "2", status: "needs_action", summary: "<b>Urgent</b> Cable (Amazon)", due: "2026-12-13", description: "Carrier: Amazon" },
      { uid: "3", status: "needs_action", summary: "Mid Order", due: "2026-12-14", description: "Carrier: USPS" },
      { uid: "4", status: "needs_action", summary: "Extra Thing", due: "2026-12-15", description: "" },
      { uid: "5", status: "needs_action", summary: "Far Future", due: "2026-12-25", description: "" },
      { uid: "6", status: "completed", summary: "Already Delivered", due: "2026-12-12", description: "" },
    ];

    const connection = {
      subscribeMessage(cb, msg) {
        const rec = { cb, msg };
        subs.push(rec);
        return Promise.resolve(() => unsubCalls.push(msg));
      },
      addEventListener() {},
      removeEventListener() {},
    };

    const makeHass = (stateOverrides = {}) => ({
      user: { id: "user-1" },
      states: {
        "weather.home": { state: "sunny", attributes: { temperature: 72 } },
        "light.kitchen": { state: "on", attributes: { brightness: 128 } },
        "todo.packages": { state: "5", attributes: {} },
        ...stateOverrides,
      },
      callService(domain, service, data, target) {
        serviceCalls.push({ domain, service, data, target });
        return Promise.resolve();
      },
      callWS(msg) {
        wsCalls.push(msg);
        if (msg && msg.type === "todo/item/list") {
          return Promise.resolve({ items: pkgItems });
        }
        return Promise.resolve({});
      },
      connection,
    });

    const pushTpl = (key, result) => {
      const tpl = config.templates[key];
      const rec = subs.find((s) => s.msg && s.msg.type === "render_template" && s.msg.template === tpl);
      assert.ok(rec, "subscription recorded for template key " + key);
      rec.cb({ result });
    };

    const pushCalls = [];
    const origPushState = w.history.pushState.bind(w.history);
    w.history.pushState = (state, title, url) => {
      pushCalls.push({ state, title, url });
      return origPushState(state, title, url);
    };
    let locChanged = 0;
    w.addEventListener("location-changed", () => { locChanged++; });

    card.setConfig(config);
    w.document.body.appendChild(card);
    const hass1 = makeHass();
    card.hass = hass1;
    await waitRender();

    const sr = card.shadowRoot;
    assert.ok(sr, "shadowRoot created");

    // 1. One render_template subscription per template key
    const tplKeys = Object.keys(config.templates);
    const renderSubs = subs.filter((s) => s.msg && s.msg.type === "render_template");
    assert.strictEqual(
      renderSubs.length,
      tplKeys.length,
      `expected ${tplKeys.length} render_template subs, got ${renderSubs.length}`
    );
    const uniqueTemplates = new Set(renderSubs.map((s) => s.msg.template));
    assert.strictEqual(uniqueTemplates.size, tplKeys.length, "each template key subscribed once");

    // Updating hass with same connection must not re-subscribe
    card.hass = { ...hass1 };
    assert.strictEqual(
      subs.filter((s) => s.msg && s.msg.type === "render_template").length,
      tplKeys.length,
      "no duplicate subscriptions on subsequent hass updates"
    );

    // 2. Headline "All Good" vs "2 Things Need You"
    assert.strictEqual(txt(sr.querySelector(".hero .big")), "All Good", "empty attention shows All Good");
    pushTpl("attn", "Nothing needs attention.");
    await waitRender();
    assert.strictEqual(txt(sr.querySelector(".hero .big")), "All Good", "placeholder line shows All Good");
    assert.strictEqual(sr.querySelectorAll(".hero .need").length, 0, "no need rows when All Good");

    pushTpl("attn", "**Trash** out tonight\n[Water Filter](https://example.com) overdue");
    await waitRender();
    assert.strictEqual(txt(sr.querySelector(".hero .big")), "2 Things Need You", "2 lines shows 2 Things Need You");
    const needTexts = [...sr.querySelectorAll(".hero .need")].map(txt);
    assert.deepStrictEqual(needTexts, ["Trash out tonight", "Water Filter overdue"]);

    // 3. Tile gets .on look from entity state and from on_t
    const findTile = (name) =>
      [...sr.querySelectorAll(".t")].find((el) => txt(el.querySelector(".tx b")) === name);

    let kitchenTile = findTile("Kitchen");
    let fanTile = findTile("Office Fan");
    assert.ok(kitchenTile && kitchenTile.classList.contains("on"), "Kitchen tile has .on from entity state");
    assert.strictEqual(txt(kitchenTile.querySelector(".tx span")), "50%", "Kitchen tile shows brightness %");
    assert.ok(fanTile && !fanTile.classList.contains("on"), "Office Fan tile off when on_t is falsy");

    pushTpl("fan_on", "true");
    await waitRender();
    fanTile = findTile("Office Fan");
    assert.ok(fanTile && fanTile.classList.contains("on"), "Office Fan tile gets .on from on_t");

    card.hass = makeHass({ "light.kitchen": { state: "off", attributes: {} } });
    await waitRender();
    kitchenTile = findTile("Kitchen");
    assert.ok(kitchenTile && !kitchenTile.classList.contains("on"), "Kitchen tile loses .on when entity is off");
    assert.strictEqual(txt(kitchenTile.querySelector(".tx span")), "Off", "Kitchen tile shows Off");

    // 4. Button with show_t false is absent
    pushTpl("truck_pct", "82");
    pushTpl("truck_line", "245 mi");
    pushTpl("btn_show", "false");
    await waitRender();
    let truckBtns = [...sr.querySelectorAll(".btn")].map((el) => txt(el.querySelector("span")));
    assert.deepStrictEqual(truckBtns, ["Unlock"], "button with show_t false is absent");

    pushTpl("btn_show", "true");
    await waitRender();
    truckBtns = [...sr.querySelectorAll(".btn")].map((el) => txt(el.querySelector("span")));
    assert.deepStrictEqual(truckBtns, ["Unlock", "Charge"], "button appears when show_t becomes true");

    // 5. Section with show_t false is absent (no empty card)
    const sectionByTitle = (title) =>
      [...sr.querySelectorAll("section.card")].find((el) => {
        const h2 = el.querySelector("h2");
        return h2 && txt(h2).startsWith(title);
      });

    pushTpl("sec_show", "false");
    await waitRender();
    assert.strictEqual(sectionByTitle("Animals"), undefined, "section with show_t false is absent");
    const cardsWhenHidden = [...sr.querySelectorAll("section.card")];
    assert.ok(
      cardsWhenHidden.every((el) => txt(el).length > 0),
      "hidden section leaves no empty card"
    );
    // Hero + 4 visible sections (Quick Controls, Truck, Agenda, Packages) = 5 cards
    assert.strictEqual(cardsWhenHidden.length, 5, "only hero + 4 visible sections in DOM");

    pushTpl("sec_show", "true");
    pushTpl("animals_ok", "true");
    pushTpl("animals_summary", "<b>All</b> 12 reptiles good");
    await waitRender();
    const animalsSec = sectionByTitle("Animals");
    assert.ok(animalsSec, "section appears when show_t becomes true");
    assert.strictEqual(sr.querySelectorAll("section.card").length, 6, "6 cards when Animals section shown");

    // Verify escaping in animals summary_t as well
    assert.strictEqual(animalsSec.querySelector(".what b"), null, "<b> in animals summary is not rendered as a tag");
    assert.strictEqual(txt(animalsSec.querySelector(".what")), "<b>All</b> 12 reptiles good");

    // Toggling show_t back to false removes the section cleanly
    pushTpl("sec_show", "false");
    await waitRender();
    assert.strictEqual(sectionByTitle("Animals"), undefined, "section removed again when show_t flips false");
    assert.strictEqual(sr.querySelectorAll("section.card").length, 5, "no leftover empty card when re-hidden");

    // 6. Tap with confirm does not call callService until Confirm is clicked
    const unlockBtn = [...sr.querySelectorAll(".btn")].find((el) => txt(el.querySelector("span")) === "Unlock");
    assert.ok(unlockBtn, "Unlock button exists");
    unlockBtn.click();
    await waitRender();
    assert.strictEqual(serviceCalls.length, 0, "callService not called before Confirm");
    assert.strictEqual(txt(sr.querySelector(".modal-q")), "Unlock the truck?", "confirm modal shown");

    // Cancel closes modal without calling service
    sr.querySelector('[data-modal="cancel"]').click();
    await waitRender();
    assert.strictEqual(serviceCalls.length, 0, "callService not called after Cancel");
    assert.strictEqual(sr.querySelector(".modal-backdrop"), null, "modal closed after Cancel");

    // Click again and Confirm
    const unlockBtn2 = [...sr.querySelectorAll(".btn")].find((el) => txt(el.querySelector("span")) === "Unlock");
    unlockBtn2.click();
    await waitRender();
    assert.strictEqual(serviceCalls.length, 0, "callService still not called before Confirm");
    sr.querySelector('[data-modal="confirm"]').click();
    await waitRender();
    assert.strictEqual(sr.querySelector(".modal-backdrop"), null, "modal closed after Confirm");
    assert.strictEqual(serviceCalls.length, 1, "callService called once after Confirm");
    assert.strictEqual(serviceCalls[0].domain, "script");
    assert.strictEqual(serviceCalls[0].service, "unlock_truck");
    assert.deepStrictEqual(serviceCalls[0].data, { force: true });

    // 7. Agenda caps lines and shows "+6 More Today" for 4 lines + "+5 More" with max 3
    pushTpl(
      "ag_today",
      "9:00 AM Standup\n10:30 AM Vet Visit\n1:00 PM Lunch\n4:00 PM Pickup\n+5 More"
    );
    await waitRender();
    const agendaSec = sectionByTitle("Agenda");
    assert.ok(agendaSec, "Agenda section rendered");
    const agendaRows = [...agendaSec.querySelectorAll(".li")];
    assert.strictEqual(agendaRows.length, 3, "agenda caps to max 3 rows and excludes +5 More line");
    assert.deepStrictEqual(
      agendaRows.map((r) => txt(r.querySelector(".what"))),
      ["Standup", "Vet Visit", "Lunch"]
    );
    assert.strictEqual(
      txt(agendaSec.querySelector(".sub")),
      "+6 More Today",
      "4 real lines + +5 More with max 3 rolls up to +6 More Today"
    );

    // 8. Navigate calls history.pushState with the path
    fanTile = findTile("Office Fan");
    fanTile.click();
    assert.strictEqual(pushCalls.length, 1, "history.pushState called once");
    assert.strictEqual(pushCalls[0].url, "/climate", "history.pushState called with /climate");
    assert.strictEqual(locChanged, 1, "location-changed dispatched");

    // 9 & 10. Packages rows sorted by due, rest counted, and "<b>" in summary escaped
    const pkgSec = sectionByTitle("Packages");
    assert.ok(pkgSec, "Packages section rendered");
    assert.ok(txt(pkgSec.querySelector("h2 .more")).includes("5 On The Way"), "counts open packages only");
    const pkgRows = [...pkgSec.querySelectorAll(".pkg-summary .li")];
    assert.strictEqual(pkgRows.length, 2, "packages capped to max 2 shown rows");
    assert.deepStrictEqual(
      pkgRows.map((r) => txt(r.querySelector(".when"))),
      ["Today", "Tomorrow"],
      "packages sorted by due date ascending"
    );
    assert.deepStrictEqual(
      pkgRows.map((r) => txt(r.querySelector(".what"))),
      ["<b>Urgent</b> Cable", "Mid Order"],
      "packages summaries rendered in due order with (Amazon) stripped"
    );
    assert.strictEqual(
      pkgRows[0].querySelector(".what b"),
      null,
      "summary containing <b> is escaped, not rendered as a tag"
    );
    assert.strictEqual(
      txt(pkgSec.querySelector(".pkg-summary .sub")),
      "+2 More Tuesday · 1 Dec 25",
      "remaining packages counted and grouped by due label"
    );
    // A live package weeks away shows its date, not a bare weekday
    const pc = Object.create(pkgSec.getRootNode().host), live = (due) => ({ uid: due, summary: "Fish", status: "needs_action", due, description: "Live: yes" });
    const nowD = new Date(pkgSec.ownerDocument.defaultView.Date.now()), iso = (n) => { const d = new Date(nowD.getFullYear(), nowD.getMonth(), nowD.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
    pc._pkgItems = { x: [live(iso(2)), live(iso(18))] };
    const tags = [...pc._renderPackages({ entity: "x", title: "P" }, 0, null).matchAll(/class="tag">([^<]*)</g)].map((m) => m[1]);
    assert.ok(/^[A-Z][a-z]{2}$/.test(tags[0]) && /^[A-Z][a-z]{2} \d+$/.test(tags[1]), tags.join());

    // Cleanup disconnects subscriptions
    card.remove();
    assert.ok(unsubCalls.length >= tplKeys.length, "unsubscribes called on disconnect");

    console.log("test24 ok");
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
})();
