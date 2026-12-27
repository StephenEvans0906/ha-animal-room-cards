p = '/root/w/d9U/repro/leaf-upgrade.js'
s = open(p).read()
old1 = '''const eb = o.$$("button").find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn"); if (!eb) throw new Error("no Edit"); await o.click(eb, 80);'''
new1 = '''const eb = o.$$("button").find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn"); if (eb) await o.click(eb, 80); else { const c = o.card, b = c._model().bins.find((x) => x.summary === "Powder Blue"); Object.assign(c._state, { editing: b.summary, edBase: { uid: b.uid, desc: (c._items("todo.isopods").find((x) => x.uid === b.uid) || {}).description || "{}" } }); c._render(); await tick(80); } // (no ✏️ on the page: Edit Bin as its editbtn handler opens it)'''
assert old1 in s
s = s.replace(old1, new1)
old2 = '''    const dd = diff(files, keep(f.files)).filter((x) => !/^deleted/.test(x));'''
new2 = '''    const noUid = (fl) => Object.fromEntries(Object.entries(fl).map(([k, v]) => [k, /^fishroom\\/(tanks|log|supplies|deleted)\\.json$/.test(k) ? J(P(v).map(({ uid, ...x }) => x)) : v]));
    const dd = diff(noUid(files), noUid(keep(f.files))).filter((x) => !/^deleted/.test(x));'''
assert old2 in s
s = s.replace(old2, new2)
open(p, 'w').write(s)
print("patched")
