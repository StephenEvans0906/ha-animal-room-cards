// Isopod card & shared RoomCardBase: Tend All, New badge, Problem Cleared, _add/_research return_response,
// starterSize/starterPrice, tile sort order, session-scoped layout undo, and ask conversation_id.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;

// Pin "now" to Tue Dec 8, 2026 12:00 PM Phoenix time (UTC-7) -> 19:00 UTC so todayStr() === "2026-12-08"
// Monday of this week is "2026-12-07".
const RealDate = w.Date;
const mockNowMs = Date.parse("2026-12-08T19:00:00Z");
class MockDate extends RealDate {
  constructor(...args) {
    if (args.length === 0) super(mockNowMs);
    else super(...args);
  }
  static now() { return mockNowMs; }
}
w.Date = MockDate;

w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../app/www/isopodlogic.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/isopod-room-card.js"), "utf8"));

const J = JSON.stringify;
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const tick = (ms = 25) => new Promise((r) => setTimeout(r, ms));

const toasts = [];
w.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));

function mountIsopod(initialData, scriptHandler) {
  const subs = {};
  const calls = [];
  const data = {
    "todo.isopods": [],
    "todo.isopod_log": [],
    "todo.isopod_notes": [],
    ...initialData,
  };
  const hass = {
    states: {},
    connection: {
      subscribeMessage: (cb, msg) => {
        subs[msg.entity_id] = cb;
        setTimeout(() => cb({ items: data[msg.entity_id] || [] }), 0);
        return Promise.resolve(() => { delete subs[msg.entity_id]; });
      },
      sendMessagePromise: async (m) => {
        if (m.domain === "todo" && m.service === "get_items") { const e = m.target.entity_id; return { response: { [e]: { items: (data[e] || []).map((x) => ({ ...x })) } } }; } // (a fresh read of a list, not a script call)
        calls.push(JSON.parse(JSON.stringify(m)));
        if (scriptHandler) return scriptHandler(m, { data, subs });
        return { response: { ok: true, summary: `${m.service} ok`, id: "log-1" } };
      },
    },
    callService: async () => {},
  };
  const card = w.document.createElement("isopod-room-card");
  card.setConfig({});
  w.document.body.appendChild(card);
  card.hass = hass;
  return { card, calls, data, subs };
}

async function run() {
  const mounted = [];

  // 1. Tile order, New badge, header buttons, undo link hidden on load with prev present
  {
    const { card } = mountIsopod({
      "todo.isopods": [
        { uid: "b1", summary: "Zebra", status: "needs_action", description: J({ added: "Dec 7, 2026", care: { looks: "striped" } }) },
        { uid: "b2", summary: "Dairy Cow", status: "completed", description: J({ added: "2026-12-07", last_care: "2026-12-08", care: { looks: "spotted" } }) },
        { uid: "b3", summary: "Amber Ducky", status: "needs_action", description: J({ added: "2026-12-06", care: { looks: "amber" } }) },
        { uid: "b4", summary: "Armadillidium", status: "completed", description: J({ added: "2026-11-01", care: { looks: "classic" } }) },
        { uid: "b5", summary: "Old Bin", status: "needs_action", description: J({ archived: true }) },
      ],
      "todo.isopod_notes": [
        { uid: "n1", summary: "Page Settings", description: J({ current: { density: "compact" }, prev: { density: "roomy" } }) },
      ],
    });
    mounted.push(card);
    await tick(40);
    const r = card.shadowRoot;

    // Header button classes
    const tendBtn = r.getElementById("tendall");
    const addBtn = r.getElementById("addbtn");
    assert.ok(tendBtn && tendBtn.classList.contains("primary") && tendBtn.classList.contains("alt"), "#tendall has primary alt");
    assert.ok(addBtn && addBtn.classList.contains("primary") && addBtn.classList.contains("alt"), "#addbtn has primary alt");

    // Tile order: untended first (Amber Ducky, Zebra), then completed (Armadillidium, Dairy Cow)
    const tiles = [...r.querySelectorAll(".tile")];
    assert.deepStrictEqual(
      tiles.map((t) => t.dataset.open),
      ["Amber Ducky", "Zebra", "Armadillidium", "Dairy Cow"],
      "Tiles sorted: untended first alphabetically, then completed alphabetically"
    );

    // New badge: Zebra has added=2026-12-07 (Mon of this week) and no last_care -> 🌱 New
    assert.ok(txt(tiles[1].querySelector(".tstat")).includes("🌱 New"), "Zebra shows 🌱 New");
    // Amber Ducky has added=2026-12-06 (last week) -> 🕯️ Needs Tending
    assert.ok(txt(tiles[0].querySelector(".tstat")).includes("🕯️ Needs Tending"), "Amber Ducky shows 🕯️ Needs Tending");
    // Dairy Cow has added=2026-12-07 AND last_care -> 🌿 Tended (not New)
    assert.ok(txt(tiles[3].querySelector(".tstat")).includes("🌿 Tended"), "Dairy Cow shows 🌿 Tended");

    // Undo link hidden on load despite non-empty prev
    assert.strictEqual(r.getElementById("layoutundo"), null, "Undo link must be hidden on load even when prev is present");
  }

  // 2. Tend All: sequential calls for untended live bins, disabled while busy, one summary toast, singular/zero/error
  {
    let resolveStep;
    const { card, calls } = mountIsopod({
      "todo.isopods": [
        { uid: "b1", summary: "Alpha", status: "needs_action", description: J({ care: { looks: "a" } }) },
        { uid: "b2", summary: "Beta", status: "completed", description: J({ care: { looks: "b" } }) },
        { uid: "b3", summary: "Gamma", status: "needs_action", description: J({ care: { looks: "c" } }) },
        { uid: "b4", summary: "Archived", status: "needs_action", description: J({ archived: true }) },
      ],
    }, (m) => {
      if (m.service === "isopod_log" && m.service_data.species === "Alpha" && resolveStep !== false) {
        return new Promise((res) => { resolveStep = () => res({ response: { ok: true, summary: "ok" } }); });
      }
      return { response: { ok: true, summary: "ok" } };
    });
    mounted.push(card);
    await tick(40);
    const r = card.shadowRoot;
    toasts.length = 0;

    r.getElementById("tendall").click();
    await tick(10);
    assert.strictEqual(r.getElementById("tendall").disabled, true, "Tend All button disabled while busy");
    assert.strictEqual(calls.length, 1, "Second bin waits for first to finish");
    resolveStep();
    await tick(40);

    assert.strictEqual(r.getElementById("tendall").disabled, false, "Tend All re-enabled after completion");
    assert.strictEqual(calls.length, 2, "Only the 2 untended live bins were called");
    assert.deepStrictEqual(calls.map((c) => c.service_data), [
      { species: "Alpha", event: "Misted & Fed" },
      { species: "Gamma", event: "Misted & Fed" },
    ]);
    assert.deepStrictEqual(toasts, ["✅ Tended 2 Bins"], "Shows one summary toast for Tend All");
  }

  // 2b. Tend All singular (N=1), zero (N=0), and error
  {
    const { card } = mountIsopod({
      "todo.isopods": [
        { uid: "b1", summary: "Solo", status: "needs_action", description: J({ care: { looks: "s" } }) },
      ],
    });
    mounted.push(card);
    await tick(40);
    toasts.length = 0;
    card.shadowRoot.getElementById("tendall").click();
    await tick(30);
    assert.deepStrictEqual(toasts, ["✅ Tended 1 Bin"]);
  }
  {
    const { card, calls } = mountIsopod({
      "todo.isopods": [
        { uid: "b1", summary: "Done", status: "completed", description: J({ care: { looks: "d" } }) },
      ],
    });
    mounted.push(card);
    await tick(40);
    toasts.length = 0;
    card.shadowRoot.getElementById("tendall").click();
    await tick(30);
    assert.strictEqual(calls.length, 0);
    assert.deepStrictEqual(toasts, ["Every Bin Is Already Tended"]);
  }
  {
    const { card, calls } = mountIsopod({
      "todo.isopods": [
        { uid: "b1", summary: "First", status: "needs_action", description: J({ care: { looks: "1" } }) },
        { uid: "b2", summary: "Second", status: "needs_action", description: J({ care: { looks: "2" } }) },
      ],
    }, () => ({ response: { ok: false, error: "HA offline" } }));
    mounted.push(card);
    await tick(40);
    toasts.length = 0;
    card.shadowRoot.getElementById("tendall").click();
    await tick(30);
    assert.strictEqual(calls.length, 1, "Stops on first failure");
    assert.deepStrictEqual(toasts, ["⚠️ Couldn't Tend First: HA offline"]);
  }

  // 3. Problem Cleared only offered when bin has a non-empty problem
  {
    const { card, calls } = mountIsopod({
      "todo.isopods": [
        { uid: "b1", summary: "Clean Bin", status: "needs_action", description: J({ care: { looks: "clean" } }) },
        { uid: "b2", summary: "Moldy Bin", status: "needs_action", description: J({ problem: "White mold", care: { looks: "moldy" } }) },
      ],
    });
    mounted.push(card);
    await tick(40);
    const r = card.shadowRoot;

    r.querySelector("[data-open='Clean Bin']").click();
    await tick(15);
    const cleanOpts = [...r.querySelectorAll("#ev option")].map((o) => o.value);
    assert.ok(!cleanOpts.includes("Problem Cleared"), "Problem Cleared hidden when no problem");
    r.getElementById("close").click();

    r.querySelector("[data-open='Moldy Bin']").click();
    await tick(15);
    const moldyOpts = [...r.querySelectorAll("#ev option")].map((o) => o.value);
    assert.ok(moldyOpts.includes("Problem Cleared"), "Problem Cleared offered when problem exists");
    r.getElementById("ev").value = "Problem Cleared";
    r.getElementById("ev").dispatchEvent(new w.Event("change"));
    r.getElementById("fnote").value = "Replaced moss";
    r.getElementById("logbtn").click();
    await tick(30);
    assert.deepStrictEqual(calls[0].service_data, { species: "Moldy Bin", event: "Problem Cleared", note: "Replaced moss" });
  }

  // 4 & 5. _add with starterSize/starterPrice validation & return_response, and _research return_response
  {
    let failNext = false;
    const { card, calls } = mountIsopod({
      "todo.isopods": [
        { uid: "b1", summary: "Existing", status: "needs_action", description: J({ care: { looks: "ok" } }) },
      ],
    }, (m) => {
      if (failNext) return { response: { ok: false, error: "Script boom" } };
      return { response: { ok: true, summary: `${m.service} done` } };
    });
    mounted.push(card);
    await tick(40);
    const r = card.shadowRoot;

    // Open Add modal
    r.getElementById("addbtn").click();
    await tick(15);
    assert.strictEqual(r.getElementById("newsize").getAttribute("inputmode"), "numeric"); // a whole number of isopods (test251)
    assert.ok(r.getElementById("newprice"));

    // Invalid starterSize
    r.getElementById("newname").value = "Panda King";
    r.getElementById("newsize").value = "abc";
    toasts.length = 0;
    r.getElementById("addgo").click();
    await tick(15);
    assert.strictEqual(calls.length, 0, "Invalid starterSize blocks isopod_add");
    assert.ok(toasts[0].includes("Starter Size"), "Toasts validation error for starterSize");

    // Invalid starterPrice
    r.getElementById("newsize").value = "12";
    r.getElementById("newprice").value = "nope";
    toasts.length = 0;
    r.getElementById("addgo").click();
    await tick(15);
    assert.strictEqual(calls.length, 0, "Invalid starterPrice blocks isopod_add");
    assert.ok(toasts[0].includes("What I Paid"), "Toasts validation error for starterPrice (labelled What I Paid)");

    // Valid add with starterSize and starterPrice
    r.getElementById("newcount").value = "15";
    r.getElementById("newprice").value = "45.50";
    toasts.length = 0;
    r.getElementById("addgo").click();
    await tick(30);
    // the add, then its starter price as a purchase in Money (test254)
    assert.strictEqual(calls.length, 2);
    assert.strictEqual(calls[1].service, "isopod_log");
    assert.deepStrictEqual(calls[1].service_data, { species: "Panda King", event: "Bought", what: "Starter Culture", price: 45.5, cat: "Isopods", no_count: true, quantity: 12 });
    assert.strictEqual(calls[0].service, "isopod_add");
    assert.strictEqual(calls[0].return_response, true);
    assert.deepStrictEqual(calls[0].service_data, {
      species: "Panda King",
      count: "15",
      starterSize: 12,
      starterPrice: 45.5,
    });
    assert.ok(toasts[0].startsWith("⏳"), "Shows ⏳ toast first");
    assert.strictEqual(toasts[1], "✅ isopod_add done · $45.50 Counted As Spent", "Toasts res.summary on success (What I Paid counts as Spent in Money)");

    // _add error toast
    failNext = true;
    r.getElementById("addbtn").click();
    await tick(15);
    r.getElementById("newname").value = "Magic Potion";
    toasts.length = 0;
    r.getElementById("addgo").click();
    await tick(30);
    assert.strictEqual(toasts[1], "⚠️ Not Added: Script boom", "Toasts res.error on failure");
    assert.ok(r.getElementById("newname") && r.getElementById("newname").value === "Magic Potion", "the form keeps its text");
    r.getElementById("newname").value = ""; r.getElementById("close").click(); await tick(15);

    // _research success & error
    failNext = false;
    r.querySelector("[data-open='Existing']").click();
    await tick(15);
    toasts.length = 0;
    r.getElementById("rr").click();
    await tick(30);
    const rc = calls.filter((c) => c.service === "isopod_research")[0];
    assert.strictEqual(rc.return_response, true);
    assert.deepStrictEqual(rc.service_data, { species: "Existing" });
    assert.ok(toasts[0].startsWith("⏳"), "Research shows ⏳ toast while running");
    assert.strictEqual(toasts[1], "✅ isopod_research done");

    failNext = true;
    card._lastTap = null; // (this test's clock stands still: the second tap would count as a double tap of the first)
    toasts.length = 0;
    r.getElementById("rr").click();
    await tick(30);
    assert.strictEqual(toasts[1], "⚠️ Research Failed: Script boom");
  }

  // 6 & 7. Ask box conversation_id lifecycle + layout undo shown after session save and cleared after undo
  {
    let askNum = 0;
    const { card, calls, data, subs } = mountIsopod({
      "todo.isopod_notes": [
        { uid: "n1", summary: "Page Settings", description: J({ current: { density: "roomy" }, prev: { density: "compact" } }) },
      ],
    }, (m) => {
      if (m.service === "isopod_assistant") {
        askNum++;
        if (askNum === 1) {
          // Simulate HA updating Page Settings during the ask
          data["todo.isopod_notes"] = [
            { uid: "n1", summary: "Page Settings", description: J({ current: { density: "compact" }, prev: { density: "roomy" } }) },
          ];
          subs["todo.isopod_notes"]({ items: data["todo.isopod_notes"] });
          return { response: { reply: "Made it compact.", done: ["density=compact"], failed: [], conversation_id: "conv-1" } };
        }
        return { response: { reply: `Reply ${askNum}`, done: [], failed: [], conversation_id: `conv-${askNum}` } };
      }
      if (m.service === "page_settings_update") {
        return { response: { ok: true, summary: "Reverted layout" } };
      }
      return { response: { ok: true, summary: "ok" } };
    });
    mounted.push(card);
    await tick(40);
    const r = card.shadowRoot;

    // Hidden on load
    assert.strictEqual(r.getElementById("layoutundo"), null, "Undo hidden on load");

    // First ask: no conversation_id sent
    r.getElementById("asktext").value = "make it compact";
    r.getElementById("askbtn").click();
    await tick(30);
    assert.deepStrictEqual(calls[0].service_data, { text: "make it compact" });
    assert.strictEqual("conversation_id" in calls[0].service_data, false, "First ask omits conversation_id");

    // Layout undo link now visible after session save
    assert.ok(r.getElementById("layoutundo"), "Undo link appears after layout change saved in this session");

    // Second ask: sends conversation_id "conv-1"
    r.getElementById("asktext").value = "and hide money";
    r.getElementById("askbtn").click();
    await tick(30);
    assert.deepStrictEqual(calls[1].service_data, { text: "and hide money", conversation_id: "conv-1" });

    // Close answer panel -> clears conversation_id
    r.getElementById("ansclose").click();
    await tick(15);
    r.getElementById("asktext").value = "new topic";
    r.getElementById("askbtn").click();
    await tick(30);
    assert.deepStrictEqual(calls[2].service_data, { text: "new topic" });
    assert.strictEqual("conversation_id" in calls[2].service_data, false, "After closing answer, conversation_id is omitted");

    // Click layout undo -> calls page_settings_update and hides undo link
    r.getElementById("layoutundo").click();
    await tick(30);
    assert.deepStrictEqual(calls[3].service_data, { page: "isopod", undo: true });
    assert.strictEqual(r.getElementById("layoutundo"), null, "Undo link cleared after undo");
  }

  for (const c of mounted) c.remove();
  console.log("test16 ok");
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
