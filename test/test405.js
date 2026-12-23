// Sending is the person's own act: Email opens their email app (native intent: to the support address, subject with
// the build, the report as the body and attached as a .txt written to the app's cache), Share opens Android's share
// sheet with the same file, Copy puts the exact preview text on the clipboard. Each says what happened in a toast;
// a cancelled share says nothing was sent; no email app falls back to a message.
const assert = require("assert");
const { boot, tick } = require("./problems-rig.js");
(async () => {
  const a = await boot();
  const { $, w, calls } = a;
  w.dispatchEvent(new w.ErrorEvent("error", { message: "Failed at app.js:7", error: new w.Error("Failed at app.js:7") }));
  await tick();
  assert.ok(!calls.some((c) => c[0] === "email" || c[0] === "share" || c[0] === "clip"), "nothing sent by itself");
  $("probopen").click(); await tick();
  $("probwhat").value = "It froze"; $("probwhat").dispatchEvent(new w.Event("input"));
  const text = $("probpreview").textContent;
  // Email
  $("probemail").click(); await tick(80);
  const em = calls.find((c) => c[0] === "email");
  assert.ok(em, "email intent");
  assert.strictEqual(em[1].to, "siphon.app.help@gmail.com");
  assert.strictEqual(em[1].subject, "Siphon Problem Report (Build 412)");
  assert.strictEqual(em[1].body, text, "body = exactly the preview");
  const name = /reports\/(siphon-problem-report-\d{4}-\d\d-\d\d\.txt)$/.exec(em[1].path);
  assert.ok(name && /\/cache\//.test(em[1].path), `attached file in the cache: ${em[1].path}`);
  assert.ok(calls.some((c) => c[0] === "writeFile" && c[2] === "CACHE" && c[1] === `reports/${name[1]}`), "written to the cache");
  assert.strictEqual(a.files[`reports/${name[1]}`], text, "the file is exactly the preview");
  assert.strictEqual(a.toast(), "✉️ Opening Your Email App: Check It, Then Send");
  // no email app
  w.__emailFail = true;
  $("probemail").click(); await tick(80);
  assert.strictEqual(a.toast(), "⚠️ Couldn't Open An Email App: Use Share Or Copy Details Instead");
  w.__emailFail = false;
  // Share
  $("probshare").click(); await tick(80);
  const sh = calls.filter((c) => c[0] === "share").pop();
  assert.ok(sh && sh[1].files.length === 1 && /reports\/siphon-problem-report-.*\.txt$/.test(sh[1].files[0]), "share sheet with the file");
  assert.strictEqual(sh[1].title, "Siphon Problem Report (Build 412)");
  assert.strictEqual(a.toast(), "✅ Report Handed To The App You Picked");
  w.__shareCancel = true;
  $("probshare").click(); await tick(80);
  assert.strictEqual(a.toast(), "Not Shared: Nothing Was Sent");
  w.__shareCancel = false;
  // Copy
  $("probcopy").click(); await tick(80);
  const cp = calls.filter((c) => c[0] === "clip").pop();
  assert.ok(cp && cp[1] === $("probpreview").textContent, "copied exactly the preview");
  assert.strictEqual(a.toast(), "📋 Report Copied: Paste It Into An Email To siphon.app.help@gmail.com");
  // a double tap sends once
  const n = calls.filter((c) => c[0] === "email").length;
  $("probemail").click(); $("probemail").click(); await tick(80);
  assert.strictEqual(calls.filter((c) => c[0] === "email").length, n + 1, "double tap: one email app");
  // without the native plugin: a mailto: link with the report as the body
  const b = await boot({ plugin: false });
  b.w.__openUrl = (u) => { b.w.__opened = u; };
  b.$("probopen").click(); await tick();
  b.$("probemail").click(); await tick(80);
  assert.ok(/^mailto:siphon\.app\.help@gmail\.com\?subject=Siphon%20Problem%20Report%20\(Build%20412\)&body=Siphon%20Problem%20Report/.test(b.w.__opened), b.w.__opened);
  assert.strictEqual(decodeURIComponent(b.w.__opened.split("&body=")[1]), b.$("probpreview").textContent);
  console.log("test405 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
