// E13: a trusted tap in jsdom (event.isTrusted === true, as a finger's tap is on the phone), so the apps' double-tap guards
// (which ignore scripted clicks: ev.isTrusted / card._tapTrusted) are on. Uses jsdom's own fireAnEvent from REPO's jsdom.
const path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/e13w");
const utils = require(path.join(REPO, "node_modules/jsdom/lib/jsdom/living/generated/utils.js"));
const { fireAnEvent } = require(path.join(REPO, "node_modules/jsdom/lib/jsdom/living/helpers/events.js"));
const ME = require(path.join(REPO, "node_modules/jsdom/lib/jsdom/living/generated/MouseEvent.js"));
const tapT = (el) => { if (!el) throw new Error("nothing to tap"); fireAnEvent("click", utils.implForWrapper(el), ME, { bubbles: true, cancelable: true, composed: true, detail: 1 }); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// two taps on the same spot `gap` ms apart (the second lands on whatever is there then, found again by `find` when given)
async function doubleTap(el, gap = 120, find = null) { tapT(el); await sleep(gap); const el2 = find ? find() : el; if (el2 && el2.isConnected) tapT(el2); await sleep(400); return !!(el2 && el2.isConnected); }
module.exports = { tapT, doubleTap, sleep };
