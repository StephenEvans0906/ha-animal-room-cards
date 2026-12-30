// Leaflitter sample colonies (test1384): Try With Sample Colonies adds three made-up colonies with a few entries, every
// record marked sample: true, and a banner (Colonies and Today) says what they are, with Remove Samples and Keep Them;
// the toast has Undo. Samples never count toward the free limit (5 of your own still fit beside them, the 6th is
// refused), are left out of Save A Backup File, and the owner link (test builds) won't sync while they're here. Remove
// Samples takes them and the entries on them in one tap (your colonies stay) with Undo; Keep Them makes them ordinary,
// refused past the free limit.
const { boot, check, done, tick } = require("./iso-boot.js");
(async () => {
  const P = (it) => JSON.parse(it.description || "{}");
  const a = await boot({ previewFree: true }); // a test build previewing the free plan: 5 colonies
  await a.click('[data-app="samples"]', 400);
  const L = a.lists();
  check(a.bins().length === 3 && ["tanks", "log"].every((l) => L[l].length && L[l].every((x) => P(x).sample === true)) && L.supplies.every((x) => P(x).sample === true), `3 sample colonies, every record marked (${L.log.length} entries)`);
  check(/Added 3 Sample Colonies/.test(a.toast()) && !a.w.document.getElementById("toastact").classList.contains("hidden"), "the toast confirms, with Undo");
  check(a.$(".iso-sample") && /Sample Colonies/.test(a.$(".iso-sample").textContent) && a.$('[data-app="samplesclear"]') && a.$('[data-app="sampleskeep"]'), "the banner, with Remove Samples and Keep Them");
  check(a.$$(".iso-app .nmb.k-row, .iso-app .k-pcard, .iso-app .tile").length === 3, "Colonies looks alive");
  await a.tab("today");
  check(a.$(".iso-sample"), "Today shows the banner too");
  await a.tab("colonies");
  a.w.document.getElementById("toastact").click(); await tick(300);
  check(a.bins().length === 0 && a.lists().log.length === 0 && /Welcome To/.test(a.sr().textContent), "Undo takes them away");
  await a.click('[data-app="samples"]', 400);

  // limits unaffected
  check(a.w.IsoPro.activeCount() === 0 && a.w.IsoPro.canAdd(3), "samples don't count toward the free limit");
  for (const n of ["One Bin", "Two Bin", "Three Bin", "Four Bin", "Five Bin", "Six Bin"]) { await a.click("#addbtn", 60); a.type("#newname", n); await a.click("#addgo", 250); }
  check(a.bins().filter((b) => !b.d.sample).map((b) => b.name).join("|") === "One Bin|Two Bin|Three Bin|Four Bin|Five Bin" && /Free Version Keeps 5/.test(a.toast()), "5 of your own fit beside the samples; the 6th is refused");
  a.w.document.getElementById("sheetx").click(); await tick(30); a.card._state.modal = null; a.card._render(); await tick(30);
  await a.click('[data-app="sampleskeep"]', 200);
  check(/Not Kept/.test(a.toast()) && a.bins().filter((b) => b.d.sample).length === 3, "Keep Them is refused when they wouldn't fit");

  // the backup file leaves them out
  await a.tab("more"); await a.click('[data-app="backup"]', 200);
  const f = a.shared.filter((x) => x.name && /backup/.test(x.name)).pop();
  const doc = f && JSON.parse(f.data);
  check(doc && doc.lists.bins.map((x) => x.summary).join("|") === "One Bin|Two Bin|Three Bin|Four Bin|Five Bin" && !doc.lists.log.some((x) => P(x).sample) && !doc.lists.supplies.some((x) => P(x).sample), "Save A Backup File leaves the samples and their entries out");
  check(a.w.IsoApp.backupDoc().lists.bins.length === 8, "(the copy kept before a restore has everything)");
  check(a.w.IsoApp.hasSamples() === true, "hasSamples() is what the owner link checks");
  const il = require("fs").readFileSync(require("path").join(__dirname, "../apps/isopod/link/isolink.js"), "utf8");
  check(/hasSamples: \(\) => !!\(A\.hasSamples && A\.hasSamples\(\)\)/.test(il), "isolink.js passes it to RoomLink (which won't sync sample data)");

  // Remove Samples, Undo
  await a.tab("colonies");
  const before = JSON.stringify(a.lists());
  await a.click('[data-app="samplesclear"]', 300);
  check(a.bins().map((b) => b.name).join("|") === "One Bin|Two Bin|Three Bin|Four Bin|Five Bin" && !a.lists().log.some((x) => P(x).sample) && !a.$(".iso-sample"), "Remove Samples: only your colonies stay; the banner goes");
  check(/Removed 3 Sample Colonies/.test(a.toast()), "confirmed");
  a.w.document.getElementById("toastact").click(); await tick(300);
  const strip = (l) => JSON.stringify(Object.fromEntries(["tanks", "log", "supplies"].map((k) => [k, l[k].map((x) => [x.summary, x.description]).sort()])));
  check(strip(a.lists()) === strip(JSON.parse(before)) && a.$(".iso-sample"), "Undo puts the samples back");

  // Keep Them with room
  const k = await boot({ previewFree: true });
  await k.click('[data-app="samples"]', 400);
  await k.click('[data-app="sampleskeep"]', 300);
  check(k.bins().length === 3 && ["tanks", "log", "supplies"].every((l) => k.lists()[l].every((x) => !P(x).sample)) && !k.$(".iso-sample"), "Keep Them: ordinary colonies, no banner");
  check(/Kept 3 Colonies As Your Own/.test(k.toast()) && k.w.IsoPro.activeCount() === 3, "confirmed; they count now");
  k.w.document.getElementById("toastact").click(); await tick(300);
  check(k.bins().every((b) => b.d.sample === true), "Undo makes them samples again");
  done("test1384");
})().catch((e) => { console.error(e); process.exit(1); });
