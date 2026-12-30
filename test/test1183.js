// Room apps accessibility (TalkBack, large text), Dec 2026:
// Corkbark: choice chips are toggle buttons with aria-pressed (no role="radio" carrying aria-pressed, which TalkBack
// can't read right); a sheet makes the page behind inert and gives focus back to what opened it; section titles are
// headings; every icon-only button has a label; the Today badge's text is AA on its red; "bigtext" stacks two-column
// parts when the text is large for the screen.
// Leaflitter: a dialog of the card makes the page behind inert, moves focus in and back; the Today tab's count is read
// with it (visually hidden text, not an aria-label that hides the visible name); the colony page's log form selects and
// date have names; "bigtext" on the card at large text.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
require("child_process").execFileSync(process.execPath, [path.join(__dirname, "../apps/reptile/scripts/configure.js")], { stdio: "ignore" });
const WWW = path.join(__dirname, "../apps/reptile/www");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lum = (hex) => { const c = hex.replace("#", "").match(/../g).map((x) => parseInt(x, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const EMOJI_ONLY = /^[\p{Extended_Pictographic}\uFE0F\u200d✕×⋯…›‹←→+−\s]+$/u;

(async () => {
  const src = fs.readFileSync(path.join(WWW, "rapp.js"), "utf8"), css = fs.readFileSync(path.join(WWW, "styles.css"), "utf8");
  assert.ok(!/role="radio"/.test(src) && !/aria-checked/.test(src) && !/role="radiogroup"/.test(src), "no radio roles mixed with aria-pressed");
  assert.ok(/--late: #dc664d/.test(css) && /\.nav \.badge \{ background: var\(--late\); color: #1a0b05/.test(css) && ratio("#1a0b05", "#dc664d") >= 4.5, "the Today badge passes AA");
  assert.ok(/\.bigtext \.kv \{ grid-template-columns: 1fr; \}/.test(css) && /\.bigtext \.sheet \.row2/.test(css) && /\.bigtext \.tabs \{ flex-wrap: wrap; \}/.test(css), "large text stacks and wraps");

  const html = fs.readFileSync(path.join(WWW, "index.html"), "utf8").replace(/<script src="[^"]+"><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window;
  w.__now = () => Date.parse("2026-12-24T15:00:00"); w.__noDownload = true; w.__reptileManualStart = true; w.fetch = async () => ({ ok: false }); w.scrollTo = () => {};
  for (const f of ["config.js", "reptilelogic.js", "rmodel.js", "rstore.js", "rapp.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8"));
  await w.__reptileStart();
  const D = w.document, $ = (s) => D.querySelector(s);
  const click = async (s) => { const el = typeof s === "string" ? $(s) : s; assert.ok(el, "no element " + s); el.click(); await sleep(40); };
  // large text: the class follows the width over the text size
  Object.defineProperty(w, "innerWidth", { value: 300, configurable: true }); w.dispatchEvent(new w.Event("resize"));
  assert.ok(D.documentElement.classList.contains("bigtext"), "bigtext at 300 / 16");
  Object.defineProperty(w, "innerWidth", { value: 412, configurable: true }); w.dispatchEvent(new w.Event("resize"));
  assert.ok(!D.documentElement.classList.contains("bigtext"), "not at 412 / 16");
  // add an animal through the sheet: the page behind is inert while it's open, and focus comes back to the button
  const addBtn = $('main [data-act="addanimal"], .appbar [data-act="addanimal"]'); addBtn.focus(); await click(addBtn);
  assert.strictEqual($("#app").inert, true, "the page behind the sheet is inert");
  assert.ok($("#sheethost .sheet[role=dialog][aria-modal=true]"));
  const chips = [...D.querySelectorAll('#sheethost [data-act="picks"]')];
  assert.ok(chips.length === 3 && chips.every((b) => b.tagName === "BUTTON" && b.hasAttribute("aria-pressed") && !b.hasAttribute("role")), "Sex chips are toggle buttons with aria-pressed");
  assert.strictEqual($('#sheethost [data-act="picks"]').parentNode.getAttribute("role"), "group");
  await click('#sheethost [data-act="picks"][data-v="Female"]'); assert.strictEqual($('#sheethost [data-act="picks"][data-v="Female"]').getAttribute("aria-pressed"), "true", "the chip says it's pressed");
  D.getElementById("a_name").value = "Pip"; await click('#sheethost [data-act="save"]');
  assert.strictEqual($("#app").inert, false, "the page comes back after Save");
  const back = D.activeElement; assert.ok(back && (back.dataset.act === "addanimal" || back.id === "ptitle"), `focus back on Add (${back && back.outerHTML.slice(0, 60)})`);
  // Cancel from an animal's Log sheet: focus returns to the button that opened it
  await click('[data-act="animal"][data-id="pip"]');
  const lb = $('.qgrid [data-act="log"][data-kind="more"]'); lb.focus(); await click(lb);
  await click('#sheethost [data-act="close"]');
  assert.ok(D.activeElement && D.activeElement.dataset.act === "log", "Cancel puts focus back on the Log button");
  // headings: the screen title is h1, section titles are level-2 headings
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:settings"]');
  assert.ok($("#ptitle") && $("#ptitle").tagName === "H1");
  const sects = [...D.querySelectorAll("main .sect")]; assert.ok(sects.length && sects.every((x) => x.getAttribute("role") === "heading" && x.getAttribute("aria-level") === "2"), "section titles are headings");
  // icon-only buttons have labels, on every tab
  for (const t of ["animals", "today", "log", "money", "more"]) {
    await click(`[data-act="tab"][data-t="${t}"]`);
    const bad = [...D.querySelectorAll("button")].filter((b) => EMOJI_ONLY.test(b.textContent.trim() || "✕") && !b.getAttribute("aria-label"));
    assert.deepStrictEqual(bad.map((b) => b.outerHTML.slice(0, 80)), [], `${t}: icon-only buttons are named`);
  }

  // ---- Leaflitter ----
  const { boot, tick, check, done } = require("./iso-boot.js");
  const a = await boot({ freeColonies: 500 });
  const run = (svc, d) => a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: svc, service_data: d });
  for (const n of ["Alpha", "Bravo", "Charlie", "Delta"]) await run("isopod_add", { species: n, count: "20" });
  await tick(200);
  const tools = a.$('[data-isotool="tools"]'); tools.focus(); tools.click(); await tick(120);
  const dlg = a.$('[role="dialog"][aria-modal="true"]');
  check(!!dlg, "Colony Tools opens a dialog");
  const behind = [...a.sr().children].filter((x) => !x.contains(dlg) && x.tagName !== "STYLE");
  check(behind.length > 0 && behind.every((x) => x.inert === true), "everything behind the dialog is inert");
  check(dlg.contains(a.sr().activeElement), "focus moves into the dialog");
  a.$('#isotoolov .x, [data-isotool=""]').click(); await tick(150);
  check(!a.$('[role="dialog"][aria-modal="true"]') && [...a.sr().children].every((x) => !x.inert), "closing it brings the page back");
  const fe = a.sr().activeElement; check(fe && (fe.dataset.isotool === "tools" || fe.tagName === "H1"), `focus goes back to Colony Tools (${fe && fe.outerHTML.slice(0, 60)})`);
  // the Today tab: its visible name plus the count, read together
  const tt = a.$('.iso-nav [data-tab="today"]');
  check(!tt.hasAttribute("aria-label") && /Today/.test(tt.textContent) && (!tt.querySelector(".nb") || /\d+ Due/.test(tt.querySelector(".iso-vh").textContent)), "the Today tab reads Today and its count");
  // the colony page's log form
  a.$(".iso-app .nmb.k-row, .iso-app .k-pcard, .iso-app .tile").click(); await tick(150);
  check(a.$("#ev") && a.$("#ev").getAttribute("aria-label") === "What Happened" && a.$("#fdate").getAttribute("aria-label") === "Date", "the log form's select and date have names");
  // large text on the card
  Object.defineProperty(a.w, "innerWidth", { value: 300, configurable: true }); a.w.dispatchEvent(new a.w.Event("resize")); await tick(20);
  check(a.card.classList.contains("bigtext"), "bigtext on the card at large text");
  const lcss = fs.readFileSync(path.join(__dirname, "../apps/isopod/src/isolayout.js"), "utf8");
  check(/:host \.care \{ background: linear-gradient\(160deg, var\(--iso-card\)/.test(lcss) && /:host \.care \.ct \{ color: var\(--w-leaf\)/.test(lcss) && ratio("#efe6d0", "#2e1f14") >= 4.5 && ratio("#b9eaa0", "#2e1f14") >= 4.5, "the care card uses the app's brown with AA text, not the dashboard's cream");
  check(/\.frow \.fn > span \{ display: block; \}/.test(css), "Corkbark's freezer lines each get their own row");
  check(/:host\(\.bigtext\) \.iso-stats > div \{ flex-basis: calc\(50% - 4px\)/.test(lcss) /* (two per row: the strip wraps whole tiles since test5000) */ && /:host\(\.bigtext\) \.iso-app \.grid/.test(lcss) && /\.iso-vh \{/.test(lcss), "the card's large-text rules");
  done("test1183");
})().catch((e) => { console.error(e); process.exit(1); });
