# Draws the tiling ground, foliage and spray textures in textures/. Needs numpy, scipy and pillow:
#   python tools/make_textures.py [name ...]      (no names = all)
# Each ground surface is a height field first; colour, cavity shading and the normal map all come from it, so bumps and
# colour line up. Tiles are periodic. One tile covers 2.75 m of track.
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'textures')
S = 1024
Y, X = np.mgrid[0:S, 0:S].astype(np.float64)
blur = lambda a, s: gaussian_filter(a, s, mode='wrap')
norm = lambda a: (a - a.min()) / (a.max() - a.min())
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255

def fbm(rng, sigma, octaves=5, gain=.5):
    out = 0
    for o in range(octaves):
        n = blur(rng.standard_normal((S, S)), sigma / 2 ** o)
        out = out + n / n.std() * gain ** o
    return out / np.std(out)

def warp(a, dx, dy):
    return map_coordinates(a, [(Y + dy) % S, (X + dx) % S], order=1, mode='grid-wrap')

def stones(rng, n, dx=0, dy=0):
    """Rounded, tilted pebbles: (height 0-1 inside each stone, stone id)."""
    p = rng.random((n, 2)) * S
    d, i = cKDTree(p, boxsize=S).query(np.stack([(X + dx) % S, (Y + dy) % S], -1).reshape(-1, 2), k=2, workers=-1)
    r = S / np.sqrt(n)
    edge = ((d[:, 1] - d[:, 0]) / r).reshape(S, S)
    i = i[:, 0].reshape(S, S)
    tilt = rng.uniform(-.35, .35, (n, 2))
    off = ((np.stack([X, Y], -1) - p[i] + S / 2) % S - S / 2) / r
    h = np.sqrt(np.clip(1 - (1 - np.clip(edge * 1.7, 0, 1)) ** 2, 0, 1))
    return h * (1 + (off * tilt[i]).sum(-1)), i

def save(name, col, h, bump, q=82):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * bump
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * bump
    l = np.sqrt(dx * dx + dy * dy + 1)
    nrm = np.stack([-dx / l, dy / l, 1 / l], -1) * .5 + .5
    cav = np.clip(1 + (h - blur(h, 6)) * .9 / (h.std() + 1e-6) * .22, .45, 1.35)
    img = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
    img(col * cav[..., None]).save(f'{OUT}/{name}.webp', quality=q, method=6)
    img(nrm).save(f'{OUT}/{name}_n.webp', quality=88, method=6, use_sharp_yuv=True)
    if name != 'grass':  # heights for parallax mapping, white = top
        lo, hi = np.percentile(h, (.5, 99.5)); img(np.clip((blur(h, 1) - lo) / (hi - lo), 0, 1)).resize((S // 2, S // 2), Image.LANCZOS).convert('RGB').save(f'{OUT}/{name}_h.webp', quality=82, method=6)

def pick(rng, n, cols, jitter=.12):
    c = np.array([rgb(k) for k in cols])[rng.integers(len(cols), size=n)]
    return c * rng.uniform(1 - jitter, 1 + jitter, (n, 1))

def tarmac():
    r = np.random.default_rng(1); h, i = stones(r, 26000); h2, i2 = stones(r, 5200)
    keep = r.random(5200) < .3; big = h2 * keep[i2]
    col = pick(r, 26000, ['#4a4b4d', '#55565a', '#5f5d5a', '#434447', '#6b6862', '#505358'], .16)[i]
    col = np.where((big > .35)[..., None], pick(r, 5200, ['#6c6a66', '#5c5e62', '#77736b'])[i2], col)
    H = np.maximum(h * .75, big); bind = step(.45, .1, H); col = col * (1 - bind[..., None]) + rgb('#2a2a2c') * bind[..., None]
    patch = fbm(r, 110, 4); worn = step(.3, 1.6, patch); col = col * (1 + .07 * np.clip(patch, -2, 2))[..., None]
    w = fbm(r, 40, 4) * 26; e, _ = stones(r, 5, w, np.roll(w, 300, 0)); crack = step(.085, .02, e) * step(-.2, .8, fbm(r, 90, 3))
    H = H * (1 - .45 * worn) * (1 - crack) - crack * 1.2; col = col * (1 - .6 * crack)[..., None]
    save('tarmac', col, blur(H, .6), 1.5)

def gravel():
    r = np.random.default_rng(2); H = fbm(r, 70, 4) * .12; col = np.ones((S, S, 3)) * rgb('#6d5c46') * (1 + .1 * fbm(r, 5, 3))[..., None]
    pal = ['#8f7f68', '#a39277', '#77695a', '#b5a78e', '#6a5e52', '#988a7a', '#85735a', '#c2b59c']
    for n, sz, dens in ((16000, .25, .8), (4200, .5, .62), (1100, .95, .42), (300, 1.5, .16)):
        w = fbm(r, 9, 3) * 2.5; h, i = stones(r, n, w, np.roll(w, 99, 1)); on = (r.random(n) < dens)[i] & (h > .3); hh = h * sz + .1
        top = on & (hh > H); c = pick(r, n, pal, .2)[i] * (1 + .06 * fbm(r, 2.2, 2))[..., None]
        col[top] = (c * (.62 + .45 * np.clip(h, 0, 1))[..., None])[top]; H = np.where(top, hh, H)
    save('gravel', col, blur(H, .7), 5.5, 80)

def dirt():
    r = np.random.default_rng(3); H = fbm(r, 60, 7, .56) * .5
    rut = fbm(r, 26, 3); rut = blur(rut, (2.5, 60)); H = H + rut / rut.std() * .35
    col = rgb('#7a5236') * (1 + .10 * np.clip(H, -2, 2) + .05 * fbm(r, 2, 2))[..., None]; col = col * (1 + fbm(r, 130, 2)[..., None] * np.array([.05, .06, .08]))
    h, i = stones(r, 5200); on = (r.random(5200) < .16)[i] & (h > .4); col[on] = (pick(r, 5200, ['#8d6a4c', '#6b4a33', '#9a7f64', '#7d6a58'], .2)[i])[on]
    save('dirt', col, blur(H + on * h * .55, .8), 2.6)

def mud():
    r = np.random.default_rng(4); H = fbm(r, 48, 6, .5) * .6; rut = blur(fbm(r, 22, 3), (4, 80)); H = H + rut / rut.std() * .65
    lug = np.sin(X / S * 2 * np.pi * 34 + np.where(np.abs((Y / S * 3) % 1 - .5) < .14, 1, 0) * 2) * step(.17, .12, np.abs((Y / S * 3) % 1 - .5)); H = H + .28 * lug * step(-.6, .6, fbm(r, 80, 2))
    col = rgb('#4b3625') * (1 + .16 * np.clip(H, -2, 2) + .05 * fbm(r, 2.5, 3))[..., None]
    save('mud', col, blur(H, 1.6), 3.4)

def sand():
    r = np.random.default_rng(5); w = fbm(r, 90, 3) * 24; rip = np.sin((Y + w) / S * 2 * np.pi * 26 + fbm(r, 40, 3) * .8)
    H = norm(rip) ** 1.4 * .9 * (.55 + .45 * step(-1, 1, fbm(r, 110, 2))) + fbm(r, 30, 5) * .22 + r.standard_normal((S, S)) * .07
    col = rgb('#b59a70') * (1 + .05 * np.clip(H, -2, 2) + .035 * r.standard_normal((S, S)) + .04 * fbm(r, 80, 3))[..., None]
    save('sand', col, blur(H, 1.0), 2.4)

def grass():
    r = np.random.default_rng(6); c = Image.new('RGB', (S, S), '#2c3318'); hi = Image.new('F', (S, S), 0); dc, dh = ImageDraw.Draw(c), ImageDraw.Draw(hi)
    pal = [rgb(k) for k in ('#4c6128', '#5a7030', '#667a37', '#425523', '#74803f', '#8a8a4c', '#4a5f2c')]; clump = fbm(r, 30, 4); n = 52000
    for k in range(n):
        x, y = r.random(2) * S; f = k / n; cl = clump[int(y), int(x)]; a = r.uniform(0, 6.283); L = r.uniform(9, 24) * (1 + .25 * cl)
        x2, y2 = x + np.cos(a) * L, y + np.sin(a) * L; col = pal[r.integers(len(pal))] * (.5 + .55 * f) * r.uniform(.85, 1.15) * (1 + .1 * cl)
        t = tuple(int(np.clip(v, 0, 1) * 255) for v in col); wd = 2 if r.random() < .55 else 1
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                if -30 < x + ox < S + 30 and -30 < y + oy < S + 30:
                    p = (x + ox, y + oy, x2 + ox, y2 + oy); dc.line(p, fill=t, width=wd); dh.line(p, fill=float(f + .2 * cl), width=wd)
    save('grass', np.asarray(c) / 255., blur(np.asarray(hi, dtype=float), .8), 1.6, 80)

def noise():
    """Four independent smooth noises, used by the ground shader for large-scale variation, wear and puddles."""
    global S, X, Y; old = S; S = 256; r = np.random.default_rng(7)
    ch = [np.clip(fbm(r, s, o) * .19 + .5, 0, 1) for s, o in ((26, 5), (14, 6), (40, 4), (6, 4))]; S = old
    Image.fromarray((np.stack(ch, -1) * 255).astype(np.uint8)).save(f'{OUT}/noise.png', optimize=True)

def foliage():
    """Left half: a pine bough. Right half: a broadleaf spray. Alpha cut-outs; the clear area keeps leaf colour for clean mipmaps."""
    r = np.random.default_rng(8); K = 2; W, HT = 1024 * K, 512 * K; im = Image.new('RGBA', (W, HT), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    def needles(x0, y0, x1, y1, L, n, w):
        t = np.linspace(0, 1, n); dx, dy = x1 - x0, y1 - y0; a0 = np.arctan2(dy, dx)
        for k in t:
            for s in (-1, 1):
                a = a0 + s * r.uniform(.55, 1.05); l = L * (1.05 - .55 * k) * r.uniform(.75, 1.1); x, y = x0 + dx * k, y0 + dy * k; g = r.uniform(.6, 1.25)
                d.line((x, y, x + np.cos(a) * l, y + np.sin(a) * l), fill=(int(44 * g), int(70 * g), int(34 * g), 255), width=w)
    cx = 256 * K; b = (cx, 505 * K); tip = (cx, 14 * K)   # bough grows upwards from the bottom edge
    for k in np.linspace(.04, .96, 17):
        y = b[1] + (tip[1] - b[1]) * k; L = 225 * K * (1 - k) ** .8 * (.55 + .45 * min(1, k * 5)) + 16 * K
        for s in (-1, 1):
            a = -np.pi / 2 + s * r.uniform(.8, 1.0); x1, y1 = cx + np.cos(a) * L, y + np.sin(a) * L; needles(cx, y, x1, y1, 30 * K, int(L / K / 2.6) + 5, 2 * K); d.line((cx, y, x1, y1), fill=(58, 44, 30, 255), width=2 * K)
    d.line((*b, *tip), fill=(66, 48, 32, 255), width=5 * K); needles(cx, 300 * K, cx, 8 * K, 30 * K, 80, 2 * K)
    cx = 768 * K
    for _ in range(520):
        a, rad = r.uniform(0, 6.283), 218 * K * np.sqrt(r.random()); rad *= .8 + .2 * np.sin(a * 5 + 1); x, y = cx + np.cos(a) * rad, 256 * K + np.sin(a) * rad; t = r.uniform(0, 6.283); l, w = r.uniform(17, 27) * K, r.uniform(7, 11) * K; g = r.uniform(.6, 1.25)
        q = np.linspace(0, 1, 9); wv = np.sin(q * np.pi) * w; ux, uy = np.cos(t), np.sin(t); up = [(x + ux * l * (p - .5) * 2 - uy * v, y + uy * l * (p - .5) * 2 + ux * v) for p, v in zip(q, wv)]; dn = [(x + ux * l * (p - .5) * 2 + uy * v, y + uy * l * (p - .5) * 2 - ux * v) for p, v in zip(q, wv)][::-1]
        d.polygon(up + dn, fill=(int(74 * g), int(98 * g), int(38 * g), 255)); d.line((*up[0], *up[-1]), fill=(int(100 * g), int(120 * g), int(58 * g), 255), width=K)
    a = np.asarray(im.resize((1024, 512), Image.LANCZOS)).astype(float); al = a[..., 3:] / 255
    w = al.copy(); c = a[..., :3] * al
    f = np.concatenate([gaussian_filter(c[..., k:k + 1], (14, 14, 0)) for k in range(3)], -1) / (gaussian_filter(w, (14, 14, 0)) + 1e-4); base = np.concatenate([np.ones((512, 512, 3)) * [44, 68, 34], np.ones((512, 512, 3)) * [74, 96, 40]], 1)
    f = np.where(gaussian_filter(w, (14, 14, 0)) > .02, f, base); rgbv = np.where(al > .5, a[..., :3], f)
    Image.fromarray(np.concatenate([rgbv, a[..., 3:]], -1).clip(0, 255).astype(np.uint8)).save(f'{OUT}/foliage.webp', quality=84, method=6, exact=True)

def puff():
    """2 x 2 sheet of dust and spray puffs: RG = surface direction for lighting, alpha = thickness."""
    r = np.random.default_rng(9); T = 256; y, x = (np.mgrid[0:T, 0:T] - T / 2 + .5) / (T / 2); out = np.zeros((512, 512, 4))
    for k in range(4):
        h = np.zeros((T, T))
        for _ in range(46):
            a, q = r.uniform(0, 6.283), .52 * np.sqrt(r.random()); s = r.uniform(.12, .34); h += np.exp(-((x - np.cos(a) * q) ** 2 + (y - np.sin(a) * q) ** 2) / s ** 2) * s
        n = sum(gaussian_filter(r.standard_normal((T, T)), s) * s * g for s, g in ((14, 1), (7, .6), (3.5, .4))); h = h * (1 + .55 * n); R = np.hypot(x, y); al = np.clip(h / 2.3, 0, 1) ** 1.25 * step(.98, .5, R)
        gx, gy = np.gradient(gaussian_filter(h, 5))[::-1]; l = np.sqrt(gx ** 2 + gy ** 2 + .025 ** 2)
        out[(k // 2) * T:(k // 2 + 1) * T, (k % 2) * T:(k % 2 + 1) * T] = np.stack([-gx / l * .5 + .5, gy / l * .5 + .5, np.ones_like(h), al], -1)
    Image.fromarray((out.clip(0, 1) * 255).astype(np.uint8)).save(f'{OUT}/puff.webp', quality=80, method=6, exact=True)

ALL = dict(tarmac=tarmac, gravel=gravel, dirt=dirt, mud=mud, sand=sand, grass=grass, noise=noise, foliage=foliage, puff=puff)
for name in sys.argv[1:] or ALL:
    ALL[name](); print(name, flush=True)
