const H = require("./h.js");
(async () => {
  H.setNow(H.localMs("2026-12-31T23:58:00"));
  const T = H.localToday();
  const h = await H.bootApp({ tanks: [H.tk("alpha")], log: [H.lg("alpha", "treat", H.addD(T, -1), { id: "c1", what: "Paraguard", days: 3 })] });
  console.log(T, h.txt(h.tile("Alpha")));
  H.done();
})();
