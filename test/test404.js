// Report A Problem form: Phone Data card (count, Clear), the sheet (what happened, privacy line, exactly what will be
// sent, Email / Share / Copy), the preview follows what is typed, Title Case, closes with ✕, Escape, Back and an outside
// tap, the page behind is inert while it's open and focus goes back to the button.
const assert = require("assert");
const { boot, tick, J } = require("./problems-rig.js");
(async () => {
  const a = await boot();
  const { $, w } = a;
  await tick(100);
  assert.ok($("probcard"), "Phone Data has the card");
  assert.strictEqual($("probcard").querySelector("h2").textContent, "Report A Problem");
  assert.strictEqual($("probcount").textContent, "No Problems Logged On This Phone");
  assert.ok($("probclear").disabled, "nothing to clear");
  w.dispatchEvent(new w.ErrorEvent("error", { message: "Failed at app.js:7", error: new w.Error("Failed at app.js:7") }));
  await tick();
  assert.strictEqual($("probcount").textContent, "1 Problem Logged On This Phone");
  assert.ok(!$("probclear").disabled);
  // open
  $("dataview").classList.remove("hidden");
  $("probopen").focus(); $("probopen").click(); await tick();
  assert.ok(!$("probsheet").classList.contains("hidden"), "open");
  assert.strictEqual(w.document.activeElement, $("probtitle"), "focus on the title");
  assert.ok($("dataview").hasAttribute("inert") && $("cardview").hasAttribute("inert"), "page behind inert");
  const pv = () => $("probpreview").textContent;
  assert.ok(pv().startsWith("Siphon Problem Report\n\nWhat Happened:\n(Not Filled In)"), pv());
  assert.ok(pv().includes("Siphon Build 412 (abc1234, Test Build)") && pv().includes("Android 15 (SDK 35) · Google Pixel 8"), "build and phone");
  assert.ok(/Error\n  Failed at app\.js:7/.test(pv()), "the log");
  assert.ok(pv().includes("Siphon took tank names, notes, livestock and values out of the log above (What Happened is as you wrote it)."), "says what isn't in it");
  assert.ok(pv().includes("Siphon Support: siphon.app.help@gmail.com"), "support address from store/listing.md");
  assert.ok(/^\d+ Problem · \d+ KB$/.test($("probsize").textContent) || /^1 Problem · 1 KB$/.test($("probsize").textContent), $("probsize").textContent);
  // typing updates the preview (their own words are theirs to send: not scrubbed)
  $("probwhat").value = "The water test for Zebra Den 40 didn't save";
  $("probwhat").dispatchEvent(new w.Event("input"));
  assert.ok(pv().includes("What Happened:\nThe water test for Zebra Den 40 didn't save"), "what they typed is shown exactly");
  assert.ok(/Only the text below is sent, and only when you send it/.test($("probsheet").textContent), "privacy line");
  assert.ok(!$("probemail").classList.contains("hidden"), "Email shown (an address is set)");
  assert.strictEqual($("probaddr").textContent, "Goes to siphon.app.help@gmail.com, or share it any way you like.");
  // Title Case on the buttons and labels
  for (const el of [...$("probsheet").querySelectorAll("button, label, h2"), $("probopen"), $("probclear")]) {
    const t = (el.getAttribute("aria-label") || el.textContent).replace(/[^\p{L}\s']/gu, " ").trim();
    for (const word of t.split(/\s+/).filter(Boolean)) assert.ok(/^\p{Lu}/u.test(word) || ["a", "and", "to", "the"].includes(word), `Title Case: "${word}" in "${t}"`);
  }
  assert.strictEqual($("probwhat").getAttribute("placeholder"), "What You Tapped, And What You Expected");
  // close: ✕, focus back
  $("probclose").click(); await tick();
  assert.ok($("probsheet").classList.contains("hidden"));
  assert.ok(!$("dataview").hasAttribute("inert"), "page behind back");
  assert.strictEqual(w.document.activeElement, $("probopen"), "focus back on the button");
  // Escape, an outside tap, Android Back
  $("probopen").click(); await tick();
  w.document.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape" })); await tick();
  assert.ok($("probsheet").classList.contains("hidden"), "Escape closes");
  $("probopen").click(); await tick();
  $("probsheet").dispatchEvent(new w.MouseEvent("click", { bubbles: true })); await tick();
  assert.ok($("probsheet").classList.contains("hidden"), "outside tap closes");
  $("probopen").click(); await tick();
  assert.ok(w.__app && w.__app.backButton, "back button listener");
  w.__app.backButton(); await tick();
  assert.ok($("probsheet").classList.contains("hidden"), "Back closes the form first");
  assert.ok(!$("dataview").classList.contains("hidden"), "Back didn't also leave Phone Data");
  assert.strictEqual($("probwhat").value, "The water test for Zebra Den 40 didn't save", "what they typed is kept while the app is open");
  // no address: no Email button, Share and Copy still there
  const b = await boot({ email: "" });
  b.$("probopen").click(); await tick();
  assert.ok(b.$("probemail").classList.contains("hidden"), "no address: no Email button");
  assert.ok(!b.$("probshare").classList.contains("hidden") && !b.$("probcopy").classList.contains("hidden"), "Share and Copy stay");
  assert.ok(!b.$("probpreview").textContent.includes("Siphon Support:"), "no address line");
  console.log("test404 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
