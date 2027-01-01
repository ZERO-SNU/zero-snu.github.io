"""상자를 피하면서 한 바퀴가 가장 짧은 길을 만든다. 길은 기준 길 ref 에서 옆으로 옮긴 양 e(왼쪽이 +)로 적는다."""
import numpy as np
from ta_drive.core import geometry, profile

HALF, STEP = .15, .2                                             # 상자 반폭, 점 간격(m)


POST = np.array([-5.6015, -2.5125]), .24                          # 트랙 안의 기둥: 가운데, 반지름(m)


def solid(c, th, q, grow):
    """점 q 가 상자(가운데 c, 방향 th)에서 grow 안에 있는가. th 가 None 이면 기둥"""
    if th is None: return np.hypot(*np.moveaxis(q-c, -1, 0)) < POST[1]+grow
    q = q-c; cs, sn = np.cos(th), np.sin(th)
    X, Y = np.abs(q[..., 0]*cs+q[..., 1]*sn)-HALF, np.abs(-q[..., 0]*sn+q[..., 1]*cs)-HALF
    return np.hypot(np.maximum(X, 0), np.maximum(Y, 0)) < grow


def squeeze(lo, hi, e):
    """길이 비스듬하면 차의 모서리가 튀어나온다. 그만큼 양쪽 한계를 좁힌다"""
    d = np.zeros(len(e)); d[1:-1] = np.abs(e[2:]-e[:-2])*(.27/2/STEP); w = np.minimum(d, np.maximum(hi-lo, 0)/2); return lo+w, hi-w


FIRST = .12
RATE = 3.                                                         # 곡률을 1초에 이만큼까지 바꾼다. 더 빨리 꺾어야 하는 곳은 천천히 지난다


def swing(ds, k, kn, top):
    return np.minimum(top, RATE*ds/np.maximum(np.abs(kn-k), 1e-3))


class Planner:
    def __init__(self, table, use_mu=.86, gap=.11, seed=0):
        self.ref, self.lo0, self.hi0 = table[:, :2], table[:, 2], table[:, 3]; n = self.n = len(table)
        self.use_mu, self.gap, self.rnd = use_mu, gap, np.random.default_rng(seed)
        t = np.roll(self.ref, -1, 0)-np.roll(self.ref, 1, 0); t /= np.hypot(*t.T)[:, None]; self.T, self.N = t, np.column_stack((-t[:, 1], t[:, 0]))
        # 점마다의 곡률을 e 로 적으면 C@e+c0 이다. 곡률과 그 변화를 줄이면서 e 와 곡률의 한계를 지키게 푸는 행렬을 미리 만든다
        I = np.eye(n); D = np.roll(I, 1, 1)-I; D2 = np.roll(I, 1, 1)-2*I+np.roll(I, -1, 1); g = 200*.15**2
        C = (self.N[:, :1]*D2*self.N[:, 0]+self.N[:, 1:]*D2*self.N[:, 1])/STEP**2; self.c0 = (self.N*(D2@self.ref)).sum(1)/STEP**2
        W = C.T+3*C.T@D.T@D; inv = np.linalg.inv(W@C+(200+1e-3)*I+g*C.T@C); self.M = np.hstack([inv*200, inv@C.T*g]); self.g = inv@(W@self.c0)
        self.C = np.array([C.diagonal(), np.roll(C, -1, 1).diagonal(), np.roll(C, 1, 1).diagonal()])
        # 처음 지나는 곳에서는 벽에 가려진 상자가 나와도 피할 수 있는 속도로 간다
        # 칸: x, y, 오른쪽 한계, 왼쪽 한계, 첫 바퀴에 보이는 거리, 첫 바퀴에 코너 안쪽을 비울 폭(왼쪽이 +), 첫 바퀴의 길
        see, keep, e1 = table[:, 4:7].T if table.shape[1] > 6 else (np.full(n, 99.), np.zeros(n), np.zeros(n))
        self.top = np.minimum(np.sqrt(1.7**2+4*np.maximum(0, see-.7)), 6.); self.lo1, self.hi1 = self.lo0-np.minimum(keep, 0), self.hi0-np.maximum(keep, 0); self.new = np.ones(n, bool)
        self.i, self.v0, self.turn = None, 0., 0                 # 차가 있는 점, 차의 속도, 다시 볼 상자 차례
        self.boxes, self.post = [], dict(c=POST[0], th=None, side=1); self.post['block'] = self.block(self.post, .065)      # 기둥도 어느 쪽으로 지날지 고른다
        self.lo, self.hi, self.tight = self.limits()
        self.use(e1); self.now = self.cost(self.e)

    def use(self, e):
        self.e = e; self.line = self.ref+e[:, None]*self.N; self.ds, self.k = self.shape(self.line); self.v = profile(self.ds, self.k, use=self.use_mu, top=swing(self.ds, self.k, np.roll(self.k, -1), self.top))
        self.acc = (np.roll(self.v, -1)**2-self.v**2)/(2*self.ds); t = np.roll(self.line, -1, 0)-self.line; self.th = np.arctan2(t[:, 1], t[:, 0])

    def shape(self, p):
        ds, k = geometry(p); return ds, (np.roll(k, 1)+2*k+np.roll(k, -1))/4

    def solve(self, lo, hi, e):
        """e 에서 시작해, lo <= e <= hi 와 곡률 .78 을 지키면서 가장 덜 꺾이는 길을 찾는다(ADMM)"""
        lo0, hi0, c0, (C, F, B), m = lo, hi, self.c0, self.C, 200; z, u, w, lim = np.clip(e, lo, hi), np.zeros(self.n), np.zeros(self.n), .78; y = np.clip(C*z+F*np.roll(z, -1)+B*np.roll(z, 1)+c0, -lim, lim)
        for t in range(60):
            if t and t % 15 == 0:                                  # 차 모서리만큼 좁히고, 코너 안팎에 따라 점 간격이 달라지는 것을 넣는다
                lo, hi = squeeze(lo0, hi0, z); p = self.ref+x[:, None]*self.N; d = (np.roll(p, -1, 0)-np.roll(p, 1, 0))/2/STEP; lim = .78*(d*d).sum(1)
            x = self.M@np.concatenate((z-u, y-w-c0))-self.g; c = C*x+F*np.roll(x, -1)+B*np.roll(x, 1)+c0
            q = 1.6*x-.6*z+u; z = np.clip(q, lo, hi); u = q-z; q = 1.6*c-.6*y+w; y = np.clip(q, -lim, lim); w = q-y
        return x

    def block(self, b, gap=None):
        """상자 b 를 왼쪽(+1)과 오른쪽(-1)으로 지날 때의 한계: 점 번호, 왼쪽으로 지날 때 e 의 아래 한계, 오른쪽으로 지날 때 위 한계"""
        near = np.flatnonzero(np.hypot(*(self.ref-b['c']).T) < 2.2); E = np.arange(-1.8, 1.81, .03); hit = np.zeros((len(near), len(E)), bool)
        for a in (-.2, 0., .2): hit |= solid(b['c'], b['th'], self.ref[near, None]+a*self.T[near, None]+E[:, None]*self.N[near, None], .155+(gap or self.gap))
        hit &= (E >= self.lo0[near, None]-.5) & (E <= self.hi0[near, None]+.5)      # 벽 너머에서 걸린 것은 뺀다
        ok = hit.any(1); near, hit = near[ok], hit[ok]
        return near, E[len(E)-1-hit[:, ::-1].argmax(1)]+.03, E[hit.argmax(1)]-.03

    def limits(self):
        lo, hi = np.where(self.new, self.lo1, self.lo0), np.where(self.new, self.hi1, self.hi0)
        for b in [self.post]+self.boxes:
            j, up, down = b['block']
            if b is self.post: up = up+FIRST*self.new[j]                                       # 첫 바퀴에는 기둥 옆에 상자가 있어도 지나갈 자리로 간다
            if b['side'] > 0: lo[j] = np.maximum(lo[j], up)
            else: hi[j] = np.minimum(hi[j], down)
        tight = np.maximum(lo-hi, 0); bad = tight > 0; mid = (lo+hi)/2; lo[bad] = hi[bad] = mid[bad]
        return lo, hi, tight.max()

    def pin(self, lo, hi):
        """곧 지나갈 곳은 지금 길 그대로 둔다. 빠를수록 길게"""
        if self.i is not None: j = (self.i+np.arange(-2, 4+int(self.v0*1.2))) % self.n; lo[j] = hi[j] = self.e[j]

    def trial(self):
        lo, hi, tight = self.limits(); best = (1e9,)
        self.pin(lo, hi)
        for e in (self.solve(lo, hi, self.e), self.solve(lo, hi, np.zeros(self.n))):
            c = self.cost(e, lo, hi, tight)
            if c < best[0]: best = (c, e, lo, hi, tight)
        return best

    def cost(self, e, lo=None, hi=None, tight=None):
        """한 바퀴 시간(초)에 벌점을 더한 값"""
        lo, hi = self.lo if lo is None else lo, self.hi if hi is None else hi; ds, raw = geometry(self.ref+e[:, None]*self.N); v, c = self.score(ds, raw, np.roll(raw, -1), np.roll(raw, 1), e, lo, hi, self.top)
        return c+2000*(self.tight if tight is None else tight)+(0. if self.i is None else 8*max(0., self.v0-v[(self.i+1) % self.n]-.1))           # 지금 속도로는 지킬 수 없는 길

    def score(self, ds, raw, f, b, e, lo, hi, top, ends=None):
        over = e-np.clip(e, *squeeze(lo, hi, e)); k = (b+2*raw+f)/4; kn = np.roll(k, -1)
        if ends: kn[-1] = k[-1]
        v = profile(ds, k, use=self.use_mu, top=swing(ds, k, kn, top), ends=ends); ak = np.abs(k); w = np.roll(v, -1)
        if ends: w[-1] = v[-1]
        turn = np.abs(kn-k)/ds*v                                 # 곡률이 1초에 바뀌는 양: 핸들과 차가 따라갈 수 있어야 한다
        return v, float((2*ds/(v+w)+3*np.maximum(ak-.8, 0)+25*np.maximum(ak-.87, 0)+.15*(f-2*raw+b)**2+1500*over*over+.02*np.maximum(turn-1.6, 0)**2+.0003*np.maximum(turn*v*v-14, 0)**2).sum())

    def part(self, e, j):
        """점 j 들의 구간만 본 비용. 구간의 첫 속도를 지킬 수 없으면 아주 큰 값"""
        J = np.r_[j[0]-2, j[0]-1, j, j[-1]+1, j[-1]+2] % self.n; p = self.ref[J]+e[J, None]*self.N[J]; f, b = p[2:], p[:-2]; d1, d2 = (f-b)/2, f-2*p[1:-1]+b
        raw = (d1[:, 0]*d2[:, 1]-d1[:, 1]*d2[:, 0])/np.hypot(*d1.T)**3; j = j % self.n; v, c = self.score(np.hypot(*(p[3:-1]-p[2:-2]).T), raw[1:-1], raw[2:], raw[:-2], e[j], self.lo[j], self.hi[j], self.top[j], (self.v[j[0]], self.v[j[-1]]))
        return c if v[0] > self.v[j[0]]-.02 and v[-1] > self.v[j[-1]]-.02 else 1e9

    def start(self, p):
        """길이 지금 차 자리 p 에서 부드럽게 시작하게 한다"""
        i = int(np.argmin(((self.line-p)**2).sum(1))); j = (i+np.arange(-3, 4)) % self.n; lo, hi = self.lo.copy(), self.hi.copy()
        lo[j] = hi[j] = self.e[j]+(p-self.line[i])@self.N[i]; self.use(self.solve(lo, hi, self.e)); self.now = self.cost(self.e)

    def far(self, b):
        """차에서 상자까지 길을 따라 남은 거리(m)"""
        return 99. if self.i is None else ((int(np.argmin(((self.ref-b['c'])**2).sum(1)))-self.i) % self.n)*STEP

    def rethink(self):
        """가끔 한계를 새로 잡고, 상자 하나를 차례로 반대쪽으로 지나 본다"""
        j = (self.i+np.arange(-15, 1)) % self.n; self.top[j] = 6.; self.new[j] = False
        lo, hi, self.tight = self.limits(); self.pin(lo, hi); self.lo, self.hi = lo, hi; self.now = self.cost(self.e); self.turn += 1
        L = [None]+[b for b in [self.post]+self.boxes if self.far(b) > 2.5+.5*self.v0]; b = L[self.turn % len(L)]
        if b: b['side'] *= -1
        t = self.trial()
        if t[0] < self.now-.03: _, e, self.lo, self.hi, self.tight = t; self.use(e); self.now = self.cost(e)
        elif b: b['side'] *= -1

    def replan(self, new):
        """상자 new 를 새로 알았거나 자리를 고쳤다"""
        new['block'] = self.block(new); far = self.far
        best, fresh = None, 'side' not in new
        gap = lambda b: np.hypot(*(b['c']-new['c'])); by = [b for b in [self.post]+self.boxes if b is not new and gap(b) < 3.2 and far(b) > 1.5]; by = min(by, key=gap) if fresh and by else dict(side=1)
        for side, turn in ((1, 1), (-1, 1), (1, -1), (-1, -1))[:4 if len(by) > 1 else 2] if fresh else ((new['side'], 1),):       # 가장 가까운 이웃과는 네 조합을 다 본다
            new['side'] = side; by['side'] *= turn; t = self.trial(); now = by['side']; by['side'] *= turn
            if best is None or t[0] < best[0]: best, keep, near = t, side, now
        new['side'] = keep
        if fresh: by['side'] = near
        if best[0] > 30:                                         # 너무 급한 길뿐이면 상자에 더 붙어서 지난다
            old, new['block'] = new['block'], self.block(new, .06); t = self.trial()
            if t[0] < best[0]-1: best = t
            else: new['block'] = old
        for b in [self.post]+self.boxes if fresh else ():                    # 가까운 상자는 반대쪽으로 지나는 것이 나은지도 본다
            if b is not new and b is not by and gap(b) < 5.5 and far(b) > 2.:
                b['side'] *= -1; t = self.trial()
                if t[0] < best[0]-.05: best = t
                else: b['side'] *= -1
        self.now, e, self.lo, self.hi, self.tight = best; self.use(e); self.now = self.cost(e)

    def improve(self, tries):
        """길의 한 곳을 부드럽게 조금 밀어 보고, 그 둘레를 더 빨리 지나면 받아들인다"""
        for _ in range(tries):
            c, w, a = self.rnd.integers(self.n), self.rnd.integers(5, 30), self.rnd.normal()*self.rnd.choice((.01, .04, .1))
            j = (c+np.arange(-w, w+1)) % self.n
            if self.i is not None and ((j-self.i+3) % self.n < 8+int(self.v0*1.2)).any(): continue
            e = self.e.copy(); e[j] += a*(1-(np.arange(-w, w+1)/(w+1.))**2)**4; near = np.arange(c-w-22, c+w+23)
            if self.part(e, near) < self.part(self.e, near)-1e-4: self.use(e)
