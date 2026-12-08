const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;
w.eval(fs.readFileSync(path.join(__dirname, "../cards/morning-brief-card.js"), "utf8"));

const J = JSON.stringify;
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

const now = new Date();
const writtenToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 5, 52, 0).toISOString();
const updatedToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 11, 46, 0).toISOString();

const sampleBrief = {
  v: 1,
  written: writtenToday,
  updated: updatedToday,
  shape: "Light morning, two bills to watch and a clear afternoon.",
  categories: ["Household", "Groceries", "Auto"],
  sections: [
    {
      key: "weather",
      title: "Weather",
      lines: [
        { text: "High 72°F (22°C) · clear skies" },
        { id: "done-1", text: "Trash bins out", done: true, actions: [{ kind: "paid", label: "Should Not Show" }] },
      ],
    },
    {
      key: "empty_sec",
      title: "Empty Section",
      lines: [],
    },
    {
      key: "suggestion",
      title: "Suggestions",
      lines: [
        {
          id: "sugg-1",
          text: "Batch errands after 2 pm — saves a second trip",
          actions: [
            { kind: "sugg_yes", label: "Yes" },
            { kind: "sugg_no", label: "Skip" },
          ],
        },
        {
          id: "sugg-2",
          text: "Move water change to Friday (busy Thursday)",
          actions: [
            { kind: "sugg_yes", label: "Yes" },
            { kind: "sugg_no", label: "Skip" },
          ],
        },
      ],
    },
    {
      key: "stale",
      title: "Stale",
      lines: [
        {
          id: "stale-1",
          text: "Call dentist (5 days old)",
          actions: [
            { kind: "stale_keep", label: "Keep" },
            { kind: "stale_tomorrow", label: "Tomorrow" },
            { kind: "stale_delete", label: "Delete" },
          ],
        },
        {
          id: "stale-2",
          text: "Return router – 4 days old",
          actions: [
            { kind: "stale_keep", label: "Keep" },
            { kind: "stale_tomorrow", label: "Tomorrow" },
            { kind: "stale_delete", label: "Delete" },
          ],
        },
        {
          id: "stale-3",
          text: "Old draft <b>x</b> · untouched",
          actions: [
            { kind: "stale_keep", label: "Keep" },
            { kind: "stale_tomorrow", label: "Tomorrow" },
            { kind: "stale_delete", label: "Delete" },
          ],
        },
      ],
    },
    {
      key: "due",
      title: "Due",
      lines: [
        {
          id: "due-1",
          text: "Electric bill $118 — due today",
          flag: "urgent",
          actions: [{ kind: "paid", label: "Mark Paid", value: "118" }],
        },
        {
          id: "due-fail",
          text: "Water bill $45 — triggers mock failure",
          actions: [{ kind: "paid", label: "Mark Paid" }],
        },
        {
          id: "queued-1",
          text: "Internet bill $75 — already queued",
          actions: [{ kind: "paid", label: "Mark Paid" }],
        },
      ],
    },
    {
      key: "ask",
      title: "Ask Me",
      lines: [
        {
          id: "ask-1",
          text: "Amazon $84.12 — auto-categorized as Shopping",
          flag: "warn",
          actions: [
            { kind: "ask_ok", label: "Looks Right" },
            { kind: "recat", label: "Recategorize" },
          ],
        },
        {
          id: "ask-2",
          text: "Trader Joe's $53.40 · Groceries?",
          actions: [
            { kind: "ask_ok", label: "Looks Right", value: "Groceries" },
            { kind: "recat", label: "Recategorize" },
          ],
        },
      ],
    },
  ],
};

const calls = [];
const toasts = [];
w.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));

function makeHass(initialData) {
  const subs = {};
  const hass = {
    connection: {
      subscribeMessage: (cb, msg) => {
        subs[msg.entity_id] = cb;
        setTimeout(() => cb({ items: initialData[msg.entity_id] || [] }), 0);
        return Promise.resolve(() => { delete subs[msg.entity_id]; });
      },
      sendMessagePromise: async (m) => {
        calls.push(m);
        if (m.service_data && m.service_data.ref === "due-fail") {
          return { response: { ok: false, error: "bad ref" } };
        }
        return { response: { ok: true } };
      },
    },
  };
  return {
    hass,
    push: (entityId, items) => { if (subs[entityId]) subs[entityId]({ items }); },
  };
}

async function main() {
  const mainData = {
    "todo.morning_brief": [{ uid: "b1", summary: "Brief", description: J(sampleBrief) }],
    "todo.brief_replies": [
      { uid: "r1", summary: "Internet bill · Mark Paid", status: "needs_action", description: J({ kind: "paid", ref: "queued-1", value: "", ts: writtenToday }) },
      { uid: "r2", summary: "Completed reply", status: "completed", description: J({ kind: "paid", ref: "due-1", value: "", ts: writtenToday }) },
    ],
  };

  const { hass } = makeHass(mainData);
  const card = w.document.createElement("morning-brief-card");
  card.setConfig({});
  w.document.body.appendChild(card);
  card.hass = hass;
  await tick(30);

  const r = card.shadowRoot;

  // 1. Header assertions
  const metaText = txt(r.querySelector(".meta"));
  const shapeText = txt(r.querySelector(".shape"));
  console.log("HEADER:", metaText, "|", shapeText);
  assert.strictEqual(metaText, "Written 5:52 am · updated 11:46 am");
  assert.strictEqual(shapeText, sampleBrief.shape);
  assert.strictEqual(r.querySelector(".stale-banner"), null, "Fresh brief should not show stale banner");

  // 2. Section order (Ask Me, Due, Stale, Suggestions, then Weather; empty section hidden)
  const secTitles = [...r.querySelectorAll(".section-title")].map(txt);
  console.log("SECTIONS:", secTitles.join(" -> "));
  assert.deepStrictEqual(secTitles, ["Ask Me", "Due", "Stale", "Suggestions", "Weather"]);

  // 3. Flag classes
  const ask1El = r.querySelector('[data-line-id="ask-1"]');
  const due1El = r.querySelector('[data-line-id="due-1"]');
  assert.ok(ask1El.classList.contains("warn"), "ask-1 should have warn class");
  assert.ok(due1El.classList.contains("urgent"), "due-1 should have urgent class");
  console.log("FLAGS: ask-1=", ask1El.className, "due-1=", due1El.className);

  // 4. Escaping check: <b>x</b> must be escaped text, never a <b> element
  const stale3El = r.querySelector('[data-line-id="stale-3"]');
  assert.strictEqual(stale3El.querySelector("b"), null, "HTML tags in text must be escaped");
  assert.ok(txt(stale3El).includes("<b>x</b>"), "Escaped literal <b>x</b> must appear in text");
  console.log("ESCAPED:", txt(stale3El.querySelector(".ltext")));

  // 5. Done line and pre-queued line from brief_replies
  const doneEl = r.querySelector('[data-line-id="done-1"]');
  assert.strictEqual(txt(doneEl.querySelector(".chip.done")), "✓ Done");
  assert.strictEqual(doneEl.querySelectorAll("button").length, 0, "Done line must have no buttons");

  const queuedEl = r.querySelector('[data-line-id="queued-1"]');
  assert.strictEqual(txt(queuedEl.querySelector(".chip.queued")), "✓ Queued");
  assert.strictEqual(queuedEl.querySelectorAll("button").length, 0, "Pre-queued line must have no buttons");

  // Helper to assert last call + last toast + queued state
  const expectCall = (expectedData, lineId, shouldQueue = true) => {
    const lastCall = calls[calls.length - 1];
    assert.strictEqual(lastCall.type, "call_service");
    assert.strictEqual(lastCall.domain, "script");
    assert.strictEqual(lastCall.service, "brief_reply");
    assert.strictEqual(lastCall.return_response, true);
    assert.deepStrictEqual({ ...lastCall.service_data }, expectedData);
    const lastToast = toasts[toasts.length - 1];
    assert.strictEqual(lastToast, `✓ Queued: ${expectedData.label}`);
    if (lineId && shouldQueue) {
      const el = r.querySelector(`[data-line-id="${lineId}"]`);
      assert.strictEqual(txt(el.querySelector(".chip.queued")), "✓ Queued", `${lineId} should show ✓ Queued`);
      assert.strictEqual(el.querySelectorAll("button").length, 0, `${lineId} should have no buttons after queueing`);
    }
  };

  // 6. Test recat: open picker -> verify 3 categories -> Cancel -> open again -> pick Groceries
  const callsBeforeRecat = calls.length;
  r.querySelector('[data-line-id="ask-1"] [data-kind="recat"]').click();
  await tick();
  assert.strictEqual(calls.length, callsBeforeRecat, "Clicking recat must not call script immediately");
  const picker1 = r.querySelector('[data-picker-for="ask-1"]');
  assert.ok(picker1, "Recat picker should open under ask-1");
  const catLabels = [...picker1.querySelectorAll(".pick-btn")].map(txt);
  assert.deepStrictEqual(catLabels, ["Household", "Groceries", "Auto"]);
  assert.ok(picker1.querySelector(".cancel-btn"), "Picker must have Cancel button");

  // Click Cancel
  picker1.querySelector(".cancel-btn").click();
  await tick();
  assert.strictEqual(r.querySelector('[data-picker-for="ask-1"]'), null, "Cancel must close picker");
  assert.strictEqual(calls.length, callsBeforeRecat, "Cancel must not send a call");

  // Re-open recat and choose Groceries
  r.querySelector('[data-line-id="ask-1"] [data-kind="recat"]').click();
  await tick();
  const groceriesBtn = [...r.querySelectorAll('[data-picker-for="ask-1"] .pick-btn')].find((b) => txt(b) === "Groceries");
  assert.ok(groceriesBtn, "Groceries button should exist");
  groceriesBtn.click();
  await tick();
  expectCall({ kind: "recat", ref: "ask-1", value: "Groceries", label: "Amazon $84.12 → Groceries" }, "ask-1");

  // 7. Test ask_ok
  r.querySelector('[data-line-id="ask-2"] [data-kind="ask_ok"]').click();
  await tick();
  expectCall({ kind: "ask_ok", ref: "ask-2", value: "Groceries", label: "Trader Joe's $53.40 · Looks Right" }, "ask-2");

  // 8. Test paid (success)
  r.querySelector('[data-line-id="due-1"] [data-kind="paid"]').click();
  await tick();
  expectCall({ kind: "paid", ref: "due-1", value: "118", label: "Electric bill $118 · Mark Paid" }, "due-1");

  // 9. Test paid (failure -> ok:false error:"bad ref")
  const toastsBeforeFail = toasts.length;
  r.querySelector('[data-line-id="due-fail"] [data-kind="paid"]').click();
  await tick();
  assert.strictEqual(toasts.length, toastsBeforeFail + 1, "Failure must fire a toast");
  assert.strictEqual(toasts[toasts.length - 1], "⚠️ Couldn't queue that: bad ref");
  const failEl = r.querySelector('[data-line-id="due-fail"]');
  assert.strictEqual(failEl.querySelector(".chip.queued"), null, "Failed tap must not switch to Queued");
  assert.strictEqual(failEl.querySelectorAll("button").length, 1, "Failed tap should keep button enabled for retry");

  // 10. Test stale_keep, stale_tomorrow, stale_delete
  r.querySelector('[data-line-id="stale-1"] [data-kind="stale_keep"]').click();
  await tick();
  expectCall({ kind: "stale_keep", ref: "stale-1", value: "", label: "Call dentist · Keep" }, "stale-1");

  r.querySelector('[data-line-id="stale-2"] [data-kind="stale_tomorrow"]').click();
  await tick();
  expectCall({ kind: "stale_tomorrow", ref: "stale-2", value: "", label: "Return router · Tomorrow" }, "stale-2");

  r.querySelector('[data-line-id="stale-3"] [data-kind="stale_delete"]').click();
  await tick();
  expectCall({ kind: "stale_delete", ref: "stale-3", value: "", label: "Old draft <b>x</b> · Delete" }, "stale-3");

  // 11. Test sugg_yes and sugg_no
  r.querySelector('[data-line-id="sugg-1"] [data-kind="sugg_yes"]').click();
  await tick();
  expectCall({ kind: "sugg_yes", ref: "sugg-1", value: "", label: "Batch errands after 2 pm · Yes" }, "sugg-1");

  r.querySelector('[data-line-id="sugg-2"] [data-kind="sugg_no"]').click();
  await tick();
  expectCall({ kind: "sugg_no", ref: "sugg-2", value: "", label: "Move water change to Friday · Skip" }, "sugg-2");

  // 12. Note box: empty send -> toast and no call
  const callsBeforeEmpty = calls.length;
  const toastsBeforeEmpty = toasts.length;
  r.getElementById("note-send").click();
  await tick();
  assert.strictEqual(calls.length, callsBeforeEmpty, "Empty note must not send a call");
  assert.strictEqual(toasts.length, toastsBeforeEmpty + 1, "Empty note must show toast");
  assert.strictEqual(toasts[toasts.length - 1], "Type something first");

  // Note box: typed text via Send button
  r.getElementById("note-input").value = "  Dentist moved to 3 pm  ";
  r.getElementById("note-send").click();
  await tick();
  expectCall({ kind: "note", ref: "", value: "Dentist moved to 3 pm", label: "Dentist moved to 3 pm" }, null, false);
  assert.strictEqual(r.getElementById("note-input").value, "", "Note input must clear on success");

  // Note box: typed text via Enter key
  const input2 = r.getElementById("note-input");
  input2.value = "Pick up milk on the way home";
  input2.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  await tick();
  expectCall({ kind: "note", ref: "", value: "Pick up milk on the way home", label: "Pick up milk on the way home" }, null, false);
  assert.strictEqual(r.getElementById("note-input").value, "", "Note input must clear after Enter send");

  // 13. Second card instance: stale banner checks (yesterday, null, now) + missing Brief item
  const yesterdayIso = new Date(Date.now() - 30 * 3600 * 1000).toISOString();
  const { hass: hass2, push: push2 } = makeHass({
    "todo.morning_brief": [
      { uid: "b2", summary: "Brief", description: J({ v: 1, written: yesterdayIso, shape: "Yesterday brief", categories: [], sections: [] }) },
    ],
    "todo.brief_replies": [],
  });
  const card2 = w.document.createElement("morning-brief-card");
  card2.setConfig({});
  w.document.body.appendChild(card2);
  card2.hass = hass2;
  await tick(30);

  const r2 = card2.shadowRoot;
  let banner = r2.querySelector(".stale-banner");
  assert.ok(banner, "Yesterday brief must show stale banner");
  assert.ok(txt(banner).includes("The Morning Brief Didn't Run Today"));
  assert.ok(txt(banner).includes("Last written "), "Yesterday banner should show Last written");
  console.log("STALE (yesterday):", txt(banner));

  // written: null -> banner shown with "It has never run."
  push2("todo.morning_brief", [
    { uid: "b2", summary: "Brief", description: J({ v: 1, written: null, shape: "", categories: [], sections: [] }) },
  ]);
  await tick();
  banner = r2.querySelector(".stale-banner");
  assert.ok(banner, "written:null must show stale banner");
  assert.ok(txt(banner).includes("The Morning Brief Didn't Run Today"));
  assert.ok(txt(banner).includes("It has never run."));
  console.log("STALE (null):", txt(banner));

  // written: now -> no banner
  push2("todo.morning_brief", [
    { uid: "b2", summary: "Brief", description: J({ v: 1, written: new Date().toISOString(), shape: "Fresh brief", categories: [], sections: [] }) },
  ]);
  await tick();
  assert.strictEqual(r2.querySelector(".stale-banner"), null, "written:now must not show stale banner");
  console.log("FRESH (now): no banner");

  // Missing "Brief" item -> "No brief yet." and no errors
  push2("todo.morning_brief", [{ uid: "other", summary: "Something Else", description: "{}" }]);
  await tick();
  assert.strictEqual(txt(r2.querySelector("ha-card")), "No brief yet.");
  console.log("MISSING:", txt(r2.querySelector("ha-card")));

  // Bad JSON -> "No brief yet." and no errors
  push2("todo.morning_brief", [{ uid: "b2", summary: "Brief", description: "{not valid json" }]);
  await tick();
  assert.strictEqual(txt(r2.querySelector("ha-card")), "No brief yet.");

  console.log("TOTAL CALLS:", calls.length, "TOTAL TOASTS:", toasts.length);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
