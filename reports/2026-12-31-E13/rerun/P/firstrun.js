// P / the app killed during the first-run flow, then opened again.
// a. Try Sample Tanks, killed part-way through writing them (every write after the Nth fails, as when the process dies)
// b. the first tank (Add Tank with the "Water Change Reminders?" panel), killed while saving
// c. Home Assistant sign-in: the app is killed while the sign-in page is open, then opened by the sign-in link
const { boot, fakeHA, rec, tick, J, authFile } = require("./harness");
const P = JSON.parse;
const copy = (f) => JSON.parse(JSON.stringify(f));
const killAfter = (n) => { let k = 0; return async () => { if (++k > n) { const e = new Error("process killed"); throw e; } }; };

(async () => {
  const out = [];
  // ---- a. samples ----
  for (const n of [3, 9, 20]) {
    const files = {};
    const h = await boot({ files, onWrite: killAfter(n) });
    const welcome = !!h.R().textContent.match(/Try Sample Tanks/);
    h.w.document.dispatchEvent(new h.w.CustomEvent("siphon-samples")); await tick(800);
    const left = copy(files); h.w.close();
    const g = await boot({ files: left });
    const tanks = g.lists("tanks").map((x) => x.summary), log = g.lists("log").length;
    const txt = g.R().textContent;
    const offer = /Try Sample Tanks/.test(txt), clear = [...g.R().querySelectorAll("button")].find((b) => /Clear/.test(b.textContent));
    out.push(`a. samples, killed after ${n} writes (welcome shown first: ${welcome}): reopened with tanks [${tanks.join(", ")}], ${log} log · Try Sample Tanks offered ${offer} · Clear button ${clear ? `"${clear.textContent.trim()}"` : "none"} · msg "${g.msg()}" · toast "${g.toast()}"`);
    if (clear) {
      clear.click(); await tick(100); const c2 = [...g.R().querySelectorAll("button")].find((b) => /Clear|Tap Again/.test(b.textContent)); if (c2) c2.click(); await tick(500);
      out.push(`   after Clear (2 taps): tanks ${g.lists("tanks").length}, log ${g.lists("log").length}, deletion markers ${g.lists("deleted").length} · Try Sample Tanks offered again ${/Try Sample Tanks/.test(g.R().textContent)}`);
    }
    g.w.close();
  }
  // ---- b. first tank ----
  for (const n of [0, 1, 2, 3]) {
    const files = {};
    const h = await boot({ files });
    const add = [...h.R().querySelectorAll("button")].find((b) => /Add.*Tank|Tank/.test(b.textContent) && !/Sample/.test(b.textContent));
    add.click(); await tick();
    const R = h.R(); const name = R.querySelector("#ov input"); name.value = "My First Tank"; name.dispatchEvent(new h.w.Event("input", { bubbles: true }));
    const remind = [...R.querySelectorAll("#ov button")].find((b) => /Remind Me/.test(b.textContent)); if (remind) remind.click(); await tick();
    let k = 0; h.files.__dummy = ""; // count writes from here
    const origWrite = h.w.Capacitor.Plugins.Filesystem.writeFile;
    h.w.Capacitor.Plugins.Filesystem.writeFile = async (a) => { if (++k > n) throw new Error("process killed"); return origWrite(a); };
    h.R().getElementById("edsave").click(); await tick(500);
    const left = copy(files); delete left.__dummy; h.w.close();
    const g = await boot({ files: left });
    const t = g.lists("tanks"); const panel = /Water Change Reminders\?/.test((() => { const b = [...g.R().querySelectorAll("button")].find((x) => /Tank/.test(x.textContent) && !/Sample/.test(x.textContent)); if (b) b.click(); return g.R().textContent; })());
    out.push(`b. first tank, killed after ${n} of its writes (panel used: ${!!remind}): reopened with ${t.length} tank(s)${t.length ? ` (wcDays ${P(t[0].description).wcDays})` : ""} · panel offered again ${panel} · msg "${g.msg()}"`);
    g.w.close();
  }
  // ---- c. sign-in ----
  {
    const ha = fakeHA({});
    const files = { "fishroom/tanks.json": J([rec("Planted 29", { id: "p29", name: "Planted 29", group: "Fish", wcDays: 7, livestock: [] })]) };
    const http = async (r) => (/auth\/token/.test(r.url) ? { status: 200, data: { access_token: "A", refresh_token: "R", expires_in: 1800 } } : { status: 404, data: "" });
    const h = await boot({ files, owner: true, ha, http });
    h.$("dataopen").click(); h.$("ha_url").value = "abc.ui.nabu.casa"; h.$("ha_signin").click(); for (let i = 0; i < 40 && !files["fishroom/ha-auth-pending.json"]; i++) await tick(50);
    const pend = P(files["fishroom/ha-auth-pending.json"]);
    const left = copy(files); h.w.close(); // killed while the sign-in page is open
    const url = `app.siphon.tanks://auth-callback?code=C1&state=${pend.state}`;
    // cold start by the link: Android delivers it as the launch URL and as an appUrlOpen event
    const lateBase = copy(left);
    const g = await boot({ files: left, owner: true, ha, http, launchUrl: url, settle: 50 });
    await g.fire("appUrlOpen", { url }, 50);
    await tick(800);
    out.push(`c. killed during sign-in, opened by the link: signed in ${!!(g.files["fishroom/ha-auth.json"] || "").trim()} · token requests ${g.http.filter((r) => /auth\/token/.test(r.url)).length} · plan shown ${g.shown("sync_plan")} · msg "${g.msg()}"`);
    g.w.close();
    // the same, but the link arrives 20 minutes later (person was slow in the browser)
    const late = lateBase; const pp = P(late["fishroom/ha-auth-pending.json"]); pp.at -= 20 * 60000; late["fishroom/ha-auth-pending.json"] = J(pp);
    const z = await boot({ files: late, owner: true, ha, http, launchUrl: url });
    await tick(500);
    out.push(`   link 20 min later: signed in ${!!(z.files["fishroom/ha-auth.json"] || "").trim()} · view ${["ha_out", "ha_wait", "ha_in"].find((v) => z.shown(v))} · msg "${z.msg()}"`);
    z.w.close();
  }
  console.log(out.join("\n"));
  require("fs").mkdirSync(__dirname + "/out", { recursive: true });
  require("fs").writeFileSync(__dirname + "/out/firstrun.txt", out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
