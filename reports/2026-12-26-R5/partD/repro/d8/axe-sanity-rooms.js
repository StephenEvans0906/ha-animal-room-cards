// R5 (r5D): sanity check for axe-core in the room apps: a nameless button put into Corkbark's page and into the
// Leaflitter card's shadow root must be flagged; prints how many axe rules ran and passed.  REPO=<checkout> node axe-sanity-rooms.js
const L = require("./lib.js"), A = require("./axe-common.js"), fs = require("fs"), path = require("path");
(async () => {
  const C = await L.bootCorkbark({});
  const b = C.w.document.createElement("button"); b.id = "r5probe"; C.w.document.querySelector("main").appendChild(b);
  let r = await A.axeCheck(C.w); console.log("Corkbark probe flagged:", r.violations.some((v) => /r5probe/.test(v.el)));
  const T = await L.bootLeaflitter({});
  const host = L.allEls(T.w.document).find((e) => e.shadowRoot); const b2 = T.w.document.createElement("button"); b2.id = "r5probe"; (host.shadowRoot.querySelector(".iso-app") || host.shadowRoot).appendChild(b2);
  r = await A.axeCheck(T.w); console.log("Leaflitter probe (in the card's shadow root) flagged:", r.violations.some((v) => /r5probe/.test(v.el)));
  const raw = await T.w.axe.run(T.w.document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] } });
  console.log(`Leaflitter raw run: ${raw.passes.length} rules passed, ${raw.violations.length} with violations, ${raw.incomplete.length} incomplete (${raw.incomplete.map((x) => x.id).join(", ")})`);
  console.log("colour-contrast probe (Leaflitter):", JSON.stringify(await A.contrastProbe(T.w)));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
