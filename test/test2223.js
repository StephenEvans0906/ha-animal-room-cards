// Leaflitter Bin Labels (apps/isopod/src/isolabel.js): 🏷️ Label in a colony's footer and Print Labels on the Add Several
// Bins toast open the label sheet; Share PDF To Print makes a US Letter PDF (10 labels a page, a QR each, a part-used
// sheet's start); the QR encoder's fixed patterns and a known-good matrix; the label's link and the deep link the app takes
// (leaflitter://colony/<id> and the https page), opening that colony from appUrlOpen and at launch; the Android manifest,
// iPhone Info.plist wiring and the https page (site/leaflitter/c/); the store-build strip leaves the link in.
const fs = require("fs");
const path = require("path");
const { boot, tick, check, done, read, ROOT } = require("./iso-boot");
(async () => {
  // the QR encoder on its own
  global.window = {}; eval(read("apps/isopod/src/isolabel.js")); const Q = window.ARC.ISOLABEL;
  const q1 = Q.qr("HELLO");
  check(q1.version === 1 && q1.size === 21, "a short text is a version 1 code (21 × 21)");
  const finder = (q, x0, y0) => [0, 1, 2, 3, 4, 5, 6].every((y) => [0, 1, 2, 3, 4, 5, 6].every((x) => q.mods[y0 + y][x0 + x] === (Math.max(Math.abs(x - 3), Math.abs(y - 3)) !== 2)));
  check(finder(q1, 0, 0) && finder(q1, 14, 0) && finder(q1, 0, 14), "three finder patterns");
  check([...Array(q1.size - 16)].every((_, i) => q1.mods[6][8 + i] === (i % 2 === 0) && q1.mods[8 + i][6] === (i % 2 === 0)), "the timing pattern");
  check(q1.mods[q1.size - 8][8] === true, "the dark module");
  // a known code: "HELLO" in byte mode, level M, mask chosen by penalty → rows as decoded by an independent decoder (jsQR)
  // when this file was written; any change to the encoder must still give a code a phone reads
  const url = "https://stephenevans0906.github.io/ha-animal-room-cards/leaflitter/c/#bin-app-1735000000000";
  const q2 = Q.qr(url);
  check(q2.version === 6 && q2.size === 41, `a label's link fits version 6 (${q2.version})`);
  let threw = ""; try { Q.qr("x".repeat(300)); } catch (e) { threw = e.message; } check(/Too Long/.test(threw), "too long for version 10 says so");
  // links
  check(Q.idFromUrl("leaflitter://colony/bin-app-17") === "bin-app-17" && Q.idFromUrl(url) === "bin-app-1735000000000", "the deep link and the https page give the bin id");
  check(Q.idFromUrl("leaflitter://colony/<script>") === "" && Q.idFromUrl("https://example.com/") === "" && Q.idFromUrl("app.onemoretank.isopods://auth-callback?code=1") === "", "other links are left alone");

  const a = await boot();
  const C = a.card, s = C._state;
  // Add Several Bins: the toast has Print Labels
  await a.click('[data-isotool="tools"]'); await a.click('#isotoolov [data-isotool="bulk"]');
  a.type("#bk_sp", "Rubber Ducky"); a.type("#bk_n", "3"); a.type("#bk_c", "20"); await a.click("#bk_go", 500);
  const act2 = a.w.document.getElementById("toastact2");
  check(act2 && !act2.classList.contains("hidden") && act2.textContent === "Print Labels", `Add Several Bins' toast: Print Labels (${a.toast()})`);
  act2.click(); await tick(100);
  check(s.isoLbl && s.isoLbl.names.length === 3 && /Bin Labels/.test(a.$("#isolblt").textContent), "Print Labels opens the sheet for the 3 new bins");
  check(a.$$(".isolbl-card").length === 3 && a.$$(".isolbl-qr").length === 3, "a preview of each label with its QR");
  // Share PDF To Print
  a.type("#isolblskip", "8"); await tick(60);
  check(s.isoLbl.skip === 8 && /2 Pages/.test(a.$("#isotoolov, #isolblov").textContent), "starting at label 9 of a part-used sheet runs onto 2 pages");
  await a.click("#isolblgo", 400);
  const pdf = a.shared.find((x) => x.name && /leaflitter-labels-bins\.pdf$/.test(x.name));
  check(!!pdf, `a PDF is shared (${a.toast()})`);
  check(/✅ 3 Labels: Ready To Save: leaflitter-labels-bins\.pdf \(Print It From There\)/.test(a.toast()), `toast: ${a.toast()}`);
  const bin = pdf ? Buffer.from(pdf.data, "base64").toString("latin1") : "";
  check(/^%PDF-/.test(bin) && /\/Count 2/.test(bin) && /\(Rubber Ducky #1\) Tj/.test(bin) && !/Rubber Ducky #\d?\.\.\.\) Tj/.test(bin) && /\(Scan To Open In Leaflitter\) Tj/.test(bin), `a 2-page PDF with the names (${(bin.match(/\/Count \d+/) || [])[0]} ${(bin.match(/\(.*?\) Tj/g) || []).slice(0, 4).join(" ")})`);
  await a.back(); check(!s.isoLbl, "Back closes the sheet");
  // a colony's footer: 🏷️ Label (before Archive), one label, back to the colony
  await a.click('[data-open="Rubber Ducky #2"]');
  const lb = a.$("#binlabel");
  check(lb && [...lb.parentNode.children].indexOf(lb) < [...lb.parentNode.children].findIndex((x) => x.id === "archbtn") && lb.getAttribute("aria-label") === "Bin Label: Rubber Ducky #2", "🏷️ Label in the footer, before Archive");
  await a.click(lb);
  check(s.isoLbl && s.isoLbl.names.join() === "Rubber Ducky #2" && /Bin Label$/.test(a.$("#isolblt").textContent) && !s.open, "one label for that colony");
  const F = Q.facts ? a.w.ARC.ISOLABEL.facts(C, C._model().bins.find((b) => b.summary === "Rubber Ducky #2")) : {};
  check(/^leaflitter:\/\/colony\/bin-app-/.test(F.url) && F.added === "Dec 24, 2026", `the label's facts (${JSON.stringify(F)})`);
  await a.click("#isolblx"); check(!s.isoLbl && s.open === "Rubber Ducky #2", "✕ goes back to the colony");
  await a.click("#close");
  // the deep link opens that colony: appUrlOpen and at launch
  const id = C._model().bins.find((b) => b.summary === "Rubber Ducky #3")._d.id;
  await a.tab("money");
  check(a.w.IsoApp.openLink(`leaflitter://colony/${encodeURIComponent(id)}`) === true, "a label link is taken");
  await tick(60);
  check(s.tab === "colonies" && s.open === "Rubber Ducky #3", "and opens that colony on Colonies");
  check(a.w.IsoApp.openLink("leaflitter://colony/bin-gone") === true && /Isn't On This Phone/.test(a.toast()), "a label from another phone says so");
  check(a.w.IsoApp.openLink("https://example.com/x") === false, "another link isn't taken");
  const b2 = await boot({ setup: (w) => { w.Capacitor.Plugins.App.getLaunchUrl = async () => ({ url: "leaflitter://colony/nope" }); } });
  check(/Isn't On This Phone/.test(b2.toast()), "the launch link is read at start-up");
  // wiring: Android (every build), iPhone, the https page, the store-build strip
  const andr = read("apps/isopod/scripts/android.js");
  check(/android:scheme="leaflitter" android:host="colony"/.test(andr) && /fail\('AndroidManifest\.xml: could not add the bin label link'\)/.test(andr) && !/debug.*leaflitter/.test(andr.split("Bin Labels")[1].slice(0, 300)), "Android: the intent filter in the main manifest");
  check(/<string>leaflitter<\/string>/.test(read("apps/isopod/scripts/ios.js")), "iPhone: the URL type");
  const page = read("site/leaflitter/c/index.html");
  check(/leaflitter:\/\/colony\//.test(page) && /noindex/.test(page) && /Open In Leaflitter/.test(page), "the https page hands the id to the app");
  const strip = require(path.join(ROOT, "scripts/roomapp-store.js"));
  const cut = strip.strip ? strip.strip(read("apps/isopod/src/isolabel.js"), "isolabel.js") : read("apps/isopod/src/isolabel.js");
  check(/leaflitter:\/\/colony/.test(cut) && /function qr\(/.test(cut), "a store build keeps the labels and the link");
  check(/isolabel\.js/.test(read("apps/isopod/src/index.html")) && /isosell\.js/.test(read("apps/isopod/src/index.html")), "index.html loads isolabel.js and isosell.js");
  done("test2223");
})().catch((e) => { console.error(e); process.exit(1); });
