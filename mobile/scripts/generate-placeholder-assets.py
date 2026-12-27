"""Génère les icônes PLACEHOLDER d'Izivey (à remplacer par le design définitif).

Dessin géométrique simple (un « i » blanc sur fond sarcelle #14666B, couleur
primaire du thème) : aucun fichier de police requis. Relancer après
modification : python3 scripts/generate-placeholder-assets.py
"""
from pathlib import Path

from PIL import Image, ImageDraw

TEAL = (0x14, 0x66, 0x6B, 255)
WHITE = (255, 255, 255, 255)
OUT = Path(__file__).resolve().parent.parent / "assets"
OUT.mkdir(exist_ok=True)


def draw_i(draw, cx, dot_cy, dot_r, stem_x0, stem_y0, stem_x1, stem_y1):
    draw.ellipse([cx - dot_r, dot_cy - dot_r, cx + dot_r, dot_cy + dot_r], fill=WHITE)
    draw.rounded_rectangle(
        [stem_x0, stem_y0, stem_x1, stem_y1],
        radius=(stem_x1 - stem_x0) // 2,
        fill=WHITE,
    )


# Icône applicative 1024 (le masque arrondi iOS est appliqué par le système).
icon = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
draw = ImageDraw.Draw(icon)
draw.rounded_rectangle([0, 0, 1024, 1024], radius=230, fill=TEAL)
draw_i(draw, 512, 320, 68, 462, 430, 562, 820)
icon.save(OUT / "icon.png")

# Icône adaptative Android : fond plein, glyphe dans la zone sûre centrale.
adaptive = Image.new("RGBA", (1024, 1024), TEAL)
draw = ImageDraw.Draw(adaptive)
draw_i(draw, 512, 360, 55, 469, 450, 555, 730)
adaptive.save(OUT / "adaptive-icon.png")

# Splash : glyphe blanc sur transparent (fond sarcelle via app.json, mode contain).
splash = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
draw = ImageDraw.Draw(splash)
draw_i(draw, 512, 300, 75, 457, 410, 567, 830)
splash.save(OUT / "splash.png")

print("OK:", sorted(p.name for p in OUT.glob("*.png")))
