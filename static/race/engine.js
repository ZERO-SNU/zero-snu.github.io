// 대회 시뮬레이터. 물리는 동아리에서 만든 차량 모델(car1)이다(node tools/test_race.mjs 로 원본 계산과 대조). 브라우저와 node 에서 모두 돈다.
export const RULE = { far: 10, maxSteer: .33, maxSpeed: 6, tick: .025, sub: 10, late: 8, laps: 3, limit: 60, halfL: .29, halfW: .155, box: .15 };
const { sin, cos, atan, atan2, sqrt, abs, min, max, floor, hypot, PI, tan } = Math;
const DT = .0025, G = 9.81, LIDAR = .165, RES = .025;
// car1. 2026-12-30 실차 주행 녹화로 맞춘 값이다. 길이 m, 무게 kg, 시간 초.
export const CAR = { mu: .556, Cf: 9.153, Cr: 15.731, lf: .15577, lr: .16823, h: .074, m: 3.74, I: .04712, delay: .08, tauSteer: .03, shape: 1.3, tauUp: .105, tauDown: .186, up: 8.143, down: 2.25, fast: 7.319, maxSteer: .4189, maxTurn: 3.2 };

// 타이어가 옆으로 버티는 힘과 앞뒤로 미는 힘은 같은 마찰을 나눠 쓴다: (Fx / mu Fz)^2 + (Fy / mu Fz)^2 <= 1
function axle(alpha, want, load, C, mu, shape) { if (load <= 0) return [0, 0]; const top = mu * load, fx = min(max(want, -top), top); return [fx, top * sin(shape * atan(C / shape * alpha)) * sqrt(max(0, 1 - (fx / top) ** 2))]; }
// X: x, y, 바퀴 각, 속도, 방향, 회전 속도, 옆으로 미끄러지는 각. 기준은 무게중심이다. 느릴 때(0.3 ~ 1 m/s)는 미끄러지지 않는 식과 섞는다.
function rate(X, sv, want, p, mu) {
  const [, , d, v, yaw, w, b] = X, { lf, lr, h, m } = p, L = lf + lr, a = min(max(want, -mu * G), mu * G), s = min(max((v - .3) / .7, 0), 1), k = v < 0 ? 0 : s * s * (3 - 2 * s), q = 1 - k, V = max(abs(v), .3);
  const sb = V * sin(b), cb = V * cos(b), [Fxf, Fyf] = axle(d - atan2(sb + lf * w, cb), m * want / 2, m * (G * lr - a * h) / L, p.Cf, mu, p.shape), [Fxr, Fyr] = axle(-atan2(sb - lr * w, cb), m * want / 2, m * (G * lf + a * h) / L, p.Cr, mu, p.shape);
  const bk = atan(lr * tan(d) / L), wk = v * cos(bk) * tan(d) / L, t = d - b;
  return [q * v * cos(yaw + bk) + k * v * cos(yaw + b), q * v * sin(yaw + bk) + k * v * sin(yaw + b), (d <= -p.maxSteer && sv < 0) || (d >= p.maxSteer && sv > 0) ? 0 : sv,
    q * (Fxf + Fxr) / m + k * (Fxf * cos(t) + Fxr * cos(b) - Fyf * sin(t) + Fyr * sin(b)) / m, q * wk + k * w,
    q * (wk - w) / .05 + k * (lf * (Fyf * cos(d) + Fxf * sin(d)) - lr * Fyr) / p.I, q * (bk - b) / .05 + k * ((Fyf * cos(t) + Fxf * sin(t) + Fyr * cos(b) - Fxr * sin(b)) / (m * V) - w)];
}
export function step(X, steer, speed, p) {
  const mu = p.mu, clip = Y => { Y[2] = min(max(Y[2], -p.maxSteer), p.maxSteer); return Y; }, go = (k, h) => clip(X.map((x, i) => x + h * k[i]));
  for (let i = 0; i < steer.length; i++) {
    const v = X[3], e = speed[i] - v, sv = min(max((steer[i] - X[2]) / max(p.tauSteer, DT), -p.maxTurn), p.maxTurn), up = p.up * min(1, p.fast / max(abs(v), 1e-6)), a = e * (v >= 0 ? 1 : -1) > 0 ? min(max(e / p.tauUp, -up), up) : min(max(e / p.tauDown, -p.down), p.down);
    const k1 = rate(X, sv, a, p, mu), k2 = rate(go(k1, DT / 2), sv, a, p, mu), k3 = rate(go(k2, DT / 2), sv, a, p, mu), k4 = rate(go(k3, DT), sv, a, p, mu);
    for (let q = 0; q < 7; q++) X[q] += DT / 6 * (k1[q] + 2 * k2[q] + 2 * k3[q] + k4[q]); clip(X);
  }
}

export function makeMap(raw) {
  const S = raw.walls.flatMap(w => w.map((a, i) => [...a, ...w[(i + 1) % w.length]])), xs = S.map(q => q[0]), ys = S.map(q => q[1]);
  const ox = min(...xs) - .5, oy = min(...ys) - .5, w = floor((max(...xs) + .5 - ox) / RES), h = floor((max(...ys) + .5 - oy) / RES), F = new Float32Array(w * h);
  const seg = Float64Array.from(S.flatMap(([a, b, c, d]) => [a, b, c - a, d - b, 1 / ((c - a) ** 2 + (d - b) ** 2 + 1e-12)]));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = ox + (i + .5) * RES, y = oy + (j + .5) * RES; let m = 1e9;
    for (let k = 0; k < seg.length; k += 5) {
      const X = x - seg[k], Y = y - seg[k + 1], u = seg[k + 2], v = seg[k + 3]; let t = (X * u + Y * v) * seg[k + 4]; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const a = X - t * u, b = Y - t * v, q = a * a + b * b; if (q < m) m = q;
    }
    F[j * w + i] = sqrt(m);
  }
  const s = [0], n = raw.line.length; raw.line.forEach((p, i) => { const q = raw.line[(i + 1) % n]; s.push(s[i] + hypot(q[0] - p[0], q[1] - p[1])); });
  // 갈림길의 다른 길에 있는 점도 본 길의 몇 번째 점에 해당하는지 적어 둔다. 어느 길로 가도 한 바퀴다.
  const q = raw.short, spots = [...raw.line.map((p, i) => [...p, i]), ...(q ? q.line.map((p, i) => [...p, Math.round(q.from + (q.to - q.from) * i / (q.line.length - 1))]) : [])];
  return { raw, F, w, h, res: RES, ox, oy, s, length: s[n], line: raw.line, spots, boxes: (raw.rounds || []).map(r => r.map(b => [...b, RULE.box, RULE.box])) };
}
const wall = (m, x, y) => { const i = floor((x - m.ox) / RES), j = floor((y - m.oy) / RES); return i >= 0 && j >= 0 && i < m.w && j < m.h ? m.F[j * m.w + i] : 0; };

// n 개를 yaw 기준 -half ~ +half 로 고르게 쏜다. 실제 차의 LiDAR 는 앞쪽 270도에 1081개다.
export function lidar(m, x, y, yaw, boxes, n = 1081, half = .75 * PI) {
  const out = new Float32Array(n), far = RULE.far;
  for (let i = 0; i < n; i++) {
    const a = yaw + (2 * i / (n - 1) - 1) * half, c = cos(a), s = sin(a); let t = 0;
    while (t < far) {
      const iu = Math.trunc((x + t * c - m.ox) / RES), iv = Math.trunc((y + t * s - m.oy) / RES); if (iu < 0 || iv < 0 || iu >= m.w || iv >= m.h) { t = far; break; }
      const d = m.F[iv * m.w + iu]; if (d < RES) break; t += max(d * .95, RES * .5);
    }
    for (const [bx, by, ba, hl, hw] of boxes) {
      const cb = cos(ba), sb = sin(ba), X = x - bx, Y = y - by; let lo = 0, hi = 1e9;
      for (const [p, d, q] of [[cb * X + sb * Y, cb * c + sb * s, hl], [-sb * X + cb * Y, -sb * c + cb * s, hw]]) {
        if (abs(d) < 1e-9) { if (abs(p) > q) lo = 1e9; }
        else { const t1 = (-q - p) / d, t2 = (q - p) / d; lo = max(lo, min(t1, t2)); hi = min(hi, max(t1, t2)); }
      }
      if (lo <= hi && lo < t) t = lo;
    }
    out[i] = min(t, far);
  }
  return out;
}

const corners = ([x, y, a, l = RULE.halfL, w = RULE.halfW]) => [[1, 1], [1, -1], [-1, -1], [-1, 1], [1, 0], [0, -1], [-1, 0], [0, 1]].map(([i, j]) => [x + i * l * cos(a) - j * w * sin(a), y + i * l * sin(a) + j * w * cos(a)]);
export function touching(A, B) {
  const P = corners(A).slice(0, 4), Q = corners(B).slice(0, 4);
  for (const S of [P, Q]) for (const i of [0, 1]) {
    const n = [S[i + 1][0] - S[i][0], S[i + 1][1] - S[i][1]], [a, b] = [P, Q].map(R => R.map(p => p[0] * n[0] + p[1] * n[1]));
    if (max(...a) < min(...b) || max(...b) < min(...a)) return false;
  }
  return true;
}
const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// 경기를 한 번(25 ms)씩 진행하는 generator. 달리는 차마다 센서를 넘기고 명령을 받는다.
// teams: [{ team, drive({ k, t, scan, pose, twist, wheel }) -> [속도, 조향] 또는 null(노드가 모두 죽음) }]
//   pose: 지도에서 차 가운데의 x, y, 방향. 천천히 떠도는 오차가 있다(한 축 2.5 cm, 0.6도). twist: 앞, 옆, 회전 속도. wheel: 바퀴로 잰 위치.
// cond: 0 장애물 없음, 1 적음, 2 많음(venue.json 의 rounds). 차와 바닥은 모두 같다. 상자는 LiDAR 에만 보이고 /map 에는 없다.
export function* race(m, teams, { cond = 0, noise = .01, laps = RULE.laps } = {}) {
  const rnd = random(cond * 7919 + 1), gauss = () => sqrt(-2 * Math.log(1 - rnd())) * cos(2 * PI * rnd()), p = CAR, boxes = m.boxes[cond] || [];
  const n = m.line.length, ds = Math.round(p.delay / DT), RUN = '달리는 중';
  const cars = teams.map((t, k) => {
    const i = floor(k / teams.length * n), a = m.line[i], b = m.line[(i + 3) % n], h = atan2(b[1] - a[1], b[0] - a[0]), X = new Array(7).fill(0);
    X[0] = a[0]; X[1] = a[1]; X[4] = h;
    return { ...t, i, X, dist: 0, laps: [], state: RUN, order: [0, 0], off: [0, 0, 0], wheel: [0, 0, 0], hs: new Array(ds + RULE.late + RULE.sub).fill(0), gap: 1e9, top: 0, n: 0, wp: 0, at: 0, now: 0, ms: 0, lag: 0 };
  });
  const body = c => [c.X[0], c.X[1], c.X[4]]; let back = 0, t = 0;
  for (let k = 0; k < RULE.limit * laps / RULE.tick; k++) {
    t = k * RULE.tick;
    for (const [j, c] of cars.entries()) {
      const [x, y, , V, a, r, b] = c.X, v = V * cos(b), scan = c.scan = lidar(m, x + LIDAR * cos(a), y + LIDAR * sin(a), a, [...boxes, ...cars.filter(o => o !== c).map(o => [...body(o), RULE.halfL, RULE.halfW])]);
      if (noise) { for (let i = 0; i < scan.length; i++) if (scan[i] < RULE.far) scan[i] = min(RULE.far, max(.02, scan[i] + gauss() * noise)); c.off = c.off.map((q, i) => q * .95 + gauss() * .312 * (i < 2 ? .025 : .0105)); }
      let o = c.drive({ k: j, t, scan, pose: body(c).map((q, i) => q + c.off[i]), twist: [v, V * sin(b), r], wheel: c.wheel }); if (o?.next) o = yield* o;      // 코드가 다른 프로그램에서 돌면 답을 기다린다(tools/grade.mjs)
      if (!o) c.state = '코드 오류'; else if (o.every(isFinite)) c.order = [min(RULE.maxSpeed, max(0, o[0])), min(RULE.maxSteer, max(-RULE.maxSteer, o[1]))]; else c.order = [0, c.order[1]];
      if (o) [c.now = 0, c.ms = 0, c.lag = 0] = o.slice(2);      // 계산 시간: 최근 1초와 전체 평균(ms), 명령이 밀린 시간(초). sim.js 의 pace 가 센다
      const w = c.wheel; c.wheel = [w[0] + v * cos(w[2]) * RULE.tick, w[1] + v * sin(w[2]) * RULE.tick, w[2] + r * RULE.tick];
    }
    yield { t, cars: cars.map(c => ({ team: c.team, pose: body(c), v: c.X[3], order: c.order, scan: c.scan, laps: c.laps, wp: c.wp, dist: c.dist, state: c.state, now: c.now })) };
    for (const c of cars) {
      c.hs.splice(0, RULE.sub); for (let i = 0; i < RULE.sub; i++) c.hs.push(c.order[1]);
      step(c.X, c.hs.slice(0, RULE.sub), new Array(RULE.sub).fill(c.order[0]), p); c.top = max(c.top, c.X[3]);
      const B = body(c); let j = c.i, best = 1e9;
      for (const [x, y, i] of m.spots) { if ((i - c.i + 8 + n) % n > 32) continue; const d = (x - B[0]) ** 2 + (y - B[1]) ** 2; if (d < best) best = d, j = i; }
      // 웨이포인트는 순서대로 센다. 뒤로 가면 줄고, 전에 간 곳을 넘어야 기록(wp)이 늘어난다. at 은 마지막으로 늘어난 때다.
      const q = (j - c.i + n) % n; c.n += q > n / 2 ? q - n : q; if (c.n > c.wp) { c.wp = min(c.n, n * laps); c.at = t + RULE.tick; }
      c.dist += ((m.s[j] - m.s[c.i] + 1.5 * m.length) % m.length) - m.length / 2; c.i = j;
      if (c.wp >= n * (c.laps.length + 1)) c.laps.push(t + RULE.tick);
      if (c.state !== RUN) continue;
      const gap = min(...corners(B).map(q => wall(m, ...q))); c.gap = min(c.gap, gap); if (gap < .0125) c.state = '벽 충돌';
      else if (boxes.some(b => touching(B, b))) c.state = '장애물 충돌';
      else if (c.laps.length >= laps) c.state = '완주';
    }
    if (cars.length === 2) {
      back = chaser(back, ((m.s[cars[0].i] - m.s[cars[1].i] + 1.5 * m.length) % m.length) - m.length / 2);
      if (touching(...cars.map(body))) cars[back].state = '추돌';
    }
    if (cars.some(c => c.state !== RUN)) break;
  }
  if (cars.length === 1 && cars[0].state === RUN) cars[0].state = '시간 초과';
  const out = cars.map(c => ({ team: c.team, state: c.state, laps: c.laps.length, wp: c.wp, of: n * laps, at: c.at, dist: c.dist, time: c.state === '완주' ? c.laps.at(-1) : null, split: c.laps.map((q, i) => q - (c.laps[i - 1] || 0)), gap: c.gap, top: c.top, ms: c.ms, lag: c.lag }));
  return { cond, t, cars: out, winner: out.length < 2 ? -1 : winner(out) };
}
// 한 팀의 점수. runs: 맵마다의 { wp, at, split }. wp: 세 맵에서 통과한 웨이포인트의 합, time: 맵마다 마지막 웨이포인트를 지난 때의 합(초)
export const score = runs => { const add = k => runs.reduce((a, r) => a + (r[k] || 0), 0), laps = runs.flatMap(r => r.split || []); return { wp: add('wp'), of: add('of'), time: Math.round(add('at') * 1000) / 1000, best: laps.length ? min(...laps) : null }; };
// 순위: 웨이포인트가 많은 팀, 같으면 시간이 짧은 팀. 둘 다 같으면 같은 순위다. 비교용(기본 코드 easy 와 ta)은 순위가 없다. 채점과 Ranking 이 함께 쓴다.
export const EXTRA = ['easy', 'ta'];
export function rank(rows) {
  const worse = (a, b) => b.wp - a.wp || a.time - b.time; rows.sort(worse);
  for (const r of rows) r.rank = null; const T = rows.filter(r => !EXTRA.includes(r.team));
  for (const [i, r] of T.entries()) r.rank = i && !worse(T[i - 1], r) ? T[i - 1].rank : i + 1; return rows;
}
// 부딪히면 뒤에 있던 차의 책임이다. 앞지르는 차는 1 m 넘게 앞서야 뒤차가 아니게 된다. gap: 0번 차가 1번 차보다 앞선 거리.
export const chaser = (back, gap) => gap > 1 ? 1 : gap < -1 ? 0 : back;
// 먼저 완주하면 이긴다. 한 대가 사고를 내면 다른 차가 이긴다. 시간이 끝나면 더 멀리 간 차가 이긴다.
export function winner(c) {
  const rank = c.map(q => q.state === '완주' ? 2 : q.state === '달리는 중' ? 1 : 0);
  return rank[0] !== rank[1] ? +(rank[1] > rank[0]) : rank[0] && c[0].dist !== c[1].dist ? +(c[1].dist > c[0].dist) : -1;
}
