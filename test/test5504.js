// QA sweep (qa30) 5, Leaflitter (coordinator's tablet find): on a tablet the Colonies List view filled only the left half.
// Each species was its own section with its own two-column rows (.k-rows, two across from 600px), and a species with one
// bin put one row in it. Species with one bin side by side now share one set of rows (their headings stay, for screen
// readers only), so the rows fill both columns; a species with two or more bins keeps its own section and heading.
// Siphon's and Corkbark's list views were already two across on a tablet (one set of rows per group of several).
const { app, check, done } = require("./iso-kit.js");
(async () => {
  const a = await app({ freeColonies: 99 });
  const bin = (summary, id, count) => ({ summary, d: { id, added: "2026-12-01", count } });
  await a.seed({ tanks: [bin("Dairy Cow", "b1", 40), bin("Magic Potion", "b2", 30), bin("Rubber Ducky", "b3", 14), bin("Zebra #1", "b4", 20), bin("Zebra #2", "b5", 10)], log: [] });
  await a.tab("colonies");
  if (!a.$(".k-rows")) { const l = a.$$("button").find((b) => /^List$/.test((b.getAttribute("aria-label") || b.textContent).trim())); if (l) await a.click(l, 120); }
  const sets = a.$$(".k-rows").map((r) => [...r.querySelectorAll("[data-open]")].map((b) => b.dataset.open));
  check(sets.length >= 1 && sets.some((s) => s.join() === "Dairy Cow,Magic Potion,Rubber Ducky"), `the three one-bin species share one set of rows: ${JSON.stringify(sets)}`);
  check(sets.some((s) => s.join() === "Zebra #1,Zebra #2"), `Zebra's two bins have their own rows: ${JSON.stringify(sets)}`);
  const heads = a.$$(".iso-group h3.k-sect").map((h) => `${h.firstChild.textContent}${h.classList.contains("k-vh") ? " (hidden)" : ""}`);
  check(heads.join() === "Dairy Cow (hidden),Magic Potion (hidden),Rubber Ducky (hidden),Zebra", `headings kept, one-bin ones for screen readers: ${heads.join()}`);
  const shared = a.$$(".k-rows").find((r) => r.querySelector('[data-open="Dairy Cow"]'));
  check(shared && [...shared.children].filter((e) => e.matches("h3")).every((h) => h.classList.contains("k-vh")), "the headings inside shared rows are visually hidden (out of the grid)");
  done("test5504");
})().catch((e) => { console.error(e); process.exit(1); });
