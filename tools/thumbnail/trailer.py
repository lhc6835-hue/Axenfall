"""Cuts the filmed shots together: python3 trailer.py DIR FONT.ttf -> DIR/cut/*.png and DIR/thumbnail.gif"""
import io, os, shutil, struct, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFont

T, FONT = sys.argv[1], sys.argv[2]
W, H, FPS, WIPE = 640, 360, 20, 4
# shot, first, last, how far right of the hero the view sits, name plate, its small line, colour
CUT = [
    ('parry', 18, 41, 30, '막는 순간이 곧 반격', None, (255, 212, 74)),
    ('cuts', 3, 35, 60, '환영무사', '닌자 전직', (154, 90, 255)),
    ('briar', 2, 24, 0, '가시숲의 왕', '사냥꾼 전직', (62, 207, 106)),
    ('fire', 2, 20, 0, '염마', '광전사 전직', (255, 106, 30)),
    ('hole', 10, 24, 150, '별의 인도자', '신화 직업', (120, 190, 255)),
    ('hole', 62, 76, 150, '별의 인도자', '신화 직업', (120, 190, 255)),
    ('boss', 2, 21, 90, '태초의 큐브', '최종 보스', (255, 200, 90)),
    ('boss', 97, 107, 100, '태초의 큐브', '최종 보스', (255, 200, 90)),
]
HOLD, LOGO0 = 8, 2  # frames the title rests for at the start; where its entrance is joined
big, small = ImageFont.truetype(FONT, 33), ImageFont.truetype(FONT, 11 * 2)


def frame(shot, f, dx):
    im = Image.open(f'{T}/{shot}/{f:03d}.png').convert('RGB')
    x, y = (im.width - W) // 2 + dx, (im.height - H) // 2
    return im.crop((x, y, x + W, y + H))


def plate(im, name, sub, col, i):
    """a name plate that slides in from the left"""
    d = ImageDraw.Draw(im)
    d.fontmode = '1'
    k = max(0, 1 - (i / 4)) ** 2
    x, y = int(18 - 260 * k), H - 58 if sub else H - 56
    w = int(max(d.textlength(name, font=big), d.textlength(sub or '', font=small))) + 26
    top = y - 26 if sub else y - 4
    d.polygon([(x - 40, top), (x + w + 14, top), (x + w, y + 44), (x - 40, y + 44)], fill=(11, 9, 21))
    d.rectangle((x - 2, top, x + 3, y + 44), fill=col)
    if sub:
        d.text((x + 12, y - 23), sub, font=small, fill=col)
    d.text((x + 12, y + 1), name, font=big, fill=(255, 255, 255))
    return im


def wipe(a, b, k):
    """one cut of a blade across the picture, the next shot behind it"""
    s = 150
    e = -s + (W + 2 * s) * k
    m = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m).polygon([(-s * 2, 0), (e + s, 0), (e - s, H), (-s * 2, H)], fill=255)
    out = Image.composite(b, a, m)
    d = ImageDraw.Draw(out)
    for w, c in ((26, (122, 90, 224)), (14, (220, 208, 255)), (6, (255, 255, 255))):
        d.polygon([(e + s - w, 0), (e + s + w * 0.4, 0), (e - s + w * 0.4, H), (e - s - w, H)], fill=c)
    return out


def title(bg, f, dark):
    """the logo over the last fight, which falls into shadow behind it"""
    im = Image.blend(bg, Image.new('RGB', (W, H), (8, 5, 16)), dark)
    lg = Image.open(f'{T}/logo/{f:03d}.png').resize((W, H), Image.NEAREST)
    im.paste(lg, (0, 0), lg)
    return im


shots = []
for shot, a, z, dx, name, sub, col in CUT:
    same = shots and shots[-1][1] == shot
    shots.append(([plate(frame(shot, f, dx), name, sub, col, 9 if same else i) for i, f in enumerate(range(a, z + 1))], shot))
# the end: the title comes together over the boss, and its last frame is the first of the next round
still = frame('boss', CUT[-1][2], CUT[-1][3])  # time stops on the blow; only the light goes down
END, DARK = 36, 0.46
tail = [title(still, LOGO0 + i, min(DARK, 0.06 + round(i / 2) * 0.05)) for i in range(END)]
hold = [title(still, min(61, LOGO0 + END + i), DARK) for i in range(HOLD + WIPE)]

out = [(im, 'title') for im in hold[:HOLD]]
prev, rest = hold[HOLD:], None
for n, (ims, shot) in enumerate(shots):
    cut = n and shots[n - 1][1] in (shot, 'hole')  # inside a shot, or out of the white of the nova: straight cut
    if cut:
        out += [(im, shot) for im in ims]
    else:
        over = prev if n == 0 else [shots[n - 1][0][-1]] * WIPE
        out += [(wipe(over[i], ims[i], (i + 1) / (WIPE + 1)), shot) for i in range(WIPE)]
        out += [(im, shot) for im in ims[WIPE:]]
out += [(im, 'title') for im in tail]

d = f'{T}/cut'
shutil.rmtree(d, ignore_errors=True)
os.makedirs(d)
for i, (im, _) in enumerate(out):
    im.save(f'{d}/{i:04d}.png')
open(f'{T}/cut.txt', 'w').write('\n'.join(s for _, s in out))
print(len(out), 'frames', len(out) / FPS, 's')

# ---- to a GIF: a pixel that has barely changed keeps its old colour, so it costs nothing; one palette a shot ----

names = [s for _, s in out]
STILL = int(os.environ.get('STILL', 9))
shown = None
for i in range(len(out)):
    cur = np.asarray(Image.open(f'{d}/{i:04d}.png').convert('RGB')).astype(np.int16)
    if shown is not None and names[i] == names[i - 1]:
        cur = np.where((np.abs(cur - shown).max(axis=2) < STILL)[..., None], shown, cur)
    shown = cur
    Image.fromarray(cur.astype(np.uint8)).save(f'{d}/{i:04d}.png')


def lzw(px):
    """the packed picture data of one paletted picture, taken from a GIF Pillow writes"""
    b = io.BytesIO()
    im = Image.fromarray(px, 'P')
    im.putpalette(list(range(256)) * 3)
    im.save(b, 'GIF', optimize=False, interlace=0)
    b = b.getvalue()
    q = 13 + (3 * 2 ** ((b[10] & 7) + 1) if b[10] & 128 else 0)
    while b[q] == 0x21:
        q += 2
        while b[q]:
            q += b[q] + 1
        q += 1
    q += 10 + (3 * 2 ** ((b[q + 9] & 7) + 1) if b[q + 9] & 128 else 0)
    return b[q:-1]


def shot(i, j):
    """frames i..j share one palette; colour 255 means: leave what is there"""
    files = [Image.open(f'{d}/{k:04d}.png') for k in range(i, j)]
    pal = subprocess.run(['ffmpeg', '-v', 'error', '-start_number', str(i), '-framerate', str(FPS), '-i', f'{d}/%04d.png', '-frames:v', '1', '-vf', f'trim=end_frame={j - i},palettegen=max_colors=255:reserve_transparent=0:stats_mode=full', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], check=True, capture_output=True).stdout
    pal = np.frombuffer(pal, np.uint8).reshape(-1, 3)[:255].astype(np.int32)
    raw = bytes(pal.astype(np.uint8).tobytes()).ljust(768, b'\0')
    res, old = [], None
    for im in files:
        a = np.asarray(im.convert('RGB')).astype(np.int32)
        u, inv = np.unique((a[..., 0] << 16 | a[..., 1] << 8 | a[..., 2]).ravel(), return_inverse=True)
        c = np.stack([u >> 16, u >> 8 & 255, u & 255], 1)
        near = np.concatenate([((c[q:q + 4000, None] - pal[None]) ** 2 * (3, 4, 2)).sum(2).argmin(1) for q in range(0, len(c), 4000)]).astype(np.uint8)
        px = near[inv.reshape(-1)].reshape(H, W)
        put, x0, y0 = px, 0, 0
        if old is not None:
            same = px == old
            ys, xs = np.where(~same)
            if len(ys):
                y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
            else:
                y0, y1, x0, x1 = 0, 1, 0, 1
            put = np.where(same, 255, px)[y0:y1, x0:x1].astype(np.uint8)
        old = px
        h, w = put.shape
        res.append(b'\x21\xf9\x04' + struct.pack('<BHB', 0b101 if put is not px else 0b100, 100 // FPS, 255) + b'\0' + b'\x2c' + struct.pack('<HHHHB', x0, y0, w, h, 0x87) + raw + lzw(np.ascontiguousarray(put)))
    return res


runs, i = [], 0
while i < len(out):
    j = i
    while j < len(out) and names[j] == names[i]:
        j += 1
    runs.append((i, j))
    i = j
with ThreadPoolExecutor(4) as ex:
    parts = list(ex.map(lambda r: shot(*r), runs))
with open(f'{T}/thumbnail.gif', 'wb') as f:
    f.write(b'GIF89a' + struct.pack('<HHBBB', W, H, 0x70, 0, 0) + b'\x21\xff\x0bNETSCAPE2.0\x03\x01\0\0\0')
    for q in parts:
        f.write(b''.join(q))
    f.write(b';')
for (a, _), q in zip(runs, parts):
    print(names[a], len(q), sum(map(len, q)) // 1000, 'KB')
print(round(os.path.getsize(f'{T}/thumbnail.gif') / 1e6, 2), 'MB')
