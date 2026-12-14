// Morning Brief card: live assignments Due tile, check-off buttons & toasts,
// For Claude lines & hero count, and run-status indicators.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;

// Fixed fake clock: Thu Dec 10, 2026 10:00:00 local time.
const RealDate = w.Date;
let mockNowMs = new RealDate(2026, 11, 10, 10, 0, 0).getTime();
class MockDate extends RealDate {
  constructor(...args) {
    if (args.length === 0) super(mockNowMs);
    else super(...args);
  }
  static now() { return mockNowMs; }
}
w.Date = MockDate;

w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/morning-brief-card.js"), "utf8"));

const J = JSON.stringify;
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const tick = (ms = 25) => new Promise((r) => setTimeout(r, ms));

function mountCard(config, { brief, reptiles = [], packages = [], school = [], forClaude = [], assignments = [], states = {}, callService = null }) {
  const subs = {};
  const data = {
    [config.brief_entity || "todo.morning_brief"]: brief ? [{ uid: "b1", summary: "Brief", status: "needs_action", description: J(brief) }] : [],
    [config.replies_entity || "todo.brief_replies"]: [],
    [config.reptiles_list || "todo.reptiles"]: reptiles,
    [config.packages || "todo.packages"]: packages,
    [config.kids_school || "todo.kids_school"]: school,
    [config.for_claude || "todo.for_claude"]: forClaude,
  };
  if (config.assignments) {
    data[config.assignments] = assignments;
  }
  const toasts = [];
  const hass = {
    states,
    user: { name: "Test" },
    callService: callService || (async () => ({ response: { lines: {} } })),
    connection: {
      subscribeMessage: (cb, msg) => {
        subs[msg.entity_id] = cb;
        setTimeout(() => cb({ items: data[msg.entity_id] || [] }), 0);
        return Promise.resolve(() => { delete subs[msg.entity_id]; });
      },
      sendMessagePromise: async () => ({ response: { ok: true } }),
    },
  };
  const card = w.document.createElement("morning-brief-card");
  card.addEventListener("hass-notification", (e) => {
    toasts.push(e && e.detail ? e.detail.message : "");
  });
  card.setConfig(config);
  w.document.body.appendChild(card);
  card.hass = hass;
  return { card, subs, hass, toasts };
}

async function run() {
  const todayWritten = new RealDate(2026, 11, 10, 6, 40, 0).toISOString();
  const yesterdayWritten = new RealDate(2026, 11, 9, 5, 50, 0).toISOString();

  // (1) & (2) Live assignments Due tile: sorting, flags, labels, course tag, +N Later,
  // completed hidden, and button.chk check-off success & error handling.
  {
    mockNowMs = new RealDate(2026, 11, 10, 10, 0, 0).getTime();
    const serviceCalls = [];
    let failTodoUpdate = false;
    const { card, toasts } = mountCard(
      { assignments: "todo.school_assignments" },
      {
        assignments: [
          { uid: "a-later2", summary: "Final Paper (ENG102)", status: "needs_action", due: "2026-12-22" },
          { uid: "a-soon", summary: "Lab Report (BIO101)", status: "needs_action", due: "2026-12-14" },
          { uid: "a-done", summary: "Already Submitted (PSY230)", status: "completed", due: "2026-12-10" },
          { uid: "a-today", summary: "Chapter 5 Quiz (PSY230)", status: "needs_action", due: "2026-12-10" },
          { uid: "a-later1", summary: "Group Project", status: "needs_action", due: "2026-12-18" },
          { uid: "a-overdue", summary: "Discussion Post", status: "needs_action", due: "2026-12-08" },
        ],
        callService: async (domain, service, data, target) => {
          if (domain === "script" && service === "animal_room_status") {
            return { response: { lines: {} } };
          }
          serviceCalls.push({ domain, service, data, target });
          if (failTodoUpdate) throw new Error("network down");
          return {};
        },
        brief: {
          v: 1,
          written: todayWritten,
          shape: "Assignments check.",
          sections: [
            { key: "due", title: "Due", lines: [{ text: "Old brief due item" }] },
          ],
        },
      }
    );
    await tick(40);
    const r = card.shadowRoot;
    const dueTile = r.querySelector('[data-tile="due"]');
    assert.ok(dueTile, "Due tile renders when assignments load");
    const dueTxt = txt(dueTile);

    // Completed & >7 days items not listed directly; >7 days counted in "+2 Later"
    assert.ok(!dueTxt.includes("Already Submitted"), "Completed item is not listed");
    assert.ok(!dueTxt.includes("Final Paper"), "Item >7 days out is not listed");
    assert.ok(!dueTxt.includes("Group Project"), "Item 8 days out is not listed");
    assert.ok(dueTxt.includes("+2 Later"), "Items >7 days out counted in +2 Later: " + dueTxt);

    const rows = [...dueTile.querySelectorAll(".due-line")];
    assert.strictEqual(rows.length, 3, "Three open items within 7 days listed in sorted order");

    // Row 0: overdue (before today) -> class urgent, label contains "Overdue"
    assert.ok(rows[0].classList.contains("urgent"), "Overdue row has class urgent");
    assert.ok(!rows[0].classList.contains("warn"), "Overdue row does not have class warn");
    assert.ok(txt(rows[0].querySelector(".due-lbl")).includes("Overdue"), "Overdue label contains Overdue");
    assert.ok(txt(rows[0].querySelector(".ltext")).includes("Discussion Post"), "Overdue row is sorted first");

    // Row 1: due today -> class warn, label "Due", trailing (PSY230) in .due-tag and not in .ltext
    assert.ok(rows[1].classList.contains("warn"), "Today row has class warn");
    assert.ok(!rows[1].classList.contains("urgent"), "Today row does not have class urgent");
    assert.strictEqual(txt(rows[1].querySelector(".due-lbl")), "Due", "Today label is Due");
    assert.ok(txt(rows[1].querySelector(".ltext")).includes("Chapter 5 Quiz"), "Today row text has summary");
    assert.ok(!txt(rows[1].querySelector(".ltext")).includes("PSY230"), "Course tag stripped from row text");
    assert.strictEqual(txt(rows[1].querySelector(".due-tag")), "PSY230", "Course tag rendered in .due-tag");

    // Row 2: later within 7 days -> plain with short date
    assert.ok(!rows[2].classList.contains("urgent") && !rows[2].classList.contains("warn"), "Future within-7-days row is plain");
    assert.strictEqual(txt(rows[2].querySelector(".due-lbl")), "Mon 12/14", "Future row shows short date");
    assert.ok(txt(rows[2].querySelector(".ltext")).includes("Lab Report"), "Future row sorted third");
    assert.ok(!txt(rows[2].querySelector(".ltext")).includes("BIO101"), "BIO101 tag stripped from row text");
    assert.strictEqual(txt(rows[2].querySelector(".due-tag")), "BIO101", "BIO101 rendered in .due-tag");

    // (2a) Click button.chk on today's row -> callService & "Checked Off: <summary>" toast
    rows[1].querySelector("button.chk").click();
    await tick(30);
    assert.strictEqual(serviceCalls.length, 1, "callService invoked once on check-off");
    assert.strictEqual(serviceCalls[0].domain, "todo");
    assert.strictEqual(serviceCalls[0].service, "update_item");
    assert.deepEqual(serviceCalls[0].data, { item: "a-today", status: "completed" });
    assert.deepEqual(serviceCalls[0].target, { entity_id: "todo.school_assignments" });
    assert.strictEqual(toasts[toasts.length - 1], "Checked Off: Chapter 5 Quiz (PSY230)", "Success toast fired");
    assert.ok(!txt(r.querySelector('[data-tile="due"]')).includes("Chapter 5 Quiz"), "Checked-off row removed");

    // (2b) When callService rejects -> toast starts with "Couldn't Check Off:" and row stays
    failTodoUpdate = true;
    const remainingRows = [...r.querySelectorAll('[data-tile="due"] .due-line')];
    const labRow = remainingRows.find((el) => txt(el).includes("Lab Report"));
    assert.ok(labRow, "Lab Report row present before failed check-off");
    labRow.querySelector("button.chk").click();
    await tick(30);
    assert.ok(toasts[toasts.length - 1].startsWith("Couldn't Check Off:"), "Failure toast starts with Couldn't Check Off: " + toasts[toasts.length - 1]);
    assert.ok(txt(r.querySelector('[data-tile="due"]')).includes("Lab Report"), "Row remains after callService rejection");

    card.remove();
  }

  // (3) Without `assignments` in config, there is no `button.chk` inside [data-tile="due"].
  {
    mockNowMs = new RealDate(2026, 11, 10, 10, 0, 0).getTime();
    const { card } = mountCard({}, {
      brief: {
        v: 1,
        written: todayWritten,
        shape: "No assignments config.",
        sections: [
          { key: "due", title: "Due", lines: [{ text: "Pay electric bill" }] },
        ],
      },
    });
    await tick(40);
    const dueTile = card.shadowRoot.querySelector('[data-tile="due"]');
    assert.ok(dueTile, "Brief Due tile still renders without assignments config");
    assert.strictEqual(dueTile.querySelector("button.chk"), null, "No button.chk inside [data-tile='due'] without assignments config");
    card.remove();
  }

  // (4) For Claude: two open items and no other needs lines -> two "For Claude:" lines,
  // each with button.chk, and hero headline says "1 Thing Needs You".
  {
    mockNowMs = new RealDate(2026, 11, 10, 10, 0, 0).getTime();
    const { card } = mountCard({}, {
      forClaude: [
        { uid: "fc1", summary: "Check watering schedule", status: "needs_action" },
        { uid: "fc2", summary: "Review monthly budget", status: "needs_action" },
        { uid: "fc3", summary: "Already handled", status: "completed" },
      ],
      brief: {
        v: 1,
        written: todayWritten,
        shape: "For Claude check.",
        sections: [
          { key: "today", title: "Today", lines: [{ text: "10:00 am — Standup" }] },
        ],
      },
    });
    await tick(40);
    const r = card.shadowRoot;
    const needsTile = r.querySelector('[data-tile="needs"]');
    assert.ok(needsTile, "Needs You tile renders for open For Claude items");
    const claudeLines = [...needsTile.querySelectorAll(".line")].filter((el) =>
      txt(el.querySelector(".ltext")).startsWith("For Claude:")
    );
    assert.strictEqual(claudeLines.length, 2, "Two lines starting with 'For Claude:' rendered");
    for (const line of claudeLines) {
      assert.strictEqual(line.querySelector("button.chk"), null, "For Claude lines have no check button");
    }
    assert.strictEqual(txt(r.querySelector(".banner-headline")), "1 Thing Needs You", "Hero headline says '1 Thing Needs You'");
    card.remove();
  }

  // (5) config `status: {published: "input_datetime.p", text: "input_text.s"}` with mocked time:
  // published today + "All steps ran" -> .run-status.status-good containing "Updated";
  // "Issues: x" -> .status-warn containing "With Issues";
  // published yesterday & now 5:00 AM -> .status-info;
  // published yesterday & now 9:00 AM -> .status-bad;
  // and no .stale-banner when status is configured.
  {
    const statusConfig = { status: { published: "input_datetime.p", text: "input_text.s" } };

    // (5a) Published today + "All steps ran"
    mockNowMs = new RealDate(2026, 11, 10, 10, 0, 0).getTime();
    const { card, hass } = mountCard(statusConfig, {
      states: {
        "input_datetime.p": { state: "2026-12-10 05:50:00" },
        "input_text.s": { state: "All steps ran" },
      },
      brief: { v: 1, written: todayWritten, shape: "Status check.", sections: [] },
    });
    await tick(40);
    const r = card.shadowRoot;
    const goodEl = r.querySelector(".run-status.status-good");
    assert.ok(goodEl, "Published today + 'All steps ran' renders .run-status.status-good");
    assert.ok(txt(goodEl).includes("Updated"), "Good status contains 'Updated': " + txt(goodEl));
    assert.strictEqual(r.querySelector(".stale-banner"), null, "No .stale-banner when status is configured");

    // (5b) Published today + "Issues: x"
    hass.states = {
      ...hass.states,
      "input_text.s": { state: "Issues: x" },
    };
    card.hass = { ...hass };
    await tick(25);
    const warnEl = r.querySelector(".run-status.status-warn");
    assert.ok(warnEl, "'Issues: x' renders .run-status.status-warn");
    assert.ok(txt(warnEl).includes("With Issues"), "Warn status contains 'With Issues': " + txt(warnEl));
    assert.strictEqual(r.querySelector(".stale-banner"), null, "No .stale-banner on issues status");
    card.remove();

    // (5c) Published yesterday & now 5:00 AM -> .status-info
    mockNowMs = new RealDate(2026, 11, 10, 5, 0, 0).getTime();
    const early = mountCard(statusConfig, {
      states: {
        "input_datetime.p": { state: "2026-12-09 05:50:00" },
        "input_text.s": { state: "All steps ran" },
      },
      brief: { v: 1, written: yesterdayWritten, shape: "Early morning.", sections: [] },
    });
    await tick(40);
    assert.ok(early.card.shadowRoot.querySelector(".run-status.status-info"), "Yesterday + 5:00 AM renders .status-info");
    assert.strictEqual(early.card.shadowRoot.querySelector(".stale-banner"), null, "No .stale-banner at 5:00 AM when status is configured");

    // (5d) Published yesterday & now 9:00 AM -> .status-bad (and still no .stale-banner even though brief.written is stale)
    mockNowMs = new RealDate(2026, 11, 10, 9, 0, 0).getTime();
    early.card.hass = { ...early.hass };
    await tick(25);
    assert.ok(early.card.shadowRoot.querySelector(".run-status.status-bad"), "Yesterday + 9:00 AM renders .status-bad");
    assert.strictEqual(early.card.shadowRoot.querySelector(".stale-banner"), null, "No .stale-banner at 9:00 AM when status is configured");
    early.card.remove();
  }

  console.log("test27 passed");
}

run().catch((e) => { console.error(e); process.exit(1); });
