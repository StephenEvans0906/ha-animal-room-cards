// Home card, daybars: min_stay (minutes) leaves out stays that are only passing by.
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
const localSec = (y, m, d, hh, mm = 0) =>
  Math.floor(new w.Date(y, m - 1, d, hh, mm, 0).getTime() / 1000);

function makeConn() {
  const subs = [];
  const connection = {
    subscribeMessage(cb, msg) {
      const rec = { cb, msg };
      subs.push(rec);
      return Promise.resolve(() => {});
    },
    addEventListener() {},
    removeEventListener() {},
  };
  return { connection, subs };
}

(async () => {
  try {
    const Ctor = w.customElements.get("home-card");
    const start = new w.Date(2026, 11, 11).getTime();
    const min = 60000;
    const at = (d, hh, mm) => localSec(2026, 12, d, hh, mm);
    const run = (list, m) => [...Ctor.dayHours(list, ["Work"], start, DEC13_NOON, m)].map((h) => Math.round(h * 60));

    const pass = [{ s: "Work", lu: at(11, 20, 15) }, { s: "Away", lu: at(11, 20, 17) }];
    assert.deepStrictEqual(run(pass), [2, 0, 0], "without a minimum everything counts, as before");
    assert.deepStrictEqual(run(pass, 10 * min), [0, 0, 0], "a 2 minute pass does not count");

    const edge = (m) => [{ s: "Work", lu: at(12, 9, 0) }, { s: "Away", lu: at(12, 9, m) }];
    assert.deepStrictEqual(run(edge(9), 10 * min), [0, 0, 0], "9 minutes does not count");
    assert.deepStrictEqual(run(edge(10), 10 * min), [0, 10, 0], "10 minutes counts in full");

    // Reported again every few minutes: one long stay
    const again = [0, 5, 10, 15].map((m) => ({ s: "Work", lu: at(12, 9, m) })).concat({ s: "Away", lu: at(12, 9, 20) });
    assert.deepStrictEqual(run(again, 10 * min), [0, 20, 0], "repeats are one stay");
    assert.deepStrictEqual(run(again), [0, 20, 0], "repeats add up the same without a minimum");

    // Over midnight: judged as one stay, split over both days
    const night = [{ s: "Work", lu: at(11, 23, 54) }, { s: "Away", lu: at(12, 0, 6) }];
    assert.deepStrictEqual(run(night, 10 * min), [6, 6, 0], "a stay over midnight is not cut in two short ones");

    // Still there: counts once 10 minutes have passed
    assert.deepStrictEqual(run([{ s: "Work", lu: at(13, 11, 55) }], 10 * min), [0, 0, 0]);
    assert.deepStrictEqual(run([{ s: "Work", lu: at(13, 11, 45) }], 10 * min), [0, 0, 15]);

    // The section option reaches the chart
    const bars = async (extra) => {
      const card = w.document.createElement("home-card");
      card.setConfig({ sections: [{ type: "daybars", title: "Hours", entity: "person.alex", states: ["Work"], days: 3, ...extra }] });
      w.document.body.appendChild(card);
      const list = [...pass, { s: "Work", lu: at(12, 8, 0) }, { s: "Away", lu: at(12, 16, 0) }];
      card.hass = { user: { id: "u1" }, states: {}, callWS: () => Promise.resolve({ "person.alex": list }), connection: makeConn().connection };
      await waitRender();
      const z = [...card.shadowRoot.querySelectorAll("rect.daybar-bar")].map((b) => b.classList.contains("daybar-zero"));
      card.remove();
      return z;
    };
    assert.deepStrictEqual(await bars({}), [false, false, true], "no option: as before");
    assert.deepStrictEqual(await bars({ min_stay: 10 }), [true, false, true], "min_stay: the pass leaves an empty day");
    console.log("test1609 ok");
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
})();
