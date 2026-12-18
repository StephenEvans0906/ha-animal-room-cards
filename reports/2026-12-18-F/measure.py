# Rough text widths with Inter SemiBold/Regular (close to Android's Roboto; Roboto is a little narrower).
from PIL import ImageFont
SB="/usr/share/fonts/opentype/inter/Inter-SemiBold.otf"; RG="/usr/share/fonts/opentype/inter/Inter-Regular.otf"
EMOJI=1.2  # an emoji is about 1.2em wide
def w(text, px, bold=True):
    f=ImageFont.truetype(SB if bold else RG, size=int(round(px*10)))
    n=0; plain=""
    for ch in text:
        if ord(ch)>0x2000 and ch not in "·–—…›×−": n+=1
        else: plain+=ch
    return f.getlength(plain)/10 + n*EMOJI*px
cases=[
 # (what, text, font px at 100%, bold, available content width at 320, at 412)
 ("First-tank WC button", "🔔 Remind Me Every 7 Days", 16, True, 118, 164),
 ("First-tank WC button", "📋 Just Track (No Reminders)", 16, True, 118, 164),
 ("Quick log button", "💧 30% WC", 16, True, 122, 106),
 ("Quick log button", "🍽️ Fed", 16, True, 122, 106),
 ("Quick log button", "🧪 Dosed", 16, True, 122, 106),
 ("Dose button (named)", "🧪 Seachem Prime", 16, True, 122, 106),
 ("Tank popup label (kv, no wrap)", "Last Water Change", 14.9, False, 272, 364),
 ("Tank popup label (kv, no wrap)", "Last Filter Clean", 14.9, False, 272, 364),
 ("Tank popup label (kv, no wrap)", "Food At The Current Rate", 14.9, False, 272, 364),
 ("Tank details label (kv, no wrap)", "Equipment Notes", 14.9, False, 272, 364),
]
for what,t,px,b,a320,a412 in cases:
    for scale in (1.0,1.3):
        width=w(t,px*scale,b)
        print(f"{what:34s} {t!r:34s} x{scale}: {width:6.0f}px  fits 320? {'yes' if width<=a320 else 'NO ('+str(a320)+')'}  fits 412? {'yes' if width<=a412 else 'NO ('+str(a412)+')'}")
