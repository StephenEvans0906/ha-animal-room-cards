// R10 part C, blocker (b) class, all in the app on this build (no old data): Breeding → 💞 Pairing with a male that
// isn't one of mine, his name typed (81 or 100 characters; the box has no limit) → 🥚 Clutch (the Father comes from the
// pairing) → Hatched → Make All. Run: REPO=<checkout> node r10-makeanimals.js   (output OUT/out/r10-makeanimals.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js");
const { item, seedStore, sleep, act, sherr } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const J = JSON.stringify;
const pick = async (T, id, v) => { const el = T.w.document.getElementById(id); el.value = v; el.dispatchEvent(new T.w.Event("change", { bubbles: true })); el.dispatchEvent(new T.w.Event("input", { bubbles: true })); await sleep(40); };
(async () => {
  for (const male of ["Zeus", "Pastel Enchi Clown Het Pied Proven Male From Bob Smith Reptiles Phoenix (2024) #12", "Big " + "Daddy ".repeat(16)]) {
    const luna = { id: "luna", name: "Luna", species: "Ball Python", sex: "Female", group: "snake", feedDays: 7, acquired: "2024-01-01", updated: 1, v: 1 };
    const T = await L.boot({ store: seedStore({ animals: [item("Luna", luna, "u-luna")], settings: { pro: true } }), now: Date.parse("2026-12-24T15:00:00") });
    const out = [`male ${male.trim().length} characters`];
    // 1. pairing, male typed
    await act(T, "brpairnew", { id: "luna" }, 120);
    await pick(T, "b_sire", "__other"); T.fill("b_sirename", male); T.fill("b_date", "2026-09-01");
    await T.click('#sheethost [data-act="save"]', 150); out.push(`pairing: ${T.toast()}`);
    // 2. clutch: Father shown from the pairing
    await act(T, "brclutchnew", { id: "luna" }, 120);
    out.push(`clutch form Father: ${J((T.w.document.getElementById("b_sire") || {}).value)} / ${J(((T.w.document.getElementById("b_sirename") || {}).value || "").length)} characters`);
    T.fill("b_count", "4"); T.fill("b_date", "2026-10-01");
    await T.click('#sheethost [data-act="save"]', 150); out.push(`clutch: ${T.toast()} ${sherr(T)}`);
    const c = T.R.db.lists.log.map((it) => JSON.parse(it.description)).find((e) => e.type === "clutch");
    // 3. hatched
    await act(T, "brhatch", { id: c.id }, 120); T.fill("b_count", "2"); T.fill("b_date", "2026-12-01");
    await T.click('#sheethost [data-act="save"]', 150); out.push(`hatched: ${T.toast()} ${sherr(T)}`);
    // 4. make animals
    await act(T, "brhatchlings", { id: c.id }, 120); await act(T, "brmakeall", {}, 200);
    const kids = T.R.db.lists.animals.slice(1).map((it) => JSON.parse(it.description));
    out.push(`Make All: ${T.toast()} · hatchlings added ${kids.length}${kids[0] ? " · sireName " + J(kids[0].sireName) : ""}`);
    say(`${kids.length ? "ok    " : "FAILED"} ${out.join(" → ")}`);
  }
  const OUT = path.join(__dirname, "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "r10-makeanimals.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
