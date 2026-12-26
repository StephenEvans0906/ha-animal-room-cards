const S = require("./sip.js");
(async () => {
  S.setClock("2026-12-20T10:00:00");
  const h = await S.boot({ read: S.newReader(), label: "A" });
  await S.makeNew(h);
  console.log(JSON.stringify(S.newFields(h.files), null, 1).slice(0, 6000));
  console.log("errors", h.errors, "toasts", h.toasts.slice(-8));
  console.log(JSON.stringify(S.seen(h)));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
