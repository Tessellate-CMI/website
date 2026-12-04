"""Lift each tee's print off its photo, and measure the shirt.

For every cut-out (src/lib/assets/merch/*.webp): the shirt's colour is the
median of the shirt; the print is what differs from it by more than a
threshold, inside the chest (clear of the collar label, the sleeves and the
hem). Writes prints/<name>.webp (the print alone, on transparency) and prints
a JSON line per tee: shirt colour, and the print's box relative to the torso
(u across the torso, -1 left .. 1 right; v up from the hem, 0 .. 1 at the
shoulder line).
usage: python3 -I tools/merch/prints.py src/lib/assets/merch src/lib/assets/merch/prints [preview.png]
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

src, dst = Path(sys.argv[1]), Path(sys.argv[2])
preview = sys.argv[3] if len(sys.argv) > 3 else None
dst.mkdir(parents=True, exist_ok=True)
# A fold in the cloth only darkens or lightens the shirt's own colour; a print
# changes the colour. So a pixel is print when it is off the line through the
# shirt's colour (residual), or much darker or lighter along it (s). On a
# near-black shirt everything printed is far from it, so plain distance does.

shown = []
for f in sorted(src.glob('*.webp')):
    key = f.name[:2]
    im = Image.open(f).convert('RGBA')
    a = np.asarray(im).astype(np.float32)
    rgb = a[..., :3]
    shirt = a[..., 3] > 200
    h, w = shirt.shape
    ys, xs = np.nonzero(shirt)
    top, bottom = ys.min(), ys.max()
    # The torso: the shirt's extent on a row below the sleeves.
    row = int(top + 0.72 * (bottom - top))
    cols = np.nonzero(shirt[row])[0]
    left, right = cols.min(), cols.max()
    # The shoulder line: where the torso's edge meets the sleeve, roughly a
    # fifth of the way down; the collar is the shirt's top.
    shoulder = top + 0.06 * (bottom - top)
    colour = np.median(rgb[shirt], axis=0)
    lum = 0.299 * colour[0] + 0.587 * colour[1] + 0.114 * colour[2]
    if lum < 40:
        ink = np.sqrt(((rgb - colour) ** 2).sum(axis=2)) > 70
    else:
        s = (rgb @ colour) / (colour @ colour)
        resid = np.sqrt(((rgb - s[..., None] * colour) ** 2).sum(axis=2))
        if lum > 150:
            ink = (resid > 38) | (s < 0.45)
        else:
            ink = (resid > 48) | (s < 0.5) | (s > 2.0)
    chest = np.zeros_like(shirt)
    tw = right - left
    chest[int(top + 0.13 * (bottom - top)):int(bottom - 0.05 * (bottom - top)),
          int(left + 0.06 * tw):int(right - 0.06 * tw)] = True
    mask = ink & shirt & chest
    # Connected pieces (4-neighbour labelling, done simply).
    label = np.zeros((h, w), np.int32)
    n = 0
    sizes = {}
    for y0, x0 in zip(*np.nonzero(mask)):
        if label[y0, x0]:
            continue
        n += 1
        stack = [(y0, x0)]
        label[y0, x0] = n
        count = 0
        while stack:
            y, x = stack.pop()
            count += 1
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ny, nx = y + dy, x + dx
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not label[ny, nx]:
                    label[ny, nx] = n
                    stack.append((ny, nx))
        sizes[n] = count
    keep = {k for k, c in sizes.items() if c >= 8}
    mask = np.isin(label, list(keep))
    # The print is one cluster: grow every piece, and keep the pieces whose
    # grown area joins the biggest cluster (stray creases fall away).
    grown = np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(15))) > 127
    glabel = np.zeros((h, w), np.int32)
    gs = {}
    gn = 0
    for y0, x0 in zip(*np.nonzero(grown)):
        if glabel[y0, x0]:
            continue
        gn += 1
        stack = [(y0, x0)]
        glabel[y0, x0] = gn
        count = 0
        while stack:
            y, x = stack.pop()
            count += 1
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ny, nx = y + dy, x + dx
                if 0 <= ny < h and 0 <= nx < w and grown[ny, nx] and not glabel[ny, nx]:
                    glabel[ny, nx] = gn
                    stack.append((ny, nx))
        gs[gn] = count
    big = max(gs.values())
    mask &= np.isin(glabel, [k for k, c in gs.items() if c >= 0.06 * big])
    pys, pxs = np.nonzero(mask)
    y0, y1, x0, x1 = pys.min(), pys.max() + 1, pxs.min(), pxs.max() + 1
    pad = 3
    y0, x0 = max(0, y0 - pad), max(0, x0 - pad)
    y1, x1 = min(h, y1 + pad), min(w, x1 + pad)
    alpha = Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))
    out = np.dstack([rgb, np.asarray(alpha).astype(np.float32)])[y0:y1, x0:x1].clip(0, 255).astype(np.uint8)
    img = Image.fromarray(out, 'RGBA')
    name = f.stem.replace('-tee', '')
    img.save(dst / f'{name}.webp', 'WEBP', quality=88, method=6)
    cx = (left + right) / 2
    half = tw / 2
    box = {
        'u0': round((x0 - cx) / half, 3),
        'u1': round((x1 - cx) / half, 3),
        'v0': round((bottom - y1) / (bottom - shoulder), 3),
        'v1': round((bottom - y0) / (bottom - shoulder), 3),
    }
    # The shirt's colour in light: the median is pulled down by the folds'
    # shadows, so take the cloth (not the print) at its 70th percentile along
    # its own colour.
    cloth = shirt & ~mask
    along = (rgb[cloth] @ colour) / (colour @ colour)
    lit = (colour * np.percentile(along, 70)).clip(0, 255)
    hexc = '#%02x%02x%02x' % tuple(int(c) for c in lit)
    print(json.dumps({'name': name, 'colour': hexc, **box}))
    shown.append((img, hexc))

if preview:
    tw = 260
    sheet = Image.new('RGB', (tw * 4, tw * 2), (193, 239, 237))
    for i, (img, hexc) in enumerate(shown):
        cell = Image.new('RGB', (tw - 10, tw - 10), hexc)
        k = min((tw - 30) / img.width, (tw - 30) / img.height)
        p = img.resize((max(1, int(img.width * k)), max(1, int(img.height * k))))
        cell.paste(p, ((cell.width - p.width) // 2, (cell.height - p.height) // 2), p)
        sheet.paste(cell, ((i % 4) * tw + 5, (i // 4) * tw + 5))
    sheet.save(preview)
