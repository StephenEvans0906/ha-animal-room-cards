// QA sweep (qa30) 2, the shared app kit: a quick menu's ⌄ on a filled accent button (Corkbark's Today "Fed ⌄") is drawn in
// the button's own text color. It was the muted gray, which on Corkbark's orange is about 1.3:1 and could hardly be seen.
// On a plain tile (Siphon's "Water Change ⌄", the colony and animal tiles) it stays muted.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../apps/shared/appkit.js"), "utf8");
assert.ok(/\.k-qopen\.acc \.k-qchev svg \{ color: currentColor; \}/.test(src), "the kit: a filled accent opener's chevron follows the text color");
(async () => {
  let pw = null; try { pw = require("playwright"); } catch (e) { pw = null; }
  let browser = null; if (pw) try { browser = await pw.chromium.launch(); } catch (e) { browser = null; }
  if (browser) {
    const page = await browser.newPage();
    await page.setContent("<!doctype html><body></body>");
    await page.addScriptTag({ content: src });
    const c = await page.evaluate(() => {
      const st = document.createElement("style"); st.textContent = window.APPKIT.css + ":root{--k-muted:rgb(140,169,149)}"; document.head.appendChild(st);
      document.body.innerHTML = `<button class="k-qopen qb acc" style="color:rgb(31,16,4);background:rgb(240,163,68)"><span class="k-qlabel">Fed<span class="k-qchev" id="a"><svg class="k-svg" viewBox="0 0 24 24"><path d="M6 9.5l6 6 6-6"/></svg></span></span></button>
        <button class="k-qopen" style="color:rgb(250,250,250)"><span class="k-qlabel">Water Change<span class="k-qchev" id="b"><svg class="k-svg" viewBox="0 0 24 24"><path d="M6 9.5l6 6 6-6"/></svg></span></span></button>`;
      return ["a", "b"].map((id) => getComputedStyle(document.querySelector(`#${id} svg`)).color);
    });
    assert.strictEqual(c[0], "rgb(31, 16, 4)", `the chevron on a filled accent button has the button's text color: ${c[0]}`);
    assert.strictEqual(c[1], "rgb(140, 169, 149)", `on a plain tile it stays muted: ${c[1]}`);
    await browser.close();
    console.log("test5501: rendered in Chromium too");
  }
  console.log("test5501: all passed");
})().catch((e) => { console.error(e); process.exit(1); });
