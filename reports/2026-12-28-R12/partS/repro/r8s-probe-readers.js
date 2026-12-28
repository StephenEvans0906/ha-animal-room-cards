const path=require("path"),REPO=process.env.REPO||"/root/w/r12wS";const {boot}=require(path.join(REPO,"test/app-boot.js"));
(async()=>{const h=await boot({});const A=h.w.ARC;
for(const v of ["1e3","1E3","2.5e1","1,5","½"]) console.log("readNum count",JSON.stringify(v),JSON.stringify(A.readNum(v,"count","Count")), "price",JSON.stringify(A.readNum(v,"money","Price")));
for(const s of ["1,5 gal","999999 gal","40g Breeder","1e3 gal","0 gal"]) console.log("rawTankGal size",JSON.stringify(s),A.rawTankGal({name:"x",size:s}));
console.log(Object.keys(A.NUM_RULES).join(","), JSON.stringify(A.NUM_RULES.vol||A.NUM_RULES.size||null));
process.exit(0);})();
