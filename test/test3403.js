// R8 findings 20 and 22 (Leaflitter parts). isoLog (script.isopod_log's copy; the live YAML:
// docs/playbook/ha-prompt-2026-12-27-r8-leaflitter.md) refuses a What, Buyer, Seller or Platform over 200 characters, as the
// forms cap What and Buyer; exactly 200 is stored whole. A schedule (every[k]) is read with Edit Bin's 3,650-day cap: text
// past it ("100000 days", "999 months") is no value of its own and the default applies, as Restore leaves it out; a part day
// ("0.4") is daily, never a silent no schedule; "1 year" reads 365 as Corkbark's readDays does. From r8L-hunt.js 7 and 8.
const { app, check, done } = require("./r6leaf.js");
(async () => {
  const a = await app({ freeColonies: 99 });
  const L = a.w.IsopodLogic;
  const bin = { description: JSON.stringify({ id: "b1", added: "2026-12-01", count: 40 }), status: "needs_action" };
  const log = (input, b = bin) => L.isoLog(b, input, { today: "2026-12-24", now: Date.UTC(2026, 11, 24, 17) });
  const long = (c, n = 201) => c.repeat(n);
  const cases = [
    [{ species: "Dairy Cow", event: "Sold", quantity: "1", price: "5", buyer: long("B") }, "Buyer Can Be At Most 200 Characters"],
    [{ species: "Dairy Cow", event: "Sold", quantity: "1", price: "5", platform: long("P") }, "Platform Can Be At Most 200 Characters"],
    [{ event: "Bought", price: "5", seller: long("S") }, "Seller Can Be At Most 200 Characters", null],
    [{ species: "Dairy Cow", event: "Protein", what: long("W") }, "What Can Be At Most 200 Characters"],
    [{ event: "Sold", price: "5", what: long("W", 5000) }, "What Can Be At Most 200 Characters", null],
  ];
  for (const [input, err, b] of cases) { const r = log(input, b === null ? null : bin); check(!r.ok && r.error === err, `${input.event} → ${r.ok ? "ok" : r.error}`); }
  const ok = log({ species: "Dairy Cow", event: "Protein", what: long("W", 200) });
  check(ok.ok && ok.entry.what.length === 200, `exactly 200 is stored whole: ${ok.ok ? ok.entry.what.length : ok.error}`);
  const ev = (v) => L.everyOf({ every: { mist: v } }, "mist");
  for (const [v, n] of [["100000 days", null], ["999 months", null], [99999, null], ["3650", 3650], ["0.4", 1], [0.4, 1], ["2.5", 3], ["1.5 weeks", 11], ["0", 0], [0, 0], ["1 year", 365], ["2 yrs", 730], ["yearly", 365], ["11 years", null], ["14 days", 14]]) check(ev(v) === n, `every "${v}" reads ${n}: ${ev(v)}`);
  check(L.schedEvery({ every: { mist: "100000 days" } }, "mist") === 7, "past the cap the default applies (mist 7)");
  check(L.restoreJunk("tanks", { every: { mist: "100000 days" } }, "2026-12-24").some((x) => x.k === "every.mist"), "Restore still names a schedule past 3,650");
  check(!L.restoreJunk("tanks", { every: { mist: "1 year" } }, "2026-12-24").length, "a 1 year schedule is one Restore keeps");
  done("test3403");
})();
