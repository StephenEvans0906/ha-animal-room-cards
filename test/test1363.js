// New Arrival Checklists in Siphon (test1363): a new livestock row typed in Edit Tank (with a count: its Added entry) gets
// the "Arrival Checklist" action on the save's toast and the offer on the tank's Overview, its steps from the guide when the
// row is linked (Cherry Shrimp: Drip Acclimate, About-free numbers from the entry). Words and targets: Title Case headings,
// labels and toast headlines, sentence-case notes, never "tick", every button at least 48px, data escaped, no Pro gate
// (Siphon Free sees it too), and it is app only: not in the dashboard bundle (test510 keeps the dashboard unchanged).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { boot, seed } = require("./app-boot.js");
const EXTRA = ["app/www/plant-data.js", "app/www/plants.js", "app/www/guide.js", "app/www/arrival.js"];
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

(async () => {
  const h = await boot({ extra: EXTRA, pro: false }); // (Siphon Free)
  await seed(h);
  const c = h.card(), R = h.R;
  const bowl = () => c._model().tanks.find((x) => x.id === "murder-bowl");
  c._state.open = bowl().uid; await h.render();
  await h.tap("#editbtn", 80);
  await h.tap("[data-addrow=ls]", 80);
  const lr = h.RA("#rows_ls .erow").pop();
  lr.querySelector(".r-name").value = "Cherry Shrimp <b>"; lr.querySelector(".r-count").value = "10";
  await h.tap("#edsave", 400);
  assert.ok(/^✅/.test(h.toast()), h.toast());
  assert.ok(!h.$("toastact2").classList.contains("hidden") && h.$("toastact2").textContent === "Arrival Checklist", "Edit Tank's toast offers it");
  // link the row to the guide, as Edit Tank's species link does
  const rawT = () => h.recs("tanks").find((x) => x.d.id === "murder-bowl").d;
  const row = rawT().livestock.find((x) => /Cherry Shrimp/.test(x.name));
  assert.ok(row && row.count === 10, JSON.stringify(rawT().livestock));
  await h.send("fish_tank_update", { tank: "murder-bowl", changes: { livestock: rawT().livestock.map((x) => (x === row || x.name === row.name ? { ...x, species: "neocaridina-shrimp" } : x)) } });
  await h.tick(80);
  Object.assign(c._state, { open: bowl().uid, editing: null, modal: null, ttab: "overview" }); await h.render();
  const off = h.R(".arroff");
  assert.ok(off, "offered on the Overview");
  assert.ok(off.innerHTML.includes("Cherry Shrimp &lt;b&gt;") && !off.querySelector("b"), "the row's name is escaped");
  await h.tap("[data-arrgo]", 150);
  const labs = h.RA(".arr .arrst b").map((b) => b.textContent);
  assert.deepStrictEqual(labs, ["Drip Acclimate", "Match Temp 65-78 °F", "Check pH 6.5-8", "Keep 10+ Together", "Lights Off First Day", "Feed Lightly From Day 2", "First Water Test In 3 Days"]);
  assert.ok(!/Quarantine/.test(labs.join()), "no quarantine tank: no quarantine step");

  // words on screen
  const text = h.sq(h.R(".arrs").textContent);
  assert.ok(!/tick/i.test(text), "never tick");
  for (const el of h.RA(".arr h3, .arr .arrst b, .arr button")) {
    const t = h.sq(el.querySelector ? (el.querySelector("b") || el).textContent : el.textContent);
    for (const wd of t.split(/\s+/)) if (/^[a-z]{3,}$/.test(wd)) assert.fail(`Title Case: "${t}"`);
  }
  for (const el of h.RA(".arr .arrst .muted")) assert.ok(/^[A-Z][^]*\.$/.test(el.textContent) && !/\s(The|And|Or|To|In|Of|A)\s/.test(el.textContent), `sentence case: ${el.textContent}`);
  // 48px targets: every button the card draws gets a min-height of 48px or more
  const css = h.w.ARC.ARRIVAL.CSS;
  const minH = (sel) => { const m = css.match(new RegExp(`${sel.replace(/[.[\]]/g, "\\$&")}[^{]*\\{[^}]*min-height:\\s*(\\d+)px`)); return m ? +m[1] : 0; };
  assert.ok(minH(".arr .arrst") >= 48 && minH(".arrfin .arrdone") >= 48, "step rows and the done line: 48px");
  assert.ok(/\.arr \.arrbtns > button, \.arr \.arrtest, \.arr \.arrdis \{ min-height: 48px; \}/.test(css), "Start / Dismiss / Log A Test: 48px");
  for (const b of h.RA(".arr button")) assert.ok(["arrst", "arrtest", "arrdis", "arrdone"].some((k) => b.classList.contains(k)) || b.closest(".arrbtns"), "every button is one of those: " + b.outerHTML.slice(0, 80));

  // the source: no external URLs, no "tick", Title Case toast headlines, esc() on data
  const src = read("app/www/arrival.js");
  assert.ok(!/https?:\/\//.test(src), "no external URLs");
  assert.ok(!/["`'][^"`']*\btick\b/i.test(src), "never tick in a string");
  for (const m of src.matchAll(/(?:_toast|undoToast)\((?:card, )?[`"]([^`"]+)[`"]/g)) {
    const head = m[1].split(":")[0].replace(/\$\{[^}]*\}/g, "X").replace(/^\S+\s/, "");
    for (const wd of head.split(/\s+/)) if (/^[a-z]{3,}$/.test(wd)) assert.fail(`toast headline in Title Case: ${m[1]}`);
  }
  assert.ok(/\$\{esc\(r\.row\)\}/.test(src) && /\$\{esc\(x\.label\)\}/.test(src), "data goes through esc()");
  assert.ok(!/SiphonPro|_pro\(\)|getPro/.test(src), "no Pro gate");

  // app only: loaded by the app's page after guide.js, never in the dashboard bundle
  const idx = read("app/www/index.html");
  assert.ok(idx.indexOf('<script src="arrival.js"></script>') > idx.indexOf('<script src="guide.js"></script>') && idx.indexOf('<script src="arrival.js"></script>') < idx.indexOf('<script src="app.js"></script>'));
  const dist = read("dist/ha-animal-room-cards.js");
  assert.ok(!/Arrival Checklist|ARRIVAL|arrivals/.test(dist), "not in the dashboard bundle");
  assert.ok(!/Arrival Checklist|ARC\.ARRIVAL/.test(read("cards/animal-room-cards.js") + read("cards/applayout.js")), "the cards themselves are unchanged for it");
  console.log("test1363 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
