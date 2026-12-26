// Pet Sitter Sheet in Siphon (app/www/sitter-siphon.js): the adapter on the card's own computed tanks, in the real app
// (jsdom). A tank's own schedule across trip dates (Feed Every 2 Days + a Sunday fast day + the last feed logged), the
// newest feed entry's amount, the temperature target in °F; a tank with no feeding schedule but animals (the care guide's
// usual, labeled), an empty tank with nothing set (Feeding Not Set Up); full vs sparse contents; archived and planned
// tanks left out; the PDF (starts %PDF, Creator Siphon, the tank's name in it) and Copy As Text.
const assert = require("assert");
const { boot, tick } = require("./app-boot");

(async () => {
  const h = await boot({ extra: ["cards/journal.js", "app/www/sitter.js", "app/www/sitter-siphon.js"] }); // Sun Dec 20 2026
  const { w } = h;
  const same = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m); // (arrays from jsdom's realm)
  const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
  const tank = (name, changes) => h.send("fish_tank_update", { add: true, tank: name, changes }).then(ok);
  const log = (t, a) => h.send("fish_log", { tank: t, ...a }).then(ok);
  await tank("Black Rose", { group: "Fish", waterPreset: "planted", waterParams: [{ k: "temp", lo: 72, hi: 80 }, { k: "ph", lo: 6, hi: 7.2 }], wcDays: 7, feedDays: 2, fastDays: ["Sun"], food: "Micro Pellets", livestock: [{ name: "Ember Tetra", count: 12 }, { name: "Nerite Snail", count: 2 }] });
  await tank("Cherry Bin", { group: "Shrimp", waterPreset: "neo", wcDays: 14, livestock: [{ name: "Cherry Shrimp", count: 30 }] });
  await tank("Empty QT", { group: "Fish", wcDays: 0, livestock: [] });
  await tank("Old Tank", { group: "Fish", wcDays: 7, archived: true, livestock: [] });
  await tank("Dream Tank", { group: "Fish", wcDays: 7, planned: true, livestock: [] });
  await log("Black Rose", { type: "feed", what: "Micro Pellets", extra: { amount: 2, unit: "Pinches" }, date: "2026-12-19" });
  await tick(80);
  const card = h.card(), SS = w.SiphonSitter, S = w.SitterSheet;
  assert.ok(SS && S, "both scripts loaded");
  const tanks = card._model().tanks, T = (n) => tanks.find((t) => t.name === n);

  // 1. the list: real tanks only
  const list = SS.listOf(tanks);
  same(list.map((x) => x.name).sort(), ["Black Rose", "Cherry Bin", "Empty QT"], `archived and planned tanks are not listed: ${JSON.stringify(list.map((x) => x.name))}`);
  assert.ok(list.every((x) => x.active === true));

  // 2. a tank's own schedule: every 2 days from the last feed (Dec 19 → Dec 21), Sundays skipped
  const a = SS.itemOf(T("Black Rose"));
  assert.strictEqual(a.kind, "fish");
  assert.strictEqual(a.sub, "12 Ember Tetra, 2 Nerite Snail", "the livestock, plain");
  same(a.feed.skip, [0], "Sun → 0");
  assert.strictEqual(a.feed.every, 2); assert.strictEqual(a.feed.src, "you"); assert.strictEqual(a.feed.next, "2026-12-21"); assert.strictEqual(a.feed.lastFed, "2026-12-19");
  assert.strictEqual(a.feed.food, "Micro Pellets"); assert.strictEqual(a.feed.amount, "2 Pinches", "the newest feed entry's amount");
  same(a.temp, [72, 80]);
  assert.ok(!a.guide.some((g) => /No feeding schedule/.test(g)), "no guide schedule over the tank's own");
  const sh = S.build({ app: "Siphon", word: "Tanks", vetLabel: "Fish Store Or Vet", from: "2026-12-21", to: "2026-12-29", items: [a], settings: { owner: { name: "Sam", phone: "555-0100" }, vet: { name: "Aqua World", phone: "555-0199" } } });
  const it = sh.items[0];
  same(it.feed.dates, ["2026-12-21", "2026-12-23", "2026-12-25", "2026-12-28"], "Dec 27 is a Sunday: moved to Monday");
  assert.ok(/Every 2 Days/.test(it.feed.often) && /Sundays/.test(it.feed.often), it.feed.often);
  assert.ok(!it.feed.guide, "the tank's own schedule, not the guide's");
  assert.ok(it.checks.includes("Temperature 72–80°F"), it.checks.join("|"));
  assert.ok(it.donts.length && it.callIf.length, "the fish kind's own don'ts and call-me-ifs");
  assert.ok(sh.contacts.some((c) => c.label === "Fish Store Or Vet" && c.phone === "555-0199"));
  // the same trip starting later: the meal after the trip says so
  const b0 = S.build({ from: "2026-12-29", to: "2026-12-29", items: [{ ...a, feed: { ...a.feed, next: "2026-12-30" } }] });
  assert.ok(b0.items[0].feed.none && /after the trip/.test(b0.items[0].feed.why));

  // 3. no feeding schedule but animals: the care guide's usual (every 2 days for shrimp), labeled
  const c = SS.itemOf(T("Cherry Bin"));
  assert.strictEqual(c.kind, "shrimp");
  assert.strictEqual(c.feed.src, "guide"); assert.strictEqual(c.feed.every, 2);
  assert.ok(c.guide.some((g) => /No feeding schedule is set/.test(g)), "said why");
  const shc = S.build({ from: "2026-12-21", to: "2026-12-24", items: [c] });
  assert.ok(shc.items[0].feed.guide && !shc.items[0].feed.none, "a guide feed");
  assert.ok(/\(Care Guide\)/.test(S.text(shc)), "labeled Care Guide in the text");
  assert.ok(/General Tip/.test(S.text(shc)), "no amount: the kind's general tip, labeled");

  // 4. an empty tank with nothing set: Feeding Not Set Up (sparse)
  const e = SS.itemOf(T("Empty QT"));
  assert.strictEqual(e.sub, ""); assert.ok(!e.feed.every && !e.feed.src, JSON.stringify(e.feed));
  const she = S.build({ from: "2026-12-21", to: "2026-12-24", items: [e] });
  assert.strictEqual(she.items[0].feed.title, "Feeding Not Set Up");
  assert.ok(she.items[0].checks.every((x) => !/Temperature/.test(x)), "no temperature target: no temperature line");

  // 5. the host: items() and item() through the card; the PDF and Copy As Text
  const S1 = SS.create({ backend: { read: async () => null, write: async () => {} }, card: () => card, toast: () => {} });
  assert.strictEqual(S1.host.items().length, 3);
  const hi = await S1.host.item(T("Black Rose").id);
  assert.strictEqual(hi.name, "Black Rose"); assert.strictEqual(hi.photo, "", "no photo store in jsdom: no photo");
  const full = S.build({ app: "Siphon", word: "Tanks", vetLabel: "Fish Store Or Vet", from: "2026-12-21", to: "2026-12-29", items: [hi, SS.itemOf(T("Cherry Bin")), SS.itemOf(T("Empty QT"))], settings: { owner: { name: "Sam", phone: "555-0100" }, notes: "Food is in the top drawer." } });
  const p = S.pdf(full);
  assert.ok(p.bin.startsWith("%PDF-"), "a PDF");
  assert.ok(/\/Creator \(Siphon\)/.test(p.bin), "made by Siphon");
  const words = p.doc.pages.flatMap((pg) => pg.ops.filter((o) => o.t === "text").map((o) => w.ARC.journal.unwin(o.s))).join("\n");
  assert.ok(words.includes("Black Rose") && words.includes("Cherry Bin") && words.includes("Empty QT"), "every tank's name in the PDF");
  assert.ok(/siphon-sitter-sheet-2026-12-21\.pdf/.test(p.name), p.name);
  const tx = S.text(full);
  assert.ok(tx.startsWith("Pet Sitter Sheet: December 21, 2026 – December 28, 2026 (8 Days, Back December 29, 2026)"), tx.split("\n")[0]);
  assert.ok(tx.includes("Me: Sam, 555-0100") && tx.includes("Food is in the top drawer."));
  assert.ok(tx.includes("== Black Rose (12 Ember Tetra, 2 Nerite Snail) =="));
  assert.ok(/How Much: 2 Pinches\n/.test(tx), "the tank's own amount, not a tip");
  assert.ok(tx.includes("Feeding: Feeding Not Set Up. Ask me before feeding."));
  assert.ok(/Mon, Dec 28\n☐ Feed Black Rose/.test(tx), "the day list");
  assert.ok(tx.trim().endsWith("Made with Siphon."));
  same(a.guide, ["Ember Tetras eat both plant and meaty foods.", "Nerite Snails graze on algae in the tank."], "guide facts: plain, from the linked or matched species");
  assert.ok(c.guide.includes("Cherry Shrimp eat both plant and meaty foods."), c.guide.join("|"));
  console.log("test1451 ok: Siphon's sitter adapter (own schedule with fast days, guide fill, not set up, PDF, text)");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
