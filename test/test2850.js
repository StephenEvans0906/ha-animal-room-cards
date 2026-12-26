// D8 #1/#2 (test2850): the tank page's ⋮ menu and its + Log button are drawn after #ov (a fixed button inside a scroll
// box gets no place on screen for TalkBack), so the page dialog owns them (aria-owns) and a screen reader reads them as
// part of the tank page. While the menu is open the rest of the page is inert, so only the menu can be reached; a menu
// item that clicks a page button (Edit Tank) still works; closing the menu puts focus back on ⋮.
const assert = require("assert");
const { boot, seed, tick } = require("./app-boot.js");
(async () => {
  const h = await boot({ pro: true }); await seed(h);
  await h.tap(h.RA("[data-open]").find((b) => /Black Rose/.test(b.textContent)), 150);
  const dlg = () => h.R(".modal.tpage");
  const owns = () => (dlg().getAttribute("aria-owns") || "").split(/\s+/).filter(Boolean);
  assert.deepStrictEqual(owns(), ["tpfab"], "closed menu: the page owns its + Log button");
  for (const id of owns()) assert.ok(h.root().getElementById(id), `aria-owns names a drawn id: ${id}`);
  await h.tap("#tpmenu", 120);
  const menu = h.R(".amenu");
  assert.ok(menu && menu.id === "amenu", "the menu has an id");
  assert.deepStrictEqual(owns().sort(), ["amenu", "menuclose", "tpfab"].sort(), "open menu: the page owns the menu and its backdrop");
  for (const id of owns()) assert.ok(h.root().getElementById(id), `aria-owns names a drawn id: ${id}`);
  assert.strictEqual(h.root().activeElement && h.root().activeElement.getAttribute("role"), "menuitem", "focus on the first item");
  assert.ok([...dlg().children].every((c) => c.hasAttribute("inert")), "the tank page behind the menu is inert");
  assert.ok(h.R("#tpfab").hasAttribute("inert"), "+ Log behind the menu is inert");
  assert.ok(!dlg().hasAttribute("inert"), "the dialog itself stays (it owns the menu)");
  assert.ok(!menu.closest("[inert]"), "the menu is not inert");
  // Escape closes it; the page comes back and focus is on ⋮
  menu.dispatchEvent(new h.w.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await tick(120);
  assert.ok(!h.R(".amenu"), "menu closed");
  assert.ok([...dlg().children].every((c) => !c.hasAttribute("inert")), "page reachable again");
  assert.ok(!h.R("#tpfab").hasAttribute("inert"), "+ Log reachable again");
  assert.deepStrictEqual(owns(), ["tpfab"]);
  assert.strictEqual(h.root().activeElement && h.root().activeElement.id, "tpmenu", "focus back on ⋮");
  // a proxy item (Edit Tank) still opens Edit Tank through the inert page's button
  await h.tap("#tpmenu", 120);
  const ed = h.RA('.amenu [role="menuitem"]').find((b) => /Edit Tank/.test(b.textContent));
  await h.tap(ed, 200);
  assert.ok(h.R("#ov") && /Edit/.test(h.R("#ov").textContent) && h.R('#ov input, #ov select'), "Edit Tank opened from the menu");
  // the Log tab has no + Log button, so nothing is owned
  await h.back(); await tick(100);
  if (!h.R(".modal.tpage")) await h.tap(h.RA("[data-open]").find((b) => /Black Rose/.test(b.textContent)), 150);
  await h.tap('[data-ttab="log"]', 150);
  assert.ok(!h.R("#tpfab"), "no + Log on the Log tab");
  assert.ok(!dlg().hasAttribute("aria-owns"), "no aria-owns pointing at nothing");
  console.log("test2850 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
