const path=require("path"); const REPO=path.resolve(process.env.REPO||"/root/w/e18w");
const G=require(path.join(REPO,"apps/reptile/www/rgenetics.js"));
const show=(sp,d,s)=>{const r=G.pair(sp,d,s); console.log(JSON.stringify(d),"x",JSON.stringify(s)); if(!r.ok) return console.log("  ERR",r.error); r.outcomes.forEach(o=>console.log("  ",o.pct.padStart(7),o.name,o.hets.length?"["+o.hets.join(", ")+"]":"",o.from?"("+o.from+")":"")); r.warns.forEach(w=>console.log("  WARN",w)); r.notes.forEach(w=>console.log("  NOTE",w.slice(0,90)));};
const rm=(sp,m,h)=>{const r=G.readMorph(sp,m,h); console.log(sp, JSON.stringify(m), JSON.stringify(h||""), "->", JSON.stringify(r.picks), r.unknown.length?"UNKNOWN "+r.unknown.join("|"):"", "=", G.describe(sp,r.picks));};
const which=process.argv[2]||"all";
if(which==="rm"||which==="all"){
 ["Super Yellow Belly","Ivory","Super Fire","Black-Eyed Leucistic","Black Eyed Leucistic","Super Pastel","Killer Bee","Bumblebee","Snow","Super Mojave","Mojave Lesser","Blue Eyed Leucistic","BEL","Pastel 66% Het Clown","Pastel Het Clown","Pastel Het Pied 50% Het Clown","Spider Het Pied","Pied","Piebald","Pastel Clown","Lavender Albino","Albino","Purple Passion","Super Enchi Het Clown","100% Het Clown","Pos Het Clown","Het Pastel","Yellowbelly","YB","GHI","Mojo","Coral Glow","Banana"].forEach(m=>rm("bp",m));
 rm("bp","Pastel","Clown, Pied"); rm("bp","Pastel","66% Clown"); rm("bp","Pastel","Pos Clown"); rm("bp","","Het Clown 66% Pied"); rm("bp","Normal","PH Clown");
 rm("bp","Super Pastel","Super Pastel"); rm("bp","Pastel","Pastel");
 ["Tremper Albino","Tremper","Albino","Raptor","Radar","Typhoon","Total Eclipse","Blazing Blizzard","Mack Snow","Super Snow","Snow","Super Mack Snow","Mack Snow Eclipse","Super Lemon Frost","Lemon Frost","White & Yellow","W&Y","Enigma","Murphy Patternless","Patternless","Diablo Blanco","Tangerine","Hypo","Bell","Rainwater","Mack Snow Tremper Het Eclipse","Super Raptor","APTOR","Bold Stripe"].forEach(m=>rm("leo",m));
 rm("leo","Mack Snow","Tremper, Eclipse"); rm("leo","","66% Het Tremper");
}
if(which==="pair"||which==="all"){
 show("bp",{clown:"het"},{clown:"het"});
 show("bp",{clown:"vis"},{clown:"het"});
 show("bp",{clown:"66"},{clown:"66"});
 show("bp",{clown:"het"},{clown:"66"});
 show("bp",{clown:"66"},{clown:"50"});
 show("bp",{clown:"66"},{});
 show("bp",{pastel:"1"},{pastel:"1"});
 show("bp",{spider:"1"},{spider:"1"});
 show("bp",{champagne:"1"},{champagne:"1"});
 show("bp",{champagne:"2"},{});
 show("bp",{mojave:"1"},{lesser:"1"});
 show("bp",{mojave:"1",lesser:"1"},{});
 show("bp",{mojave:"1"},{phantom:"1"});
 show("bp",{fire:"1"},{fire:"1"});
 show("bp",{yellowbelly:"1"},{yellowbelly:"1"});
 show("bp",{cinnamon:"1"},{cinnamon:"1"});
 show("bp",{blackpastel:"1"},{cinnamon:"1"});
 show("bp",{spider:"1",pastel:"1"},{pastel:"1"});
 show("bp",{albino:"vis"},{axanthic:"vis"});
 show("bp",{albino:"het",axanthic:"het"},{albino:"het",axanthic:"het"});
 show("bp",{albino:"vis"},{lavender:"vis"});
 show("leo",{tremper:"het"},{bell:"het"});
 show("leo",{tremper:"vis"},{bell:"vis"});
 show("leo",{macksnow:"1"},{macksnow:"1"});
 show("leo",{macksnow:"1",eclipse:"het"},{macksnow:"1",eclipse:"vis"});
 show("leo",{tremper:"vis",eclipse:"vis",blizzard:"vis"},{tremper:"vis",eclipse:"vis",blizzard:"vis"});
 show("leo",{tremper:"vis",eclipse:"vis",macksnow:"2"},{tremper:"vis",eclipse:"vis",macksnow:"2"});
 show("leo",{enigma:"1"},{enigma:"1"});
 show("leo",{lemonfrost:"1"},{macksnow:"1"});
 show("leo",{wy:"1"},{enigma:"1"});
}
