// Task Help section (key "taskhelp"): renders right after "Added to Todoist"; offer lines
// send task_yes / task_no through script.brief_reply with a toast; info lines have no buttons.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;
w.eval(fs.readFileSync(path.join(__dirname, "../cards/morning-brief-card.js"), "utf8"));

const J = JSON.stringify;
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const calls = [];
const toasts = [];
w.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));

const brief = {
  v: 1,
  written: new Date().toISOString(),
  shape: "Quiet day.",
  categories: [],
  sections: [
    { key: "today", title: "Today", lines: [{ text: "9:00 am Standup" }] },
    { key: "added", title: "Added to Todoist", lines: [{ text: "Pay water bill" }] },
    {
      key: "taskhelp",
      title: "Task Help",
      lines: [
        { text: "Call dentist – Desert Smiles, 480-555-0142, open 8–5 today." },
        {
          id: "9001",
          text: "Order cat food – I can compare Chewy and Amazon prices. Want me to?",
          actions: [{ kind: "task_yes", label: "Do It" }, { kind: "task_no", label: "No" }],
        },
        {
          id: "9002",
          text: "Plan the party – I can draft a guest list. Want me to?",
          actions: [{ kind: "task_yes", label: "Do It" }, { kind: "task_no", label: "No" }],
        },
      ],
    },
    { key: "heads", title: "Heads up", lines: [{ text: "Rain tomorrow" }] },
  ],
};

const data = {
  "todo.morning_brief": [{ uid: "b", summary: "Brief", description: J(brief) }],
  "todo.brief_replies": [],
};
const subs = {};
const hass = {
  states: {},
  connection: {
    subscribeMessage: (cb, msg) => {
      subs[msg.entity_id] = cb;
      setTimeout(() => cb({ items: data[msg.entity_id] || [] }), 0);
      return Promise.resolve(() => {});
    },
    sendMessagePromise: async (m) => { calls.push(m); return { response: { ok: true } }; },
  },
};

(async () => {
  const card = w.document.createElement("morning-brief-card");
  card.setConfig({ stale_after: "00:00" });
  w.document.body.appendChild(card);
  card.hass = hass;
  await tick(80);
  const r = card.shadowRoot;

  // Order: Task Help directly after Added to Todoist.
  const ids = [...r.querySelectorAll("[data-tile]")].map((e) => e.getAttribute("data-tile"));
  const ia = ids.indexOf("sec-added");
  assert(ia >= 0, "Added to Todoist tile present");
  assert.strictEqual(ids[ia + 1], "sec-taskhelp", "Task Help follows Added to Todoist");
  const tile = r.querySelector('[data-tile="sec-taskhelp"]');
  assert(/Task Help/.test(tile.textContent), "title shown");
  assert(tile.classList.contains("open"), "a tile with open offers starts open");

  // Info line: no id, no buttons. Offer lines: both buttons.
  const lines = [...tile.querySelectorAll(".line")];
  assert.strictEqual(lines.length, 3);
  assert.strictEqual(lines[0].querySelectorAll("button.act").length, 0, "info line has no buttons");
  const offer = r.querySelector('[data-line-id="9001"]');
  assert.deepStrictEqual([...offer.querySelectorAll("button.act")].map((b) => b.textContent), ["Do It", "No"]);
  assert(/2 To Answer/.test(r.querySelector(".answer-badge").textContent), "offers count as open answers");

  // Do It -> brief_reply task_yes with the Todoist task id as ref, and a toast.
  offer.querySelector('[data-kind="task_yes"]').click();
  await tick();
  let sd = calls[calls.length - 1].service_data;
  assert.strictEqual(calls[calls.length - 1].service, "brief_reply");
  assert.deepStrictEqual({ kind: sd.kind, ref: sd.ref, value: sd.value }, { kind: "task_yes", ref: "9001", value: "" });
  assert(/Do It$/.test(sd.label), "label ends with the button label");
  assert(toasts.some((t) => /Queued/.test(t) && /Do It/.test(t)), "toast confirms Do It");

  // No -> brief_reply task_no, and a toast.
  r.querySelector('[data-line-id="9002"] [data-kind="task_no"]').click();
  await tick();
  sd = calls[calls.length - 1].service_data;
  assert.deepStrictEqual({ kind: sd.kind, ref: sd.ref }, { kind: "task_no", ref: "9002" });
  assert(toasts.some((t) => /Queued/.test(t) && /No$/.test(t)), "toast confirms No");

  // Once the reply is in todo.brief_replies the line shows Queued and its buttons go.
  subs["todo.brief_replies"]({ items: [{ uid: "r1", summary: "x", status: "needs_action", description: J({ kind: "task_yes", ref: "9001", value: "", ts: new Date().toISOString() }) }] });
  await tick();
  const q = card.shadowRoot.querySelector('[data-line-id="9001"]');
  assert(/Queued/.test(q.textContent), "queued marker shown");
  assert.strictEqual(q.querySelectorAll("button.act").length, 0, "buttons hidden once queued");

  console.log("test45 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
