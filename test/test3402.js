// R8 finding 13 (Leaflitter part): on a Pet Sitter trip, a job that falls due on any day of the trip says "✈️ With The
// Sitter" in the popup (not colored), as the tile, Today and the Pet Sitter Sheet say, not only one due now; a job due after
// the trip keeps its own due line, and back home the rows are amber again. From Duet's r8L-hunt.js section 1.
const { app, tick, check, done } = require("./r6leaf.js");
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
(async () => {
  const a = await app({ freeColonies: 99 });
  // today Thu Dec 24; trip Dec 22 to Back Dec 31 (last day away Dec 30)
  await a.seed({ tanks: [{ summary: "Soon", d: { id: "t1", added: "2026-11-01", count: 30, last_care: "2026-12-20", protein: "2026-12-13", calcium: "2026-12-20" } }], log: [], supplies: [] });
  await a.A.sitterSave({ ...(a.A.sitterLoad() || {}), away: true, from: "2026-12-22", to: "2026-12-31" }); await tick(120);
  const rows = async () => {
    await a.open("Soon"); const o = {};
    for (const kv of a.$$(".modal .kv")) { const big = kv.querySelector(".duebig"); if (big) o[txt(kv.children[0])] = [txt(big), big.className]; }
    await a.closeAll(); return o;
  };
  let r = await rows();
  check(r["Misted + Fed"] && r["Misted + Fed"][0] === "✈️ With The Sitter" && r["Misted + Fed"][1] === "duebig", `misting due Dec 27, in the trip: ${JSON.stringify(r["Misted + Fed"])}`);
  check(r.Protein && r.Protein[0] === "✈️ With The Sitter" && r.Protein[1] === "duebig", `protein due Dec 27: ${JSON.stringify(r.Protein)}`);
  check(r.Calcium && /^Due In 26d$/.test(r.Calcium[0]), `calcium due Jan 19, after the trip, keeps its line: ${JSON.stringify(r.Calcium)}`);
  await a.tab("colonies");
  check(/With The Sitter/.test(txt(a.$$("[data-open]").find((x) => x.dataset.open === "Soon"))), "the tile agrees");
  await a.A.sitterSave({ ...(a.A.sitterLoad() || {}), away: false, from: "", to: "" }); await tick(120);
  r = await rows();
  check(/Due In 3d/.test(r["Misted + Fed"][0]) && /bad/.test(r["Misted + Fed"][1]), `back home: amber Due In 3d: ${JSON.stringify(r["Misted + Fed"])}`);
  done("test3402");
})();
