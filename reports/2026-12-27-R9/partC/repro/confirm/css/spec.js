const {JSDOM}=require(process.env.REPO+"/node_modules/jsdom");
const dom=new JSDOM(`<style>.kv span:first-child{color:grey}.neg{color:red}</style><div class="kv"><span id="n">Name</span><span><span id="d" class="neg">x</span></span></div>`);
const w=dom.window,g=id=>w.getComputedStyle(w.document.getElementById(id)).color;console.log("name",g("n"),"due",g("d"));
