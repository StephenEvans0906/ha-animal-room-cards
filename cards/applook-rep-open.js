// Corkbark on the dashboard, part 1 of 3 (build/applook-rep.json; docs/design/applook/rep.md). This file and
// cards/applook-rep-close.js go around Corkbark's own files (rapp.js and the parts it needs) in dist/app-look.js: they
// become ONE function, never run on the dashboard page itself. cards/applook-rep.js runs it once per card, inside the
// card's own frame, with that frame's window and document, so Corkbark's screens run exactly as in the app and none of
// their globals (window.ReptileLogic, window.ARC, the shared kit...) touch the dashboard's (the main bundle's stay as they are).
// Concatenate the list in order (then minify the whole, if at all): this file alone is not valid JavaScript.
(window.CorkbarkDash = window.CorkbarkDash || {}).source = function (window, document, self, globalThis, location, localStorage, navigator, getComputedStyle, fetch, setTimeout, clearTimeout, setInterval, clearInterval, requestAnimationFrame, cancelAnimationFrame, matchMedia, scrollTo) {
