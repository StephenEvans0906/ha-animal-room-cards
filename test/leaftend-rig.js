// Shared seed for the Tending Round tests (test5800-test5839, Dec 30 2026): four bins on Thursday Dec 24 2026 with misting,
// protein, calcium and top-up due on some, two racks, a problem; the app boot from d9leaf.js. Not a test itself.
const D = require("./d9leaf.js");
const LISTS = { tanks: [
  { summary: "Zebra", d: { id: "zebra", count: 40, added: "2026-11-01", last_care: "2026-12-14", protein: "2026-12-01", calcium: "2026-12-20", topup: "2026-11-20", rack: "Rack 2" } },
  { summary: "Duck", d: { id: "duck", count: 12, added: "2026-11-01", last_care: "2026-12-10", protein: "2026-12-20", calcium: "2026-11-01", topup: "2026-12-20", rack: "Rack 10" } },
  { summary: "Cow", status: "completed", d: { id: "cow", count: 12, added: "2026-11-01", last_care: "2026-12-22", protein: "2026-12-20", calcium: "2026-12-20", topup: "2026-12-20", rack: "Rack 2" } },
  { summary: "Orange", d: { id: "orange", count: 30, added: "2026-11-01", last_care: "2026-12-12", protein: "2026-12-21", calcium: "2026-12-21", topup: "2026-12-21", problem: "Dec 20: mites" } },
] };
async function app(opts = {}) {
  const a = await D.app({ files: D.filesOf(LISTS), freeColonies: 99, ...opts });
  a.w.__isoTapGuardMs = 0; await D.tick(200);
  a.logOf = (bin) => a.logs().filter((x) => x.d.species === bin && x.d.type === "event").map((x) => x.d);
  return a;
}
module.exports = { ...D, app, LISTS };
