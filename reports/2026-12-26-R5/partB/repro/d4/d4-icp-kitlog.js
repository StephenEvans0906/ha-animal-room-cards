// D4: a home test-kit log whose headings are element symbols (Ca, Mg, K, I, Sr, Fe, B, Cu): taken for ICP lab results?
// And what its Iodine / Iron / Copper kit readings (ppm) are stored as.
const L = require("./lib.js"); const { I } = L; const fs = require("fs"), path = require("path");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
(async () => {
  for (const h of ["Date,Alk,Ca,Mg,K,I,Sr,Fe,B,Cu,NO3,PO4", "Date,Alkalinity,Calcium,Magnesium,Potassium,Iodine,Strontium,Iron,Boron,Nitrate,Phosphate"]) {
    const text = `${h}\n12/01/2026,8.3,430,1350,400,0.06,8,0.01,4.5,0,5,0.05\n`;
    const an = I.analyze({ name: "x", rows: I.parseDelimited(text).rows });
    const x = await L.runImport({ name: "kit.csv", text });
    const e = x.log[0] || {};
    say(`${h}\n  icp: ${JSON.stringify(an.icp)} (Siphon Free stops at the Pro sheet when set) · stored iodine ${e.p_c_iodine}, iron ${e.p_c_iron}; tank params ${JSON.stringify(JSON.parse(x.lists.tanks[0].description).waterParams.filter((w) => /iodine|iron/.test(w.k)))}`);
  }
  fs.writeFileSync(path.join(__dirname, "../../out/d4/d4-icp-kitlog.txt"), lines.join("\n") + "\n");
})();
