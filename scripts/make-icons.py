"""Erzeugt alle App-Icons aus design/icon-source.png.

Aufruf: python3 scripts/make-icons.py
- "any"-Icons: rosa Fläche ohne weißen Rand, Ecken transparent abgerundet.
- "maskable" (Android schneidet Kreis/Quadrat zu): Quadrat leicht verkleinert,
  so dass der Schriftzug in der sicheren Zone liegt.
"""
from PIL import Image, ImageDraw, ImageFilter

SRC = 'design/icon-source.png'
# Rosa Fläche im Original (ohne weißen Rand) und Eckradius – einmal ausgemessen.
BOX = (63, 71, 1190, 1185)
RADIUS = 273
INSET = 100  # so weit nach innen, dass keine weißen Ecken mehr enthalten sind
MASKABLE_SCALE = 0.94

src = Image.open(SRC).convert('RGB')
x0, y0, x1, y1 = BOX
side = min(x1 - x0, y1 - y0)
cx, cy = (x0 + x1) // 2, (y0 + y1) // 2

# --- any: Quadrat mit transparenten runden Ecken
sq = src.crop((cx - side // 2, cy - side // 2, cx + side // 2, cy + side // 2)).convert('RGBA')
mask = Image.new('L', sq.size, 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, sq.size[0] - 1, sq.size[1] - 1), RADIUS, fill=255)
sq.putalpha(mask)

# --- maskable: ganzes Quadrat leicht verkleinert. Bei runder Maske liegt alles in der
# rosa Fläche; für eckigere Masken füllt ein weichgezeichneter Hintergrund die Ecken.
full = 1024
content = round(full * MASKABLE_SCALE)
pad = (full - content) // 2
maskable = sq.crop((INSET, INSET, side - INSET, side - INSET)).convert('RGB').resize((full, full)).filter(ImageFilter.GaussianBlur(50))
small = sq.resize((content, content), Image.LANCZOS)
maskable.paste(small, (pad, pad), small)

def save(img, size, path):
    img.resize((size, size), Image.LANCZOS).save(path, optimize=True)

save(sq, 192, 'public/pwa-192.png')
save(sq, 512, 'public/pwa-512.png')
save(sq, 64, 'public/favicon.png')
save(maskable, 512, 'public/pwa-maskable-512.png')
save(maskable, 180, 'public/apple-touch-icon.png')
print('Icons erzeugt.')
