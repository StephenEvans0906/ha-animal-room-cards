// Leaflitter Count Estimate and Breeding Pace (Dec 30 2026, free): count one patch (a quick tally, or dots tapped on a
// photo), pick how many patches like it the bin has, save as the count (a Count Update saying how it was worked out);
// from the Log sheet and the Count form. Breeding Pace on the Growth tab: first mancae after arrival, mancae in 90 days,
// growth a month, against the guide's breeding speed.
const { app, check, done, tick } = require("./leaftend-rig.js");
(async () => {
  const a = await app();
  const s = a.card._state;
  await a.click("#isofab", 100); await a.click('[data-ltpick="Zebra"]', 50); await a.click('[data-ltkind="est"]', 100);
  check(a.$("#estov") && /Count Estimate: Zebra/.test(a.$("#estt").textContent), "Count Estimate from the Log sheet");
  check(a.$("#estsave").disabled && /Count one patch/.test(a.$(".iso-estout").textContent), "nothing counted: Save waits");
  for (let i = 0; i < 9; i++) await a.click("#estplus", 5);
  await a.click("#estminus", 5);
  check(a.$("#estn").textContent === "8", "+ and − count the patch");
  await a.click('[data-estparts="12"]', 20);
  check(/About 96/.test(a.$(".iso-estout").textContent) && /8 Counted × 12 Patches/.test(a.$(".iso-estout").textContent), "8 × 12: About 96");
  await a.click("#estsave", 500);
  const e = a.logOf("Zebra").slice(-1)[0];
  check(/Zebra: About 96 \(8 × 12\)/.test(a.toast()) && e.event === "Count Update" && +e.qty === 96 && /Estimate: 8 counted × 12 patches/.test(e.note), `saved as the count (${a.toast()})`);
  check(a.bin("Zebra").d.count == 96 || /96/.test(String(a.bin("Zebra").d.count)), "the bin's count is 96");
  // the photo way: dots counted, a dot tapped again comes off
  a.card._state.isoEst = { bin: "Duck", mode: "photo", n: 0, parts: 4, dots: [], img: "data:image/gif;base64,R0lGODlhAQABAAAAACw=", back: null }; a.card._render(); await tick(40);
  const ph = a.$("#estph"); ph.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100 });
  for (const [x, y] of [[20, 10], [100, 50], [150, 80]]) { ph.dispatchEvent(new a.w.MouseEvent("click", { bubbles: true, clientX: x, clientY: y })); await tick(20); a.$("#estph").getBoundingClientRect = ph.getBoundingClientRect; }
  check(a.$$("[data-estdot]").length === 3 && /3 Isopods Counted/.test(a.$("#estov").textContent), "three dots, three counted");
  await a.click('[data-estdot="1"]', 20);
  check(a.$$("[data-estdot]").length === 2 && /About 8/.test(a.$(".iso-estout").textContent), "a dot tapped again comes off: 2 × 4");
  await a.click("#estcancel", 50);
  check(!a.$("#estov") && /Discarded Changes/.test(a.toast()), "Cancel with dots: Discarded Changes");
  // from the Count form
  await a.open("Duck"); await a.click('[data-kdtab="log"]', 30); a.put(a.$("#ov #ev"), "Count Update"); await tick(80);
  check(!!a.$("#estform"), "the Count form has Count Estimate beside its box");
  // Breeding Pace
  await a.closeAll(); await a.tab("colonies");
  const L = a.A.local.hass.connection;
  await L.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: { species: "Cow", event: "Mancae Spotted", date: "2026-12-01" } });
  await L.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: { species: "Cow", event: "Count Update", quantity: 12, date: "2026-11-01" } });
  await L.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: { species: "Cow", event: "Count Update", quantity: 30, date: "2026-12-20" } }); await tick(150);
  await a.open("Cow"); await a.click('[data-kdtab="growth"]', 30);
  const pace = a.$(".iso-pace") && a.$(".iso-pace").textContent;
  check(/Breeding Pace\s*Fast/.test(pace) && /First Mancae\s*Dec 1 · 30 Days After It Arrived/.test(pace) && /Mancae In 90 Days\s*Seen 1 Time/.test(pace) && /Growth\s*12 → 30/.test(pace), `Breeding Pace: ${pace}`);
  check(!!a.$('[data-kdp="growth"] [data-estopen="Cow"]'), "Count Estimate under it");
  done();
})().catch((e) => { console.error(e); process.exit(1); });
