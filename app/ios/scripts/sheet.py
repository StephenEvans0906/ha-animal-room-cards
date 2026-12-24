"""Puts the simulator's screenshots on contact sheets: sheet.py <shots> <out>. widgets.jpg (every widget, by size), app.jpg."""
import glob, os, sys
from PIL import Image, ImageDraw, ImageFont
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
def font(n):
    for f in ("/System/Library/Fonts/SFNS.ttf", "/System/Library/Fonts/Helvetica.ttc", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
        try: return ImageFont.truetype(f, n)
        except OSError: pass
    return ImageFont.load_default()
def sheet(files, name, width, scale, back, ink):
    if not files: return
    pics, x, y, row, pad, cap = [], 24, 24, 0, 24, 26
    for f in files:
        im = Image.open(f).convert("RGBA"); im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
        if x + im.width + pad > width: x, y, row = 24, y + row + cap + pad, 0
        pics.append((im, x, y, os.path.basename(f)[:-4])); x += im.width + pad; row = max(row, im.height)
    s = Image.new("RGB", (width, y + row + cap + pad), back); d = ImageDraw.Draw(s); ft = font(16)
    for im, px, py, n in pics:
        d.text((px, py), n, fill=ink, font=ft); s.paste(im, (px, py + cap), im)
    s.save(os.path.join(out, name), quality=86)
kinds = ["today", "nextup", "tank", "water"]
for k in kinds:
    w = sorted(glob.glob(f"{src}/widgets/{k}-*-17.png"), key=lambda f: (["small", "medium", "large"].index(f.split("-")[-2]), f))
    sheet(w, f"widgets-{k}.jpg", 2100, 0.5, (196, 208, 214), (30, 45, 55))
sheet(sorted(glob.glob(f"{src}/widgets/*-se.png"), key=lambda f: (["small", "medium", "large"].index(f.split("-")[-2]), f)), "widgets-small-iphone.jpg", 2600, 0.42, (24, 30, 34), (190, 205, 210))
num = lambda f: (os.path.basename(f).split("-")[0], int(os.path.basename(f).split("-")[1]))
sheet(sorted(glob.glob(f"{src}/app/*.png"), key=num), "app.jpg", 2200, 0.32, (24, 30, 34), (190, 205, 210))
print(sorted(os.listdir(out)))
