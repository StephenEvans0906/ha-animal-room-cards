// shared: bring the app to "one imported tank, card showing"
exports.seed = async (h, extra = {}) => {
  const { page } = h; const J = JSON.stringify, rec = (s, d) => ({ uid: "x" + d.id, summary: s, status: "needs_action", description: J(d) });
  const lists = { tanks: [rec("Blue Dreams", { id: "bd", name: "Blue Dreams", group: "Shrimp", size: "10g", wcDays: 7, updated: 1, v: 1 })], log: [], supplies: [], deleted: [], ...extra };
  if (await page.locator("#dataview").evaluate((e) => e.classList.contains("hidden"))) { await page.click("#dataopen"); await h.wait(150); }
  await page.click("#pasteopen"); await page.fill("#pastetext", J({ format: "fish-room-backup", version: 1, exported: new Date().toISOString(), lists })); await page.click("#pastego"); await h.wait(100);
  await page.click("#pgo"); await h.wait(300); await page.click("#back"); await h.wait(200);
};
