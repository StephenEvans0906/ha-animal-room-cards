// Yesterday's Purchases rows (optional ✏️ recategorize) must not count toward "<n> to answer".
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;
w.eval(fs.readFileSync(path.join(__dirname, "../cards/morning-brief-card.js"), "utf8"));
const now = new Date();
const brief = { v: 1, written: now.toISOString(), shape: "Quiet day.", categories: ["Groceries", "Household"],
  sections: [
    { key: "money", title: "Money", lines: [{ text: "Spent $50 yesterday." }, { text: "Corner Mart $12.40 – Household", id: "m1", actions: [{ kind: "recat", label: "Recategorize" }] }] },
    { key: "purchases", title: "Purchases", lines: [{ text: "Sample Grocer $37.60 – Groceries", id: "p1", actions: [{ kind: "recat", label: "Recategorize" }] }] }] };
const items = { "todo.morning_brief": [{ uid: "b", summary: "Brief", status: "needs_action", description: JSON.stringify(brief) }], "todo.brief_replies": [] };
const hass = { states: {}, user: { name: "Test" }, connection: {
  subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: items[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); },
  sendMessagePromise: async () => ({ response: { ok: true } }) } };
const c = w.document.createElement("morning-brief-card"); c.setConfig({}); w.document.body.appendChild(c); c.hass = hass;
setTimeout(() => {
  const txt = c.shadowRoot.textContent.replace(/\s+/g, " ");
  assert.ok(!/\d+ to answer/.test(txt), "purchase rows must not create a 'to answer' badge: " + txt.slice(0, 200));
  assert.ok(/All answered/.test(txt), "with only purchase rows open, the banner says All answered");
  assert.ok(/Yesterday's Purchases/.test(txt), "purchases list still renders");
  // A real Ask Me question still counts.
  brief.sections.push({ key: "ask", title: "Ask Me", lines: [{ text: "Was this a gift?", id: "a1", actions: [{ kind: "ask_ok", label: "Yes" }] }] });
  items["todo.morning_brief"][0].description = JSON.stringify(brief);
  c._subs = null; c.disconnectedCallback && c.disconnectedCallback(); c.connectedCallback && c.connectedCallback();
  setTimeout(() => {
    const t2 = c.shadowRoot.textContent.replace(/\s+/g, " ");
    assert.ok(/1 to answer/.test(t2), "an Ask Me question still counts: " + t2.slice(0, 200));
    console.log("purchases badge ok");
    c.remove();
  }, 50);
}, 50);
