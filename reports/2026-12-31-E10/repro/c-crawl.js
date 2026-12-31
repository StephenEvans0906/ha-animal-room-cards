// E10 (Corkbark): every text field of every record holds a hostile payload (script, quotes, emoji, RTL, bidi, zero-width,
// & < > "), as a restored backup, a sync or an import could bring them. Then every screen is visited and every button on
// it (and in the sheet it opens) is tapped, and after each tap the whole page is scanned for markup a payload made.
// Also: the names typed through the real forms (Add Animal, Add Feeder), and double escaping ("&amp;" on screen).
// REPO=<checkout> node c-crawl.js
const fs = require("fs"), path = require("path");
const L = require("./cork-lib.js");
const H = require("./hostile.js");
const { mutate, NOTAP } = require("./crawl.js");
const out = []; const say = (s) => { out.push(s); console.log(s); };
(async () => {
  const T = await L.boot({ now: Date.parse("2026-12-24T15:00:00") });
  T.R.db.settings.pro = true;
  await T.R.addSamples(); await L.sleep(60); await T.R.keepSamples(); await L.sleep(60);
  // through the forms: an animal and a feeder with hostile names
  await T.addAnimal(H.XSS[0] + " Gecko"); say(`Add Animal with script in the name: "${T.toast()}"`);
  await T.addAnimal(H.XSS[1]); say(`Add Animal "><svg…: "${T.toast()}"`);
  await T.addAnimal(H.LONG(5000)); say(`Add Animal, 5,000 characters: "${T.toast()}"`);
  await T.addAnimal(H.EMOJI); say(`Add Animal, emoji only: "${T.toast()}"`);
  await T.addAnimal(H.BIDI); say(`Add Animal, bidi controls: "${T.toast()}"`);
  await T.addAnimal("\u200B\u200C\uFEFF"); say(`Add Animal, zero-width only: "${T.toast()}"`);
  await T.addFeeder(H.XSS[2] + " Mice", 10); say(`Add Feeder: "${T.toast()}"`);
  const names = T.R.db.lists.animals.map((it) => it.summary);
  say(`animals now: ${names.map((n) => JSON.stringify(n.length > 40 ? n.slice(0, 40) + `…(${n.length})` : n)).join(", ")}`);
  // every text field of every record gets a payload
  const changed = [];
  for (const l of Object.keys(T.R.db.lists)) for (const it of T.R.db.lists[l]) {
    let d; try { d = JSON.parse(it.description); } catch (e) { continue; }
    const c = mutate(d); if (d.name) it.summary = d.name;
    if (l === "animals" && !c.length) { d.name = `${it.summary} ${H.XSS[3]}`; it.summary = d.name; }
    d.note = `${d.note || ""} ${H.XSS[7]}`; c.push("note");
    it.description = JSON.stringify(d); changed.push(...c.map((p) => `${l}.${p}`));
  }
  Object.assign(T.R.db.settings, { owner: H.XSS[0], ownerName: H.XSS[1], phone: H.XSS[2], vet: H.XSS[3], vetPhone: H.XSS[8], sitterNotes: H.XSS[4] });
  await T.R.db.save(); T.R.refresh(); T.R.render(); await L.sleep(80);
  say(`fields made hostile: ${[...new Set(changed.map((p) => p.replace(/\[\d+\]/g, "[]")))].join(", ")}`);
  // views
  const views = [];
  for (const t of ["animals", "today", "log", "money", "more", "growth"]) views.push({ act: "tab", data: { t } });
  await L.act(T, "tab", { t: "more" });
  for (const b of T.$$('#app [data-act^="more:"]')) views.push({ act: b.dataset.act, data: {} });
  for (const it of T.R.db.lists.animals) { const d = JSON.parse(it.description); for (const at of ["overview", "growth", "details", "log", "care", "photos", "breeding", "health"]) views.push({ animal: d.id, atab: at }); }
  const go = async (v) => {
    await L.act(T, "close"); await L.act(T, "tab", { t: "animals" });
    if (v.animal) { await L.act(T, "animal", { id: v.animal }); if (v.atab) await L.act(T, "atab", { t: v.atab }); }
    else await L.act(T, v.act, v.data);
  };
  const seen = new Set(); let taps = 0, hits = 0, errs0 = T.errors.length;
  const report = (where) => { const h = H.scan(T.w.document, where); h.forEach((x) => say(`MARKUP ${x.where}: ${x.what}`)); hits += h.length; const tx = H.allText(T.w.document); if (/&(amp|lt|gt|quot|#39);/.test(tx)) { const m = tx.match(/.{0,30}&(amp|lt|gt|quot|#39);.{0,30}/); say(`DOUBLE-ESCAPED ${where}: …${m[0]}…`); } };
  const key = (b) => `${b.dataset.act}|${Object.entries(b.dataset).filter(([k]) => k !== "act").map(([k, v]) => `${k}=${v}`).join(",")}`;
  const vkey = (v) => (v.animal ? `animal:${v.atab}` : `${v.act}:${JSON.stringify(v.data)}`);
  for (const v of views) {
    await go(v); report(`view ${JSON.stringify(v)}`);
    const btns = T.$$("#app [data-act], #sheethost [data-act]").filter((b) => !NOTAP.test(b.dataset.act));
    for (const b of btns) {
      const k = `${vkey(v)}>${key(b)}`.replace(/id=[^,|]+/g, "id=*"); if (seen.has(k)) continue; seen.add(k);
      if (taps > 2500) break;
      await go(v);
      const b2 = T.$$("#app [data-act], #sheethost [data-act]").find((x) => key(x) === key(b)); if (!b2) continue;
      try { b2.click(); } catch (e) { say(`tap ${key(b)} threw ${e.message}`); }
      taps++; await L.sleep(25); report(`${vkey(v)} > ${key(b)}`);
      // one level into a sheet it opened
      const inner = T.$$("#sheethost [data-act]").filter((x) => !NOTAP.test(x.dataset.act) && !/^(close|back|sheetback|save|saveadd)$/.test(x.dataset.act));
      for (const c of inner.slice(0, 25)) {
        const k2 = `${k}>${key(c)}`.replace(/id=[^,|]+/g, "id=*").replace(/i=\d+/g, "i=*"); if (seen.has(k2)) continue; seen.add(k2);
        await go(v); const b3 = T.$$("#app [data-act], #sheethost [data-act]").find((x) => key(x) === key(b)); if (!b3) continue; b3.click(); await L.sleep(25);
        const c2 = T.$$("#sheethost [data-act]").find((x) => key(x) === key(c)); if (!c2) continue;
        try { c2.click(); } catch (e) { say(`tap ${key(c)} threw ${e.message}`); }
        taps++; await L.sleep(25); report(`${vkey(v)} > ${key(b)} > ${key(c)}`);
      }
    }
  }
  say(`\n${taps} taps over ${views.length} views; markup found: ${hits}; new errors: ${T.errors.length - errs0}`);
  T.errors.slice(errs0, errs0 + 15).forEach((e) => say(`  error: ${String(e).slice(0, 220)}`));
  fs.writeFileSync(path.join(__dirname, "../out/c-crawl.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(__dirname, "../out/c-crawl.txt"), out.join("\n") + "\nCRASH " + e.stack + "\n"); process.exit(2); });
