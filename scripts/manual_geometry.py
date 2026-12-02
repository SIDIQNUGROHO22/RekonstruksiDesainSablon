"""Hand-authored geometry only. No photograph, contour extraction, or font input.

Coordinates are optical estimates from the reference, not the brand's master.
All glyphs have a common 0–100 cap-height and repeatable stroke construction.
"""
import re


def place(d, scale=1, x=0, y=0):
    """Bake uniform scale and translation into absolute SVG path coordinates."""
    tokens = re.findall(r"[MLHVQCZ]|-?\d+(?:\.\d+)?", d)
    result, command, coordinate = [], "", 0
    for token in tokens:
        if token.isalpha():
            command, coordinate = token, 0
            result.append(token)
        else:
            horizontal = command == "H" or (command != "V" and coordinate % 2 == 0)
            result.append(f"{float(token)*scale+(x if horizontal else y):.4f}")
            coordinate += 1
    return " ".join(result)


# Wordmark: deliberately heavier than the footer lettering. The final arch-N
# follows the reference instead of substituting an ordinary diagonal-N.
WORD = {
    "P": (82, "M0 100V8Q0 0 8 0H44C68 0 82 14 82 35C82 57 67 70 44 70H25V94Q25 100 19 100ZM25 23V47H42C52 47 58 43 58 35C58 27 52 23 42 23Z"),
    "O": (98, "M49 0C76.062 0 98 22.386 98 50C98 77.614 76.062 100 49 100C21.938 100 0 77.614 0 50C0 22.386 21.938 0 49 0ZM49 24C34.641 24 23 35.641 23 50C23 64.359 34.641 76 49 76C63.359 76 75 64.359 75 50C75 35.641 63.359 24 49 24Z"),
    "L": (74, "M0 8Q0 0 8 0H17Q25 0 25 8V76H66Q74 76 74 84V92Q74 100 66 100H8Q0 100 0 92Z"),
    "Y": (90, "M3 0H19Q23 0 26 5L45 35L64 5Q67 0 71 0H87Q94 0 89 8L58 57V92Q58 100 50 100H40Q32 100 32 92V57L1 8Q-4 0 3 0Z"),
    "T": (88, "M8 0H80Q88 0 88 8V16Q88 24 80 24H57V92Q57 100 49 100H39Q31 100 31 92V24H8Q0 24 0 16V8Q0 0 8 0Z"),
    "R": (92, "M0 100V8Q0 0 8 0H47C70 0 84 13 84 33C84 47 77 57 65 62L90 91Q97 100 86 100H72Q67 100 64 95L43 68H25V92Q25 100 17 100ZM25 23V45H44C54 45 60 42 60 34C60 26 54 23 44 23Z"),
    "N": (92, "M0 100V8Q0 0 8 0H48C76 0 92 16 92 44V92Q92 100 84 100H76Q68 100 68 92V44C68 30 61 24 48 24H24V92Q24 100 16 100Z"),
}
FOOT = {
    "I": (18, "M4 0H14Q18 0 18 4V96Q18 100 14 100H4Q0 100 0 96V4Q0 0 4 0Z"),
    "N": (86, "M0 100V4Q0 0 4 0H15Q18 0 21 4L68 69V4Q68 0 72 0H82Q86 0 86 4V96Q86 100 82 100H71Q68 100 65 96L18 31V96Q18 100 14 100Z"),
    "O": (100, "M50 0C77.614 0 100 22.386 100 50C100 77.614 77.614 100 50 100C22.386 100 0 77.614 0 50C0 22.386 22.386 0 50 0ZM50 18C32.327 18 18 32.327 18 50C18 67.673 32.327 82 50 82C67.673 82 82 67.673 82 50C82 32.327 67.673 18 50 18Z"),
    "V": (98, "M0 0H19L49 76L79 0H98L58 96Q56 100 52 100H46Q42 100 40 96Z"),
    "A": (100, "M0 100L40 7Q43 0 50 0Q57 0 60 7L100 100H80L70 75H30L20 100ZM37 58H63L50 26Z"),
    "T": (86, "M4 0H82Q86 0 86 4V14Q86 18 82 18H52V96Q52 100 48 100H38Q34 100 34 96V18H4Q0 18 0 14V4Q0 0 4 0Z"),
    "Y": (92, "M0 0H21L46 40L71 0H92L55 59V96Q55 100 51 100H41Q37 100 37 96V59Z"),
    "E": (76, "M4 0H72Q76 0 76 4V14Q76 18 72 18H18V41H64Q68 41 68 45V55Q68 59 64 59H18V82H72Q76 82 76 86V96Q76 100 72 100H4Q0 100 0 96V4Q0 0 4 0Z"),
    "F": (76, "M4 0H72Q76 0 76 4V14Q76 18 72 18H18V42H64Q68 42 68 46V56Q68 60 64 60H18V96Q18 100 14 100H4Q0 100 0 96V4Q0 0 4 0Z"),
    "R": (88, "M0 100V4Q0 0 4 0H45C70 0 84 12 84 32C84 48 76 58 62 62L88 100H66L42 65H18V100ZM18 18V47H43C58 47 66 43 66 32C66 22 58 18 43 18Z"),
    "S": (82, "M79 8L74 25C63 19 54 17 42 17C26 17 19 21 19 29C19 37 26 40 44 43C71 47 82 55 82 72C82 90 67 100 41 100C24 100 10 97 0 91L6 74C17 80 28 83 42 83C57 83 64 79 64 72C64 65 57 62 39 59C12 55 1 47 1 30C1 11 16 0 42 0C57 0 69 3 79 8Z"),
}


WORD_KERN = {
    ("P", "O"): -3.0,
    ("O", "L"): -2.0,
    ("L", "Y"): -11.0,
    ("Y", "T"): -9.0,
    ("T", "R"): -3.0,
    ("R", "O"): -2.0,
    ("O", "N"): -2.0,
}

FOOT_KERN = {
    ("Y", "E"): -8.0,
    ("E", "A"): -4.0,
    ("A", "R"): -2.0,
    ("R", "S"): -1.0,
    ("O", "F"): -2.0,
    ("I", "N"): 1.0,
    ("N", "N"): 1.0,
    ("N", "O"): -3.0,
    ("O", "V"): -11.0,
    ("V", "A"): -26.0,
    ("A", "T"): -18.0,
    ("T", "I"): -7.0,
    ("I", "O"): -3.0,
    ("O", "N"): -3.0,
}


def layout(text, glyphs, height, x, y, gap, word_gap=25, kern_table=None):
    """Lay out glyphs left-to-right with optical pair kerning in 100-unit em space."""
    result = []
    scale = height / 100
    kern_table = kern_table or {}
    prev_char = None
    for index, char in enumerate(text):
        if char == " ":
            x += word_gap * scale
            prev_char = None
            continue
        if prev_char is not None:
            x += (gap + kern_table.get((prev_char, char), 0.0)) * scale
        width, d = glyphs[char]
        result.append((f"letter-{index+1:02d}-{char}", place(d, scale, x, y)))
        x += width * scale
        prev_char = char
    return result, x


word_letters, ww = layout("POLYTRON", WORD, 100, 0, 0, 12.0, kern_table=WORD_KERN)
wh = 100
word_height = 70*wh/ww
top_letters, _ = layout("YEARS OF", FOOT, 52, 296, 695, 22.0, 48.0, kern_table=FOOT_KERN)
bottom_letters, _ = layout("INNOVATION", FOOT, 55, 292, 782, 24.5, kern_table=FOOT_KERN)

# Unified outer silhouette (frame + 4 + 9 + footer) with negative cutouts for
# pure even-odd compound rendering, eliminating all abutting hairline seams.
emblem_outer = "M0 0H880V920H0Z"
emblem_cutouts = [
    ("hole-top-left", "M12 12H408L12 524Z"),
    ("hole-four-counter", "M130 514H370V190Z"),
    ("hole-bottom-left-bar", "M12 588H370V630H12Z"),
    ("hole-top-center-gap", "M452 14H516L452 74Z"),
    ("hole-top-right-corner", "M798 15H865V86Q836 45 798 15Z"),
    (
        "hole-nine-bowl-and-gap",
        "M450 338V514H544Q550 514 550 520V582Q550 588 544 588H450V630H580L722 426"
        "C688 433 648 435 618 433Q610 432 615 421"
        "C628 394 652 370 682 364C774 348 836 286 836 212"
        "C836 118 762 46 666 46C568 46 494 118 494 212"
        "C494 238 501 262 512 282C524 304 502 336 476 368Z",
    ),
    ("hole-bottom-right-corner", "M682 630L868 344V630Z"),
]
symbol = (
    "M70 840L75 730Q76 721 84 716L117 700Q121 698 125 700L162 723"
    "Q169 727 169 735V768Q169 777 161 782L117 804V785Q117 780 121 778"
    "L138 768Q143 764 143 757V729Q143 719 135 720L100 738Q96 741 96 748"
    "L94 824Q94 829 88 832Z"
)
separator = "M232 681C234.209 681 236 682.791 236 685V853C236 855.209 234.209 857 232 857C229.791 857 228 855.209 228 853V685C228 682.791 229.791 681 232 681Z"
