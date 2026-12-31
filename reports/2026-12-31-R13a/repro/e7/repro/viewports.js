// E7: the sizes tested (CSS px = iPad points / Android dp) and their system insets.
// iPad: status bar 24 on top, home indicator 20 at the bottom (no notch). Split View / Slide Over keep the iPad's height.
// iPhone landscape: notch side 59, home indicator 21, no status bar. Android: status 24-32, gesture bar 24-48.
const VPS = [
  { tag: "phone320", w: 320, h: 568, t: 20, b: 0, l: 0, r: 0, ios: true, note: "iPhone SE (1st) / a 320 px Android" },
  { tag: "slide320", w: 320, h: 1194, t: 24, b: 20, l: 0, r: 0, ios: true, note: "iPad 11\" portrait: Slide Over / 1/3 Split View" },
  { tag: "split507", w: 507, h: 1194, t: 24, b: 20, l: 0, r: 0, ios: true, note: "iPad 11\" portrait: 2/3 Split View" },
  { tag: "split694", w: 694, h: 1032, t: 24, b: 20, l: 0, r: 0, ios: true, note: "iPad 13\" landscape: 1/2 Split View" },
  { tag: "split809", w: 809, h: 834, t: 24, b: 20, l: 0, r: 0, ios: true, note: "iPad 11\" landscape: 2/3 Split View" },
  { tag: "ipad11p", w: 834, h: 1194, t: 24, b: 20, l: 0, r: 0, ios: true, note: "iPad 11\" portrait" },
  { tag: "ipad11l", w: 1194, h: 834, t: 24, b: 20, l: 0, r: 0, ios: true, note: "iPad 11\" landscape" },
  { tag: "ipad13p", w: 1032, h: 1376, t: 24, b: 20, l: 0, r: 0, ios: true, note: "iPad 13\" portrait" },
  { tag: "ipad13l", w: 1376, h: 1032, t: 24, b: 20, l: 0, r: 0, ios: true, note: "iPad 13\" landscape" },
  { tag: "iphoneL", w: 932, h: 430, t: 0, b: 21, l: 59, r: 59, ios: true, note: "iPhone Pro Max held sideways" },
  { tag: "androidL", w: 915, h: 412, t: 24, b: 0, l: 0, r: 48, ios: false, note: "Android phone held sideways (3-button bar on the right)" },
  { tag: "foldCover", w: 344, h: 882, t: 40, b: 24, l: 0, r: 0, ios: false, note: "Z Fold cover" },
  { tag: "foldInner", w: 884, h: 1104, t: 32, b: 70, l: 0, r: 0, ios: false, note: "Z Fold open, taskbar" },
  { tag: "foldLand", w: 1104, h: 884, t: 24, b: 70, l: 36, r: 0, ios: false, note: "Z Fold open sideways" },
  { tag: "tab10p", w: 800, h: 1280, t: 24, b: 48, l: 0, r: 0, ios: false, note: "Android 10\" tablet upright" },
];
module.exports = { VPS };
