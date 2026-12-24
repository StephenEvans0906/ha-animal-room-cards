// Sample tanks for the Share Tank tests (test350-353) and the sample images in docs/playbook/share-card-samples/.
// photoScene() runs in a browser page: it paints a stand-in "aquarium photo" (no real photo is kept in the repo).
exports.TODAY = "2026-12-23";
exports.planted = {
  name: "The Jungle", group: "Fish", volume: 29, volumeUnit: "gal", dims: "30 × 12 × 18 in", started: "2025-11-06", today: "2026-12-23",
  livestock: [{ name: "Harlequin Rasbora", count: 8 }, { name: "Neon Tetra", count: 12 }, { name: "Panda Corydoras", count: 6 }, { name: "Otocinclus", count: 3 }, { name: "Nerite Snail", count: 2 }, { name: "Betta", count: 0 }],
  plants: ["Java Fern", "Monte Carlo", "Rotala Rotundifolia", "Cryptocoryne Wendtii", "Amazon Sword", "Anubias Nana Petite", "Christmas Moss"],
  gear: [{ name: "Chihiros WRGB II", kind: "light" }, { name: "Fluval 307", kind: "canister" }, { name: "Pressurized CO2", kind: "co2" }],
  births: 14, wcs: 52,
};
exports.shrimp = {
  name: "Blue Dream Colony", group: "Shrimp", line: "Blue Dream", volume: 10, volumeUnit: "gal", started: "2024-03-02", today: "2026-12-23",
  livestock: [{ name: "Blue Dream", count: 120 }, { name: "Ramshorn Snail", count: 9 }], est: 340,
  plants: ["Java Moss", "Subwassertang", "Red Root Floater"], births: 260, wcs: 118,
};
// long names, emoji and accents, a huge stock list
exports.huge = {
  name: "Señor Peña's Ridiculously Enormous Amazonian Blackwater Biotope 🐠🌿 Extravaganza", group: "Fish", volume: 125, volumeUnit: "gal",
  dims: "72 × 18 × 21 in", started: "2021-01-15", today: "2026-12-23",
  livestock: Array.from({ length: 24 }, (_, i) => ({ name: ["Cardinal Tetra", "Rummy Nose Tetra", "Apistogramma Agassizii", "Corydoras Sterbai", "Marbled Hatchetfish", "Pencilfish", "Ember Tetra", "Bristlenose Pleco", "Kuhli Loach", "Angelfish", "Discus", "Glass Catfish"][i % 12] + (i >= 12 ? ` Morph ${i}` : ""), count: 40 - i })),
  plants: Array.from({ length: 22 }, (_, i) => `Plant Number ${i + 1}`),
  gear: [{ name: "Fluval FX6 Canister Filter With Spray Bar", kind: "canister" }, { name: "Twinstar 1200SA", kind: "light" }],
  births: 3, wcs: 600,
};
// the playbook samples, on Stephen's photos in store/photos/ (stock and dates are sample data)
exports.samples = {
  betta: { name: "Planted Community", group: "Fish", volume: 40, volumeUnit: "gal", dims: "36 × 18 × 16 in", started: "2024-06-14", today: "2026-12-23",
    livestock: [{ name: "Harlequin Rasbora", count: 8 }, { name: "Otocinclus", count: 5 }, { name: "Nerite Snail", count: 3 }],
    plants: ["Rotala Rotundifolia", "Ludwigia Repens", "Hygrophila Polysperma", "Staurogyne Repens", "Alternanthera Reineckii", "Water Sprite"],
    gear: [{ name: "Fluval Plant 3.0", kind: "light" }, { name: "Aquaclear 70", kind: "hob" }], births: 0, wcs: 96 },
  crayfish: { name: "Blue Lobster Lair", group: "Invert", volume: 40, volumeUnit: "gal", dims: "36 × 18 × 16 in", started: "2025-02-08", today: "2026-12-23",
    livestock: [{ name: "Blue Crayfish", count: 1 }, { name: "Endler", count: 14 }, { name: "Cherry Shrimp", count: 30 }],
    plants: ["Java Fern", "Water Wisteria", "Christmas Moss", "Hornwort"], gear: [{ name: "Fluval 407", kind: "canister" }], births: 38, wcs: 61 },
  axolotl: { name: "Axolotl Ledges", group: "Amphibian", volume: 40, volumeUnit: "gal", dims: "36 × 18 × 16 in", started: "2025-09-20", today: "2026-12-23",
    livestock: [{ name: "Axolotl", count: 1 }], plants: ["Monte Carlo", "Java Moss", "Java Fern", "Hygrophila", "Moss Ball"], gear: [{ name: "Chiller", kind: "chiller" }], births: 0, wcs: 44 },
};
exports.bare = { name: "Q", group: "Other", today: "2026-12-23", livestock: [], plants: [] };

// runs in the page: a painted stand-in photo (a planted tank), as a JPEG data URL
exports.photoScene = (w, h, seed) => {
  let s = seed || 7; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d");
  let g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#2d6f7a"); g.addColorStop(0.55, "#1c4b52"); g.addColorStop(1, "#0d2427");
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  g = x.createRadialGradient(w * 0.45, -h * 0.1, 10, w * 0.45, -h * 0.1, h * 1.1); g.addColorStop(0, "rgba(255,255,220,.45)"); g.addColorStop(1, "rgba(255,255,220,0)");
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 9; i++) { x.fillStyle = `rgba(255,255,230,${0.03 + R() * 0.05})`; const cx = R() * w; x.beginPath(); x.moveTo(cx - 20, 0); x.lineTo(cx + 30, 0); x.lineTo(cx + 160 + R() * 120, h); x.lineTo(cx + 40, h); x.fill(); }
  // background stems
  for (let i = 0; i < 70; i++) {
    const bx = R() * w, top = h * (0.15 + R() * 0.45), hue = 95 + R() * 40;
    x.strokeStyle = `hsla(${hue},55%,${28 + R() * 22}%,.9)`; x.lineWidth = 3 + R() * 5;
    x.beginPath(); x.moveTo(bx, h); x.bezierCurveTo(bx + (R() - 0.5) * 80, h * 0.7, bx + (R() - 0.5) * 120, top + 60, bx + (R() - 0.5) * 60, top); x.stroke();
    for (let k = 0; k < 10; k++) { const t = k / 10, ly = h - (h - top) * t, lx = bx + (R() - 0.5) * 40; x.fillStyle = `hsla(${hue + (R() - 0.5) * 30},60%,${30 + R() * 25}%,.85)`; x.beginPath(); x.ellipse(lx, ly, 14 + R() * 10, 4 + R() * 3, (R() - 0.5) * 1.6, 0, 7); x.fill(); }
  }
  // red rotala tops
  for (let i = 0; i < 26; i++) { const bx = w * (0.62 + R() * 0.3), by = h * (0.3 + R() * 0.2); x.fillStyle = `hsla(${8 + R() * 20},70%,${45 + R() * 15}%,.9)`; x.beginPath(); x.ellipse(bx, by, 10 + R() * 8, 5, R() * 3, 0, 7); x.fill(); }
  // driftwood
  x.strokeStyle = "#4a3426"; x.lineCap = "round";
  for (let i = 0; i < 5; i++) { x.lineWidth = 26 - i * 4; x.beginPath(); x.moveTo(w * 0.18, h * 0.86); x.bezierCurveTo(w * 0.3, h * (0.6 - i * 0.05), w * 0.4, h * (0.5 - i * 0.04), w * (0.48 + i * 0.07), h * (0.35 + R() * 0.1)); x.stroke(); }
  // carpet and sand
  x.fillStyle = "#c9b48a"; x.beginPath(); x.moveTo(0, h * 0.9); x.bezierCurveTo(w * 0.3, h * 0.86, w * 0.7, h * 0.93, w, h * 0.88); x.lineTo(w, h); x.lineTo(0, h); x.fill();
  for (let i = 0; i < 900; i++) { x.fillStyle = `hsla(${100 + R() * 30},65%,${35 + R() * 20}%,.9)`; x.beginPath(); x.arc(R() * w * 0.7, h * (0.86 + R() * 0.07), 3 + R() * 4, 0, 7); x.fill(); }
  // rocks
  for (let i = 0; i < 4; i++) { x.fillStyle = `hsl(200,8%,${40 + R() * 20}%)`; x.beginPath(); x.ellipse(w * (0.66 + i * 0.08), h * 0.88, 50 + R() * 40, 30 + R() * 20, 0, Math.PI, 0); x.fill(); }
  // fish
  for (let i = 0; i < 18; i++) {
    const fx = w * (0.1 + R() * 0.8), fy = h * (0.2 + R() * 0.5), z = 10 + R() * 10, dir = R() > 0.5 ? 1 : -1;
    x.save(); x.translate(fx, fy); x.scale(dir, 1);
    x.fillStyle = "#cfe9f5"; x.beginPath(); x.ellipse(0, 0, z * 1.6, z * 0.5, 0, 0, 7); x.fill();
    x.fillStyle = "#1ec0ff"; x.fillRect(-z * 0.6, -z * 0.16, z * 1.7, z * 0.2);
    x.fillStyle = "#ff3b3b"; x.fillRect(-z * 1.2, z * 0.04, z * 1.1, z * 0.22);
    x.fillStyle = "#cfe9f5"; x.beginPath(); x.moveTo(-z * 1.5, 0); x.lineTo(-z * 2.3, -z * 0.5); x.lineTo(-z * 2.3, z * 0.5); x.fill();
    x.restore();
  }
  // a soft vignette
  g = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.45)");
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  return c.toDataURL("image/jpeg", 0.88);
};
