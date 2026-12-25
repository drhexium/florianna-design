"""Draw a photo with a few clean lines that sit exactly on its architecture.

  pip install numpy pillow opencv-contrib-python-headless
  python tools/draw.py                 every photo in tools/lines.txt
  python tools/draw.py loft mystic-bar only these
  python tools/draw.py --check DIR     also save each drawing on top of its photo, to look at

The lines are chosen by hand in tools/lines.txt. This tool only moves each one onto the real
edge beside it, closes the corners and writes assets/draw/<name>.svg in the order given.
"""
import sys, os, math
import numpy as np, cv2
from PIL import Image

LONG, UNIT = 1500, 2000      # working size; width of the drawing's coordinate system
REACH, CROSS = 7, 4          # how far a line may move; how far lines run past a corner (photo = 1000 wide)

class Photo:
    def __init__(self, name):
        im = Image.open(f'assets/img/{name}.webp').convert('RGB'); k = LONG / max(im.size)
        self.a = np.array(im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)); self.H, self.W = self.a.shape[:2]; self.s = self.W / 1000
        lab = cv2.GaussianBlur(cv2.cvtColor(self.a, cv2.COLOR_RGB2LAB).astype(np.float32), (0, 0), 1.3)
        self.g = [(cv2.Sobel(lab[..., c], cv2.CV_32F, 1, 0) / 8, cv2.Sobel(lab[..., c], cv2.CV_32F, 0, 1) / 8) for c in range(3)]
    def edge(self, x, y, nx, ny):
        """how strong an edge runs across the direction n at these points"""
        X, Y = np.clip(np.rint(x).astype(int), 0, self.W - 1), np.clip(np.rint(y).astype(int), 0, self.H - 1)
        e = max((np.abs(gx[Y, X] * nx + gy[Y, X] * ny) for gx, gy in self.g), key=lambda v: v.mean())
        return np.minimum(e, 9) ** .6                         # many faint points beat one strong one

def snap_line(P, a, b):
    s = P.s; a, b = a * s, b * s; d = b - a; L = np.hypot(*d); n = np.array([-d[1], d[0]]) / L; r = np.arange(-REACH * s, REACH * s + .1, 1.)
    t = np.linspace(.03, .97, max(24, int(L / 6)))[None, None]; u, v = np.meshgrid(r, r, indexing='ij'); o = u[..., None] * (1 - t) + v[..., None] * t
    e = P.edge(a[0] + d[0] * t + n[0] * o, a[1] + d[1] * t + n[1] * o, *n).mean(-1)
    e -= .0025 * (u ** 2 + v ** 2) + .004 * (u - v) ** 2
    i, j = np.unravel_index(e.argmax(), e.shape); return (a + n * r[i]) / s, (b + n * r[j]) / s

def curve(p, closed):
    """centripetal curve through the points, evenly sampled"""
    p = np.array(p, float); q = np.vstack([p[-1:], p, p[:2]]) if closed else np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for i in range(1, len(q) - 2):
        k = [0]
        for j in range(3): k.append(k[-1] + max(np.hypot(*(q[i + j] - q[i + j - 1])), 1e-6) ** .5)
        t = np.linspace(k[1], k[2], 24, endpoint=False)[:, None]; A = [((k[j + 1] - t) * q[i + j - 1] + (t - k[j]) * q[i + j]) / (k[j + 1] - k[j]) for j in range(3)]
        B = [((k[j + 2] - t) * A[j] + (t - k[j]) * A[j + 1]) / (k[j + 2] - k[j]) for j in range(2)]; out.append(((k[2] - t) * B[0] + (t - k[1]) * B[1]) / (k[2] - k[1]))
    out.append(q[-2:-1]); c = np.vstack(out); l = np.r_[0, np.hypot(*np.diff(c, axis=0).T).cumsum()]; m = np.linspace(0, l[-1], max(12, int(l[-1] / 7)))
    return np.stack([np.interp(m, l, c[:, i]) for i in (0, 1)], 1)

def snap_curve(P, c, closed):
    """slide the curve onto the edge, keeping it as smooth as it was drawn"""
    s = P.s; g = np.gradient(c, axis=0); n = np.stack([-g[:, 1], g[:, 0]], 1) / np.hypot(*g.T)[:, None]; r = np.arange(-REACH, REACH + .1, .7)
    E = np.stack([P.edge((c[:, 0] + n[:, 0] * o) * s, (c[:, 1] + n[:, 1] * o) * s, n[:, 0], n[:, 1]) for o in r], 1) - .008 * r ** 2
    step = .9 * (r[:, None] - r[None]) ** 2; S = E[0].copy(); back = []
    for e in E[1:]: m = S[None] - step; back.append(m.argmax(1)); S = m.max(1) + e
    k = [int(S.argmax())]
    for b in back[::-1]: k.append(int(b[k[-1]]))
    o = r[k[::-1]]; w = np.hanning(15); w /= w.sum(); o = np.convolve(np.pad(o, 7, mode='wrap' if closed else 'edge'), w, 'valid')
    c = c + n * o[:, None]
    if closed: c[-1] = c[0]
    return c

def snap_ellipse(P, v):
    t = np.linspace(0, 2 * math.pi, 240); C, S = np.cos(t), np.sin(t); v = np.array(v, float); lim = min(REACH, v[2:].min() * .3)
    def score(q):
        nx, ny = C / q[2], S / q[3]; m = np.hypot(nx, ny); return P.edge((q[0] + q[2] * C) * P.s, (q[1] + q[3] * S) * P.s, nx / m, ny / m).mean() - .004 * ((q - v) ** 2).sum()
    best = v.copy()
    for step in (3, 1.5, .7, .3):
        moved = True
        while moved:
            moved = False
            for i in range(4):
                for d in (-step, step):
                    q = best.copy(); q[i] += d
                    if np.abs(q - v).max() <= lim and score(q) > score(best): best, moved = q, True
    q = best; return np.stack([q[0] + q[2] * np.cos(t[::4] - 2), q[1] + q[3] * np.sin(t[::4] - 2)], 1)[list(range(60)) + [0]]

def corners(S):
    """where two straight lines were drawn to the same corner, make them meet there again"""
    end = [(i, k) for i, s in enumerate(S) if s['line'] for k in (0, 1)]; new = {}
    for i, k in end:
        hit = []
        for j, m in end:
            if j == i or np.hypot(*(S[i]['raw'][k] - S[j]['raw'][m])) > 9: continue
            a, b = S[i]['p'], S[j]['p']; u, v = a[1] - a[0], b[1] - b[0]; x = u[0] * v[1] - u[1] * v[0]
            if abs(x) < .15 * np.hypot(*u) * np.hypot(*v): continue
            w = b[0] - a[0]; q = a[0] + u * (w[0] * v[1] - w[1] * v[0]) / x
            if np.hypot(*(q - S[i]['raw'][k])) < 22: hit.append((np.hypot(*(q - a[k])), tuple(q)))
        if hit: new[i, k] = np.array(min(hit)[1])
    for (i, k), q in new.items(): S[i]['p'][k] = q
    for s in S:
        if s['line']: d = s['p'][1] - s['p'][0]; d = d / np.hypot(*d) * CROSS; s['p'] = np.array([s['p'][0] - d, s['p'][1] + d])

def read(path='tools/lines.txt'):
    D, cur = {}, None
    for l in open(path, encoding='utf-8'):
        l = l.split('#')[0].strip()
        if l.startswith('['): cur = D[l[1:-1]] = []
        elif l: f = l.split(); cur.append((f[0], np.array([float(v) for v in f[1:] if v != '!']), f[-1] == '!'))
    return D

def draw(name, items, check=None):
    P = Photo(name); S = []
    for kind, v, fixed in items:
        w, shape = kind[0], kind[1:]
        if shape == 'o': S.append(dict(w=w, line=False, p=snap_ellipse(P, v)))
        elif shape: S.append(dict(w=w, line=False, p=snap_curve(P, curve(v.reshape(-1, 2), shape == '*'), shape == '*')))
        else:
            pts = v.reshape(-1, 2)
            for a, b in zip(pts, pts[1:]): S.append(dict(w=w, line=True, raw=np.array([a, b]), p=np.array([a, b] if fixed else snap_line(P, a, b))))
    corners(S); u = UNIT / 1000; h = round(P.H / P.W * UNIT); out = []
    for s in S:
        p = np.rint(s['p'] * u * 10).astype(int); f = lambda v: f'{v / 10:g}'
        out.append(f'<path class="{s["w"]}" d="M{f(p[0][0])} {f(p[0][1])}l' + ' '.join(f'{f(x)} {f(y)}' for x, y in np.diff(p, axis=0)).replace(' -', '-') + '"/>')
    with open(f'assets/draw/{name}.svg', 'w', newline='\n') as f:
        f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {UNIT} {h}" fill="none" stroke="#1d2126" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">\n' + '\n'.join(out) + '\n</svg>\n')
    if check:
        k = 700 / P.W; im = cv2.resize(P.a, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); page = np.full_like(im, 246); im = (im * .75 + 64).astype(np.uint8)
        for s in S:
            q = np.rint(s['p'] * .7 * 16).astype(np.int32)
            cv2.polylines(im, [q], False, (225, 0, 40), 1, cv2.LINE_AA, 4); cv2.polylines(page, [q], False, (29, 33, 38), 2 if s['w'] == 'a' else 1, cv2.LINE_AA, 4)
        Image.fromarray(np.hstack([im, page])).save(f'{check}/{name}.jpg', quality=88)
    print(f'{name}: {len(S)} lines', flush=True)

if __name__ == '__main__':
    args = sys.argv[1:]; check = None
    if '--check' in args: i = args.index('--check'); check = args[i + 1]; del args[i:i + 2]
    D = read()
    for n in args or D: draw(n, D[n], check)
