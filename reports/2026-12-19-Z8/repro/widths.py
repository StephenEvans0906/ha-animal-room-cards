# Z8: text that can't wrap (white-space: nowrap) or long single words, measured with the Inter font's real glyph widths
# (close to Android's Roboto; Roboto is a little narrower), against the room the CSS gives it at 320 px and 412 px wide,
# at 100% and 200% font. jsdom has no layout: these are ESTIMATES from the CSS, not rendered boxes.
# Room: the app's #cardhost pads 8 px; the card (ha-card) pads 20 px + 1 px border; a popup's overlay pads 8 px and the
# modal 16 px + 1 px border. So text room = 320-2*8-2*21 = 262 px on the page, 320-2*8-2*17 = 270 px in a popup (412: 354 / 362).
# Run: python3 widths.py   Output: ../out/widths.txt
import os
from PIL import ImageFont
SB = "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf"; RG = "/usr/share/fonts/opentype/inter/Inter-Regular.otf"
EMOJI = 1.2
def w(text, px, bold=True):
    f = ImageFont.truetype(SB if bold else RG, size=int(round(px * 10)))
    n = 0; plain = ""
    for ch in text:
        if ord(ch) > 0x2000 and ch not in "·–—…›×−": n += 1
        elif ch == "\ufe0f": pass
        else: plain += ch
    return f.getlength(plain) / 10 + n * EMOJI * px
PAGE = {320: 262, 412: 354}; POP = {320: 270, 412: 362}
rows = []
def case(what, text, px, bold, room, note=""):
    for vw in (320, 412):
        for sc in (1, 2):
            r = room(vw); tw = w(text, px * sc, bold)
            rows.append((what, text, vw, sc, round(tw), round(r), "OVER" if tw > r else "ok", note))
# 1. "Tap Again To Delete" (.del nowrap, .9em of 16) next to ✏️ (40 px) in a log line inside the tank popup
case("Armed delete on a log line (nowrap) + ✏️ 40px", "Tap Again To Delete", 14.4, True, lambda vw: POP[vw] - 40 - 2 - 16)
# 2. Section heading button (nowrap) on the main page, beside the heading "Shrimp" (1.05em, bold) with an 8 px gap; the row wraps, so the button alone must fit
case("'💧 Change All Shrimp Tanks' (.sect2 > button nowrap, .85em)", "💧 Change All Shrimp Tanks", 13.6, True, lambda vw: PAGE[vw] - 2 * 10)
# 3. quick buttons (.quick.three, wrap allowed, overflow-wrap anywhere): the longest single word must fit one third
third = lambda vw: (POP[vw] - 16) / 3 - 8
for word in ["Easy Green", "Paraguard", "Excel", "Filter", "Dosed"]:
    case(f"Quick button word '{word}' (one of three columns)", word, 16, True, third, "breaks mid-word when OVER")
# 4. Money popup amounts (.pos/.neg nowrap) beside a label
case("Money '−$1,234.56' (.neg nowrap)", "−$1,234.56", 14.9, True, lambda vw: POP[vw] * 0.75)
# 5. Edit Tank header: 'Save' button (padding 16+16, min 40) + ✕ (40) beside the title (title may wrap; flex 1 1 12ch)
case("Edit Tank title next to Save + ✕ (title gets the rest)", "Edit Community 40 Breeder", 21.6, True, lambda vw: POP[vw] - (w("Save", 16, True) + 32 + 8 + 40 + 8), "title wraps (flex-wrap on .mhead)")
# 6. tile status line on the main page (bold), long values
case("Tile status 'WC Overdue 12d · Next Feed Due Today'", "WC Overdue 12d", 16, True, lambda vw: PAGE[vw] - 2 * 13 - 4)
# 7. header buttons row (.hbtns wraps): each button alone
for b in ["🧾 Purchase", "💵 Sale", "➕ Tank"]:
    case(f"Header button '{b}'", b, 13.8, True, lambda vw: PAGE[vw])
# 8. phone reminder text (Android notification, one line ~ 36 chars before it folds; largeBody now set)
out = ["what | text | width px | scale | text px | room px | fits", "---|---|---|---|---|---|---"]
for r in rows: out.append(" | ".join(str(x) for x in r))
os.makedirs(os.path.join(os.path.dirname(__file__), "..", "out"), exist_ok=True)
open(os.path.join(os.path.dirname(__file__), "..", "out", "widths.txt"), "w").write("\n".join(out) + "\n")
print("\n".join(out))
