// Reptile R4: Title Case wording, facts not how-to, names saved capitalized, Add Animal button with a duplicate check,
// "Feeding Not Tracked" where feed tracking is off, toast dates in screen format, "Fed 9 Days Ago" (Corkbark's words).
const assert = require("assert");
const R = require("./reptile-rig.js");
// words of a label that must start with a capital (units, user data and short joiners allowed)
const OK_LOWER = /^(g|oz|mo|yr|wk|ea|of|vs|a|an|and|or|to|in|on|at|for|the|by|incl\.|e\.g\.|x)$/;
const badWords = (text) => String(text).split(/[\s·/(),:–-]+/).filter((w) => /^[a-z]/.test(w) && !OK_LOWER.test(w));
(async () => {
  let h = R.make(R.SEED()); await h.ready();
  const page = h.text();
  assert.ok(/1 To Feed/.test(page) && /Next Feed Sat, Dec 26/.test(page) && /Fed 9 Days Ago/.test(page), page.slice(0, 500));
  assert.ok(/Kyle.*Feeding Not Tracked/.test(page), "feed tracking off: Feeding Not Tracked");
  assert.ok(/Prey Is 8\.4% Of Body Weight: Time To Step Up/.test(page));
  assert.ok(h.$("addanimal") && /Animal/.test(h.$("addanimal").textContent), "an Add Animal button in the header");
  // labels, buttons, options and placeholders in Title Case on the main page and every popup
  const scan = (where) => {
    const bad = [];
    for (const el of h.qa("button, label, option, .sect2, .sect, .kv > span:first-child, .tstat, .badge")) {
      const t = (el.childNodes.length && el.tagName === "LABEL" ? [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(" ") : el.textContent).trim();
      if (el.closest(".logline, .lline, .notes, .tname") || !t || t.length > 60) continue;
      const w = badWords(t); if (w.length) bad.push(`${where}: "${t}" (${w.join(", ")})`);
    }
    // (the Ask box is a sentence; "Blank = <prey>" quotes the animal's own prey text; Purchase's price hint is shared.js's)
    for (const el of h.qa("input[placeholder], textarea[placeholder]")) { if (["asktext", "bseller", "bplatform", "splatform", "sfee", "bprice"].includes(el.id) || /Blank = /.test(el.placeholder)) continue; /* shared.js placeholders, the same on Fish */ const w = badWords(el.placeholder); if (w.length) bad.push(`${where}: placeholder "${el.placeholder}"`); }
    return bad;
  };
  let bad = scan("main");
  await h.click("[data-open='a1']"); bad = bad.concat(scan("animal"));
  for (const ev of ["feed", "weight", "shed"]) { h.set("ev", ev); await h.tick(); bad = bad.concat(scan(`log ${ev}`)); }
  await h.click("#editbtn"); bad = bad.concat(scan("edit animal"));
  assert.ok(!/e\.g\./.test(h.modal()), "no e.g. hints in Edit Animal");
  await h.click("#edcancel"); await h.click("#close");
  await h.click("#fzopen"); bad = bad.concat(scan("freezer"));
  assert.ok(!/A price also updates/.test(h.modal()) && !/e\.g\./.test(h.modal()), "no how-to note in the Freezer form");
  await h.click("#close");
  await h.click("#buyopen"); bad = bad.concat(scan("purchase"));
  assert.ok(!/anything you paid for/.test(h.modal()), "the long Purchase hint is gone");
  await h.click("#close"); await h.click("#addanimal"); bad = bad.concat(scan("add animal")); await h.click("#close");
  assert.deepStrictEqual(bad, [], bad.join("\n"));

  // toasts use screen dates
  await h.click("[data-open='a3']"); await h.click("[data-q='feed']");
  assert.ok(/Logged: Dec 21 · Gus · Fed/.test(h.last()), h.last());
  assert.ok(!/2026-12-21/.test(h.last()));
  await h.click("#close");

  // Add Animal: name saved capitalized; a duplicate (any case) refused
  await h.click("#addanimal"); h.set("ed_name", "snakey"); await h.click("#edsave");
  assert.ok(/Snakey Is Already In The Room/.test(h.last()) && /^⚠️/.test(h.last()), h.last());
  h.set("ed_name", "  noodle   the  boa "); h.set("ed_species", "Boa"); await h.click("#edsave");
  assert.ok(h.animal("Noodle The Boa"), "saved capitalized, spaces tidied");
  assert.ok(/Added Noodle The Boa/.test(h.last()) && h.lastT().action, h.last());
  // a rename to another animal's name is refused; a rename keeps the history (entries follow the id)
  await h.click("[data-open='a3']"); await h.click("#editbtn"); h.set("ed_name", "KYLE"); await h.click("#edsave");
  assert.ok(/Kyle Is Already In The Room/.test(h.last()), h.last());
  h.set("ed_name", "gus the gecko"); await h.click("#edsave");
  assert.ok(h.animal("Gus The Gecko"), "rename capitalized");
  const gus = h.card._model().animals.find((a) => a.realName === "Gus The Gecko");
  assert.ok(gus.lastFeed && gus.logs.length >= 1, "the renamed animal keeps its log");
  // a name left as it was is kept exactly as saved (an old lowercase name isn't renamed by an unrelated edit)
  h.data["todo.reptiles"].push({ uid: "lc", summary: "Blackfoot dart frogs", status: "needs_action", description: JSON.stringify({ id: "frogs2" }) });
  h.card._data["todo.reptiles"] = h.data["todo.reptiles"].map((x) => ({ ...x })); h.card._state.open = "lc"; h.card._render();
  await h.click("#editbtn"); h.set("ed_sex", "Unknown"); await h.click("#edsave");
  assert.strictEqual(JSON.stringify(h.scriptCalls("reptile_update").pop().data.changes), JSON.stringify({ sex: "Unknown" }), "no rename sent");
  assert.ok(h.animal("Blackfoot dart frogs"), "name kept as saved");
  // a Purchase of a new animal is capitalized too
  await h.click("#close");
  await h.click("#buyopen"); h.set("bcat", "Animal"); await h.tick(); h.set("bwhat", "pickles"); h.set("bprice", "0"); await h.click("#bsave", 30);
  assert.ok(h.animal("Pickles"), "purchase of a new animal saved capitalized");
  console.log("test204 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
