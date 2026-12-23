// Check Before You Buy (test472): the inline check in Log Something, before saving. Added (➕ New Kind) and Purchase
// (a livestock category) show one line as the name and count are typed; See Why opens Will It Fit? with that species and
// count, and ✕ brings the typed values back; Log still saves as before; nothing shows for names the guide doesn't know,
// for more of a row already there, or for a Purchase of equipment.
const assert = require("assert");
const { boot, rec, tick, txt, P } = require("./species-boot.js");
const T = require("./fit-tanks.js");
(async () => {
  const h = await boot({ tanks: T.records(rec, ["sorority", "murder", "guppy"]) });
  await h.open("Betta Sorority");
  h.set("ev", "added", "change"); await tick();
  const box = () => h.$("fitinline");
  assert.ok(box() && box().innerHTML === "", "an empty line until there's something to check");
  // an animal already in the tank: no check (more of the same)
  assert.notStrictEqual(h.$("f_what_sel").value, "__other__");
  assert.strictEqual(txt(box()), "");
  h.set("f_what_sel", "__other__", "change"); await tick();
  h.set("f_what", "Ti"); await tick(); assert.strictEqual(txt(box()), "", "too short to tell");
  h.set("f_what", "Tiger Barbs"); h.set("f_count", "6"); await tick();
  assert.strictEqual(txt(box()), "⚠️ Tiger Barbs: 1 conflict in this tankSee Why", txt(box()));
  assert.ok(box().classList.contains("fit-bad"), "coloured as a conflict");
  assert.ok(!h.$("logbtn").disabled, "Log is not blocked");
  h.set("f_what", "Otocinclus Cat"); await tick();
  assert.strictEqual(txt(box()), "✅ Otocinclus: no conflicts foundSee Why", "another name for a species already here: checked with the 4 there: " + txt(box()));
  h.set("f_what", "Zorbly Wiggler"); await tick(); assert.strictEqual(txt(box()), "", "the guide doesn't know it");
  h.set("f_what", "Amano Shrimp"); await tick(); assert.strictEqual(txt(box()), "", "same name as a row here");
  h.set("f_what", "Harlequin Rasbora"); h.set("f_count", "8"); await tick();
  assert.ok(/^(✅ Harlequin Rasboras: no conflicts found|💡 Harlequin Rasboras: \d things? worth knowing)See Why$/.test(txt(box())), txt(box()));
  // See Why: the full check with that species and count; ✕ puts the form back as it was
  h.set("f_what", "Tiger Barbs"); h.set("f_count", "6"); h.set("f_price", "18"); h.set("fnote", "from the club"); await tick();
  h.$("fitopen").click(); await tick();
  assert.ok(h.modal().startsWith("🛒 Will It Fit?"), h.modal());
  assert.strictEqual(h.$("fitn").value, "6", "the count typed");
  assert.ok(txt(h.q(".fitpick")).includes("Tiger Barb"), "the species typed");
  assert.ok(h.qa(".fitgrp.fit-know .fitln").map(txt).includes("Tiger Barbs do best in a group of 8+: that's 6, so get 2 more."), "6 of 8");
  h.$("close").click(); await tick();
  assert.strictEqual(txt(h.q(".mtitle")), "Betta Sorority");
  assert.strictEqual(h.$("ev").value, "added"); assert.strictEqual(h.$("f_what_sel").value, "__other__");
  assert.strictEqual(h.$("f_what").value, "Tiger Barbs"); assert.strictEqual(h.$("f_count").value, "6"); assert.strictEqual(h.$("f_price").value, "18"); assert.strictEqual(h.$("fnote").value, "from the club");
  assert.ok(txt(box()).startsWith("⚠️ Tiger Barbs"), "the inline line is back");
  // Log saves as before (the check never changes what's saved)
  const n0 = h.st.lists.log.length;
  h.$("logbtn").click(); await tick(200);
  assert.strictEqual(h.st.lists.log.length, n0 + 1, "logged");
  const d = P(h.st.lists.log[h.st.lists.log.length - 1].description);
  assert.strictEqual(d.type, "added"); assert.strictEqual(d.what, "Tiger Barbs"); assert.strictEqual(+d.count, 6);
  assert.ok(/Tiger Barbs/.test(h.last()) && h.last().startsWith("✅"), "the usual toast: " + h.last());
  assert.ok(!("species" in (h.tank("Betta Sorority").livestock.find((x) => x.name === "Tiger Barbs") || {})), "no species link added by the check");
  // Purchase: only for a livestock category
  h.set("ev", "expense", "change"); await tick();
  assert.ok(h.$("fitinline"), "the line is in the Purchase form");
  h.set("f_what", "Neon Tetras"); h.set("f_count", "10"); await tick();
  h.set("f_cat", "Equipment", "change"); await tick(); assert.strictEqual(txt(box()), "", "equipment: nothing to check");
  h.set("f_cat", "Fish", "change"); await tick();
  assert.ok(txt(box()).startsWith("✅ Neon Tetras: no conflicts found") || txt(box()).startsWith("💡 Neon Tetras"), txt(box()));
  // other forms: no line
  h.set("ev", "wc", "change"); await tick(); assert.ok(!h.$("fitinline"), "not on Water Change");
  await h.close();
  // Exodons: the Murder Bowl's feeder guppies are in danger from more Exodons? Neons bought for it: conflicts named
  await h.open("Murder Bowl 75g");
  h.set("ev", "added", "change"); await tick(); h.set("f_what_sel", "__other__", "change"); await tick();
  h.set("f_what", "Neon Tetra"); h.set("f_count", "12"); await tick();
  assert.strictEqual(txt(box()), "⚠️ Neon Tetras: 2 conflicts in this tankSee Why", txt(box()));
  h.set("f_count", "1"); await tick();
  assert.ok(txt(box()).startsWith("⚠️ Neon Tetra: "), "one: singular: " + txt(box()));
  console.log("test472 ok");
})().catch((e) => { console.error(e); process.exit(1); });
