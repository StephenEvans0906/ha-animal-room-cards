// D5: animal ids for names with no a-z letters (Cyrillic, Chinese, emoji…). reptilelogic.js:77-79 makes the id
// "animal_<seconds>" and, if taken, "<that>_<seconds>" once; a third such animal added in the same second (an import, or
// Make All for hatchlings) gets the same id as the second. Two animals then share one id: the model keeps one, the
// log entries of both land on it, and an Enclosure Label opens the wrong one.
// Run: REPO=<checkout> node d5-dupid.js   (writes ../out/d5-dupid.txt)
const { boot, sleep, recorder } = require("./lib.js");
const { check, note, finish } = recorder("d5-dupid");
const enc = (s) => new TextEncoder().encode(s);
(async () => {
  const T = await boot({}); const { R } = T;
  await T.more("backup");
  await T.R.addFileBytes("animals.csv", enc("Name,Species\nЛиза,Ball Python\nБоб,Corn Snake\nКузя,Leopard Gecko\n")); await sleep(40);
  note("import sheet: " + T.sheet().slice(0, 160));
  await T.click('#sheethost [data-act="save"]', 120); note("toast: " + T.toast());
  const recs = T.recs().map((a) => `${a.name}=${a.id}`); note("records: " + recs.join(" , "));
  const ids = T.recs().map((a) => a.id);
  check("three imported animals with Cyrillic names get three different ids", new Set(ids).size === 3, recs.join(" , "));
  await T.tab("animals"); note("Animals screen shows: " + T.$$('[data-act="animal"]').map((b) => b.textContent.replace(/\s+/g, " ").slice(0, 30)).join(" | "));
  check("the Animals screen shows all three", T.$$('[data-act="animal"]').length === 3, String(T.$$('[data-act="animal"]').length));
  // a feed logged for Кузя
  const kuzya = T.recs().find((a) => a.name === "Кузя");
  const btn = T.$$('[data-act="animal"]').find((b) => /Кузя/.test(b.textContent));
  if (btn) { await T.click(btn); note("tapping Кузя opens: " + (T.$("#ptitle") || {}).textContent); }
  R.ui.animal = null; R.render(); R.openLink(T.w.CorkbarkLabel.link(kuzya.id)); await sleep(30);
  check("Кузя's label opens Кузя", (T.$("#ptitle") || {}).textContent === "Кузя", "opens " + (T.$("#ptitle") || {}).textContent);
  // R5: the check now counts "Next Feed" (the card text) and wants it on Боб's card
  // what sharing an id does: Боб's card, a feed for Боб, deleting Кузя
  await T.tab("animals"); const bob = T.$$('[data-act="animal"]').find((b) => /Боб/.test(b.textContent)); await T.click(bob);
  check("tapping Боб's card opens Боб", (T.$("#ptitle") || {}).textContent === "Боб", "opens " + (T.$("#ptitle") || {}).textContent);
  const pid = R.ui.animal; await T.click(`[data-act="quickfeed"][data-id="${pid}"]`, 60); note("Fed from that page: " + T.toast());
  const fed = R.db.lists.log.map((x) => JSON.parse(x.description)).filter((d) => d.type === "feed").map((d) => d.animalId);
  note("feed entries' animalId: " + fed.join());
  await T.tab("animals"); const cards = T.$$('[data-act="animal"]').map((b) => b.textContent.replace(/\s+/g, " ").slice(0, 40)); note("cards after the feed: " + cards.join(" | "));
  check("the feed shows on one card only", cards.filter((c) => /Next Feed|Fed|Today/.test(c)).length === 1 && /Боб.*Next Feed/.test(cards.find((c) => /Next Feed/.test(c)) || ""), cards.join(" | "));
  // the same by hand, three adds in one second (rig time doesn't move)
  const U = await boot({}); for (const n of ["🐍", "🦎", "🐸"]) await U.addAnimal(n);
  const uids = U.recs().map((a) => `${a.name}=${a.id}`); note("added by hand in one second: " + uids.join(" , "));
  check("three emoji-named animals added in one second: three ids", new Set(U.recs().map((a) => a.id)).size === 3, uids.join(" , "));
  finish(); process.exit(0);
})().catch((e) => { console.error(e); finish(); process.exit(1); });
