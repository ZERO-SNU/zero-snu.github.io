// 대회 시뮬레이터. 물리는 실제 차의 주행 기록으로 맞춘 모델이다(node tools/test_race.mjs 로 확인). 브라우저와 node 에서 모두 돈다.
export const RULE = { far: 10, maxSteer: .33, maxSpeed: 6, tick: .025, sub: 10, late: 8, laps: 3, limit: 60, halfL: .25, halfW: .155, box: .15 };
const { sin, cos, atan, atan2, sqrt, abs, min, max, floor, hypot, PI, tan } = Math;
const DT = .0025, L = .324, G = 9.81, ERPM = 4539.9, MID = .162, LIDAR = .268, RES = .025;
export const TYRE = [1.0801, -.7718, -.0029, .0667, .0228, .4974, 4.9182, .5835, 9.9752, .0232, .162, .0014, .9339, .6370, .2171, .0196];
const MOTOR = [.1394, .399, .2035, .030, .0197], VESC = [.004, 3e-5, .0001, .1, 25000, 60, -30];
const tyre = (a, mu, C, fz, g) => mu * fz * g * sin(1.3 * atan(C * a / (1.3 * mu * max(g, .15))));

export function step(X, steer, speed, p, grip) {
  let [k1, k3, b, , lag, muf, Cf, mur, Cr, J, lr, circ, kr, circ2, fd, hc] = p; muf *= grip; mur *= grip;
  const lf = L - lr, [kp, ki, kd, kf, ramp, Imax, Imin] = VESC, [a1, a0, a2, , sl] = MOTOR;
  for (let i = 0; i < steer.length; i++) {
    let [x, y, yaw, u, v, r, act, s, it, pe, d, I] = X, c = steer[i], Iw = 0;
    c = (k1 * c + k3 * c ** 3) * (c > 0 ? 1 : kr) + b; act += (c - act) * DT / (lag + DT);
    const tgt = speed[i] * ERPM, st = ramp * DT; s = tgt > s ? min(s + st, tgt) : max(s - st, tgt);
    const e = s - u * 1.0113 * ERPM;
    if (abs(s) < 500) { it = 0; pe = e; }
    else {
      d += (1 - (1 - kf) ** (DT * 1000)) * ((e - pe) * kd / DT / 20 - d); pe = e;
      const o = min(1, max(-1, e * kp / 20 + it + d)); it = min(1, max(-1, it + e * ki * DT / 20)); Iw = max(Imin, o * Imax);
    }
    I += (Iw - I) * DT / .004; const lim = (muf + mur) / 2 * G * .98, drive = min(lim, max(-lim, a1 * I)), ay = u * r;
    const ax = drive - (u > .02 ? a0 + a2 * u : u < -.02 ? -a0 : 0) - sl * ay * ay * .6;
    let nu = u + DT * (ax + v * r); if (tgt >= 0) nu = max(nu, 0);
    const w = min(1, max(0, (u - .3) / .7)), U = max(u, .5), vy = v + lr * r, ff = lr / L * G - ax * hc / L, fr = lf / L * G + ax * hc / L;
    const use = circ * abs(drive) / G, use2 = min(.98 * mur, circ2 * abs(drive) / G), gf = sqrt(max(.05, 1 - (use / muf) ** 2)), gr = sqrt(max(.05, 1 - (use2 / mur) ** 2));
    const Ff = tyre(act - atan2(vy + lf * r, U), muf, Cf, ff, gf), Fr = tyre(-atan2(vy - lr * r, U), mur, Cr, fr, gr);
    const fy = Ff * cos(act) + fd * drive * sin(act), rn = r + DT * (lf * fy - lr * Fr) / J, vn = vy + DT * (fy + Fr - U * r) - lr * rn;
    r = w * rn + (1 - w) * u * tan(act) / L; v = w * vn;
    x += DT * (u * cos(yaw) - v * sin(yaw)); y += DT * (u * sin(yaw) + v * cos(yaw)); yaw += DT * r;
    X[0] = x; X[1] = y; X[2] = yaw; X[3] = nu; X[4] = v; X[5] = r; X[6] = act; X[7] = s; X[8] = it; X[9] = pe; X[10] = d; X[11] = I;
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
  return { raw, F, w, h, res: RES, ox, oy, s, length: s[n], line: raw.line, boxes: (raw.boxes || []).map(b => [...b, RULE.box, RULE.box]) };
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
// cond 0 은 실측값 그대로, 나머지는 바닥과 조향이 조금씩 다른 차다.
export function* race(m, teams, { cond = 0, noise = .01, laps = RULE.laps } = {}) {
  const rnd = random(cond * 7919 + 1), uni = (a, b) => a + (b - a) * rnd(), gauss = () => sqrt(-2 * Math.log(1 - rnd())) * cos(2 * PI * rnd()), p = [...TYRE]; let grip = 1;
  if (cond) { grip = uni(.85, 1.15); p[3] += uni(-.01, .02); p[2] += uni(-.01, .01); }
  const n = m.line.length, ds = Math.round(p[3] / DT), dv = Math.round(MOTOR[3] / DT), RUN = '달리는 중';
  const cars = teams.map((t, k) => {
    const i = floor(k / teams.length * n), a = m.line[i], b = m.line[(i + 3) % n], h = atan2(b[1] - a[1], b[0] - a[0]), X = new Array(12).fill(0);
    X[0] = a[0] - MID * cos(h); X[1] = a[1] - MID * sin(h); X[2] = h;
    return { ...t, i, X, dist: 0, laps: [], state: RUN, order: [0, 0], off: [0, 0, 0], wheel: [0, 0, 0], hs: new Array(ds + RULE.late + RULE.sub).fill(0), hv: new Array(dv + RULE.late + RULE.sub).fill(0) };
  });
  const body = c => [c.X[0] + MID * cos(c.X[2]), c.X[1] + MID * sin(c.X[2]), c.X[2]]; let back = 0, t = 0;
  for (let k = 0; k < RULE.limit * laps / RULE.tick; k++) {
    t = k * RULE.tick;
    for (const [j, c] of cars.entries()) {
      const [x, y, a, v, , r] = c.X, scan = c.scan = lidar(m, x + LIDAR * cos(a), y + LIDAR * sin(a), a, [...m.boxes, ...cars.filter(o => o !== c).map(o => [...body(o), RULE.halfL, RULE.halfW])]);
      if (noise) { for (let i = 0; i < scan.length; i++) if (scan[i] < RULE.far) scan[i] = min(RULE.far, max(.02, scan[i] + gauss() * noise)); c.off = c.off.map((q, i) => q * .95 + gauss() * .312 * (i < 2 ? .025 : .0105)); }
      const o = c.drive({ k: j, t, scan, pose: body(c).map((q, i) => q + c.off[i]), twist: [v, c.X[4] + MID * r, r], wheel: c.wheel });
      if (!o) c.state = '코드 오류'; else if (o.every(isFinite)) c.order = [min(RULE.maxSpeed, max(0, o[0])), min(RULE.maxSteer, max(-RULE.maxSteer, o[1]))]; else c.order = [0, c.order[1]];
      const w = c.wheel; c.wheel = [w[0] + v * cos(w[2]) * RULE.tick, w[1] + v * sin(w[2]) * RULE.tick, w[2] + r * RULE.tick];
    }
    yield { t, cars: cars.map(c => ({ team: c.team, pose: body(c), v: c.X[3], order: c.order, scan: c.scan, laps: c.laps, dist: c.dist, state: c.state })) };
    for (const c of cars) {
      for (const [h, o] of [[c.hs, c.order[1]], [c.hv, c.order[0]]]) { h.splice(0, RULE.sub); for (let i = 0; i < RULE.sub; i++) h.push(o); }
      step(c.X, c.hs.slice(0, RULE.sub), c.hv.slice(0, RULE.sub), p, grip);
      const B = body(c); let j = c.i, best = 1e9;
      for (let q = -8; q < 25; q++) { const i = (c.i + q + n) % n, d = (m.line[i][0] - B[0]) ** 2 + (m.line[i][1] - B[1]) ** 2; if (d < best) best = d, j = i; }
      c.dist += ((m.s[j] - m.s[c.i] + 1.5 * m.length) % m.length) - m.length / 2; c.i = j;
      if (c.dist >= m.length * (c.laps.length + 1)) c.laps.push(t + RULE.tick);
      if (c.state !== RUN) continue;
      if (corners(B).some(q => wall(m, ...q) < .0125)) c.state = '벽 충돌';
      else if (m.boxes.some(b => touching(B, b))) c.state = '장애물 충돌';
      else if (c.laps.length >= laps) c.state = '완주';
    }
    if (cars.length === 2) {
      back = chaser(back, ((m.s[cars[0].i] - m.s[cars[1].i] + 1.5 * m.length) % m.length) - m.length / 2);
      if (touching(...cars.map(body))) cars[back].state = '추돌';
    }
    if (cars.some(c => c.state !== RUN)) break;
  }
  if (cars.length === 1 && cars[0].state === RUN) cars[0].state = '시간 초과';
  const out = cars.map(c => ({ team: c.team, state: c.state, laps: c.laps.length, dist: c.dist, time: c.state === '완주' ? c.laps.at(-1) : null, best: c.laps.length ? min(...c.laps.map((q, i) => q - (c.laps[i - 1] || 0))) : null }));
  return { cond, t, cars: out, winner: out.length < 2 ? -1 : winner(out) };
}
// 부딪히면 뒤에 있던 차의 책임이다. 앞지르는 차는 1 m 넘게 앞서야 뒤차가 아니게 된다. gap: 0번 차가 1번 차보다 앞선 거리.
export const chaser = (back, gap) => gap > 1 ? 1 : gap < -1 ? 0 : back;
// 먼저 완주하면 이긴다. 한 대가 사고를 내면 다른 차가 이긴다. 시간이 끝나면 더 멀리 간 차가 이긴다.
export function winner(c) {
  const rank = c.map(q => q.state === '완주' ? 2 : q.state === '달리는 중' ? 1 : 0);
  return rank[0] !== rank[1] ? +(rank[1] > rank[0]) : rank[0] && c[0].dist !== c[1].dist ? +(c[1].dist > c[0].dist) : -1;
}
