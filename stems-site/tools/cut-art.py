"""Cuts the STEMS artwork into the pieces the site uses.

    python3 tools/cut-art.py path/to/Untitled_Artwork.jpg

Needs Pillow, numpy and potrace. Writes to static/art and src/lib/letters.json.
Run it again if the artist sends a new version with the same layout.
"""
import io, json, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageCms, ImageDraw, ImageFilter

Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "static/art"
OUT.mkdir(parents=True, exist_ok=True)

# The artwork is in Display P3; browsers get plain sRGB files.
art = Image.open(sys.argv[1])
art = ImageCms.profileToProfile(
    art, ImageCms.ImageCmsProfile(io.BytesIO(art.info["icc_profile"])),
    ImageCms.createProfile("sRGB"), outputMode="RGB")
W = art.width
INK = np.array(art.getpixel((2155, 9141)), float)  # inside a punched hole
print("ink", INK)
for name, at in dict(red=(600, 420), yellow=(700, 7000), green=(1500, 4000), teal=(1700, 2500),
                     steel=(1400, 4510), pipe=(860, 1925)).items():
    print(name, "#%02x%02x%02x" % art.getpixel(at))


def crop(x0, y0, x1, y1):
    return art.crop((round(x0), round(y0), round(x1), round(y1)))


pool = ThreadPoolExecutor()


def save(im, name, width=None):
    """Writes a piece, alongside the others: encoding is the slow part."""
    pool.submit(write, im, name, width).add_done_callback(lambda job: job.result())


def write(im, name, width):
    if width and width < im.width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(OUT / f"{name}.webp", quality=86, method=6, alpha_quality=90)
    print(name, im.size, (OUT / f"{name}.webp").stat().st_size // 1024, "KB")


def unmix(im, colour, region=None):
    """Makes a flat colour see-through, keeping the soft edge of the ink lines
    beside it. `region`: a mask limiting where that is done."""
    rgba = np.array(im.convert("RGBA")).astype(float)
    rgb, c = rgba[..., :3], np.array(colour, float)
    flat = np.abs(rgb - c).max(-1) < 9
    if region is not None:
        flat &= region
    near = np.array(Image.fromarray((flat * 255).astype("uint8")).filter(ImageFilter.MaxFilter(9))) > 0
    d = INK - c
    t = np.clip(((rgb - c) @ d) / (d @ d), 0, 1)
    off = np.linalg.norm(rgb - (c + t[..., None] * d), axis=-1)
    edge = near & (off < 26)
    rgba[edge, :3] = INK
    rgba[edge, 3] = np.minimum(rgba[edge, 3], t[edge] * 255)
    rgba[flat, 3] = 0
    return Image.fromarray(rgba.round().astype("uint8"), "RGBA")


def flood(im, seeds, thresh=40):
    """The area reached from the seeds without crossing an ink line."""
    work = im.convert("RGB").copy()
    for s in seeds:
        ImageDraw.floodfill(work, s, (255, 0, 255), thresh=thresh)
    return np.array(work)[..., 1] == 0


WHITE = (255, 255, 255)
# Coordinates below are in 1400ths of the artwork's width (A), and 1100ths for
# the lower part (C), as read off previews.
A = W / 1400
C = W / 1100
B0, C0 = 4200, 7850
green = art.getpixel((1500, 4000))
teal = art.getpixel((1700, 2500))

# Stray pen marks on the flat panels, painted over; and the picture's first few
# columns, which are blank, filled from the ones beside them.
pen = ImageDraw.Draw(art)
for (x0, y0, x1, y1), unit, top in (
    ((475, 1625, 1355, 1950), A, 0), ((475, 1950, 1290, 2050), A, 0), ((4, 1640, 46, 1900), A, 0),
    ((580, 1130, 1150, 1455), A, 0), ((376, 176, 1012, 597), A, B0),
    ((212, 1078, 688, 1600), A, B0), ((712, 1078, 1204, 1600), A, B0),
    ((256, 440, 848, 1862), C, C0), ((172, 1722, 932, 1862), C, C0)):
    box = [x0 * unit, top + y0 * unit, x1 * unit, top + y1 * unit]
    pen.rectangle(box, fill=art.getpixel((round((box[0] + box[2]) / 2), round(box[1] + 4))))
art.paste(art.crop((10, 0, 11, art.height)).resize((10, art.height)), (0, 0))

# 1. Loose pieces for the other pages and for phones.
# The word ABOUT on its own, without the pipes above it or the panel it runs into.
ax, ay = 188, 1055
about = crop(ax * A, ay * A, 580 * A, 1292 * A)
right = np.zeros((about.height, about.width), bool)
right[:, round((500 - ax) * A):] = True
about = np.array(unmix(unmix(about, teal, right), WHITE))
for x0, y0, x1, y1 in ((0, 0, 336 - ax, 1136 - ay), (336 - ax, 0, 353 - ax, 1116 - ay), (353 - ax, 0, 372 - ax, 1066 - ay), (495 - ax, 1223 - ay, 999, 999),
                       (512 - ax, 0, 999, 1073 - ay), (557 - ax, 1121 - ay, 999, 999)):
    about[round(y0 * A):round(y1 * A), round(x0 * A):round(x1 * A), 3] = 0
save(Image.fromarray(about), "about", 760)

badge = crop(48 * A, 1658 * A, 456 * A, 2078 * A)
save(unmix(badge, green), "camp-badge", 700)


def piece(name, x0, y0, x1, y1, width=None, drop=()):
    im = crop(x0, y0, x1, y1)
    for colour in (WHITE, *drop):
        im = unmix(im, colour)
    save(im, name, width)
    return im


piece("tangle-right", 1100 * A, B0 + 5 * A, 1372 * A, B0 + 330 * A)
piece("fringe-left", 50 * A, B0 + 872 * A, 199 * A, B0 + 1662 * A)
piece("fringe-right", 1214 * A, B0 + 885 * A, 1372 * A, B0 + 1745 * A)
piece("bar-right", 800 * C, C0 + 14 * C, 992 * C, C0 + 135 * C, drop=(teal,))
piece("bar-left", 108 * C, C0 + 112 * C, 262 * C, C0 + 264 * C, drop=(teal,))
piece("tangle-row", 115 * C, C0 + 298 * C, 985 * C, C0 + 425 * C, 1700)
# The cords, tall enough that they can repeat down a long sheet.
for name, x0, x1 in (("cord-left", 14, 256), ("cord-right", 854, 1082)):
    im = crop(x0 * C, C0 + 488 * C, x1 * C, C0 + 1722 * C)
    im = unmix(unmix(im, WHITE), green)
    tall = Image.new("RGBA", (im.width, round(1366 * C)))
    tall.paste(im, (0, 0))
    if name == "cord-left":  # the end of the tangle above the sheet
        tall.paste((0, 0, 0, 0), (0, 0, round(146 * C), round(14 * C)))
    save(tall, name, 420)
# 2. The home page's long picture, in three parts that butt together. The monitor
# and its pipe, between the camp and the paper, are painted out and the gap
# closed. This comes after the loose pieces above, as some are cut from round it.
CAMP_END, PAPER = 4370, 5740


def clear_monitor():
    pen = ImageDraw.Draw(art)
    # Below the camp's edge: the top of the knots round the monitor.
    pen.polygon([(0, 4300), (1500, 4300), (1815, 4280), (2068, 4243), (2303, 4200), (2537, 4122),
                 (2732, 4045), (2732, 5400), (0, 5400)], fill=WHITE)
    # Above the stripes: the pipe. The line along their top is found from below,
    # smoothed over the pipe's joints, and drawn again with its two corners.
    dark = np.array(art.crop((0, 5700, W, 5900)).convert("L")) < 110
    xs = range(420, 2370)
    under = np.array([170 - np.argmax(dark[170::-1, x]) for x in xs])
    top = [(x, 5696.5 + np.median(under[max(0, n - 60):n + 61])) for n, x in enumerate(xs)]
    line = [(377, 5925), (377, 5860), (395, 5856), *top[::15], (2387, 5845), (2381, 5890), (2373, 5918), (2367, 5945)]
    fill_in = [(377, 5906), (377, 5860), (395, 5856), (425, 5853), (425, 5906)]
    above = [(0, 5400), (0, 5906), (377, 5906), *line[1:-1], (2371, 5930), (W, 5930), (W, 5400)]
    x0, y0, size, k = 0, 5400, (W, 560), 4

    def paint(colour, draw):
        mask = Image.new("L", (size[0] * k, size[1] * k))
        draw(ImageDraw.Draw(mask), lambda points: [((x - x0) * k, (y - y0) * k) for x, y in points])
        art.paste(colour, (x0, y0), mask.resize(size, Image.LANCZOS))

    paint(art.getpixel((440, 5900)), lambda d, at: d.polygon(at(fill_in), fill=255))
    paint(WHITE, lambda d, at: d.polygon(at(above), fill=255))
    paint(tuple(INK.astype(int).tolist()), lambda d, at: d.line(at(line), fill=255, width=7 * k, joint="curve"))


clear_monitor()
for n, (y0, y1) in enumerate([(24, 2700), (2700, CAMP_END), (PAPER, 7850)], 1):
    save(crop(0, y0, W, y1), f"home-{n}")
    save(crop(0, y0, W, y1), f"home-{n}-small", 1400)

# The striped header with its bank of cloud.
stripes = crop(130 * A, B0 + 843 * A, 1272 * A, B0 + 1068 * A)
# See-through beside the stripes, down to the cloud: the pipes and tangles there
# are other pieces.
stripes = np.array(stripes.convert("RGBA"))
yy, xx = np.mgrid[:stripes.shape[0], :stripes.shape[1]] / A
xx, yy = xx + 130, yy + 843
stripes[(xx < 191) & (yy < 1012), 3] = 0
stripes[(xx > 1214) & (yy < 1042) & (np.hypot(xx - 1195, yy - 1016) > 74), 3] = 0
save(Image.fromarray(stripes), "stripes", 1600)

# The cloud bank: everything under its line, line included.
bank = crop(0, B0 + 1640 * A, W, B0 + 1880 * A)
bw, bh = bank.size
np_b = np.array(bank.convert("L"))
closed = Image.fromarray(np_b).filter(ImageFilter.MinFilter(9)).convert("RGB")
inside = flood(closed, [(bw // 2, bh - 5)], 60)
grown = Image.fromarray((inside * 255).astype("uint8")).filter(ImageFilter.MaxFilter(21))
mask = np.array(grown.filter(ImageFilter.GaussianBlur(1)))
cloud = np.dstack([np.repeat(np.maximum(np_b, 0)[..., None], 3, -1), mask])
save(Image.fromarray(cloud.astype("uint8"), "RGBA"), "clouds")

# 3. The badge's bubble letters as outlines, so they are sharp at any size.
box = (55 * A, 1660 * A, 455 * A, 1910 * A)
lettering = crop(*box)
letters = {}
for name, seed, colour in (("s1", (75, 300), "red"), ("t", (180, 130), "teal"), ("s2", (650, 320), "red"),
                           ("m", (575, 130), "teal"), ("e", (300, 180), "yellow")):
    got = flood(lettering, [seed], 90)
    big = Image.fromarray((~got * 255).astype("uint8")).resize(
        (lettering.width * 4, lettering.height * 4), Image.LANCZOS).filter(ImageFilter.GaussianBlur(4))
    with tempfile.NamedTemporaryFile(suffix=".pbm") as f:
        big.convert("1", dither=Image.Dither.NONE).save(f.name)
        svg = subprocess.run(["potrace", "-s", "--flat", "-t", "300", "-O", "2", "-a", "1.3", "-o", "-", f.name],
                             capture_output=True, text=True, check=True).stdout
    d = re.search(r'<path d="([^"]+)"', svg, re.S).group(1).replace("\n", " ")
    tr = re.search(r'transform="([^"]+)"', svg).group(1)
    letters[name] = dict(d=d, colour=colour, transform=tr)
    print(name, got.sum(), len(d))
(ROOT / "src/lib").mkdir(parents=True, exist_ok=True)
(ROOT / "src/lib/letters.json").write_text(
    json.dumps(dict(width=lettering.width * 4, height=lettering.height * 4, letters=letters), indent=1))
pool.shutdown()
