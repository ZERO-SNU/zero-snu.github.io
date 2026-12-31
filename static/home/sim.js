// 홈 시연의 주행 로직. 화면과 무관한 순수 계산이라 node tools/test_sim.mjs 로 시험한다.
// 단위: m, rad. x 오른쪽, y 위쪽.
export const CAR = { scale: 1.35, half: .2, base: .324 * 1.35, lidar: .268 * 1.35 };
export const BOX = .15;                       // 장애물 상자 한 변의 절반
const DS = .3, N = 34, DW = .1, K = 14, W = 2 * K + 1;   // 계획: 0.3 m 간격 34줄, 좌우 0.1 m 간격 29칸
const WALL = CAR.half + .06, GAP = .2 + CAR.half + .04;  // 벽, 장애물 중심까지 필요한 거리
const { hypot, atan2, sin, cos, abs, min, max, sqrt, PI, exp, random } = Math;
export const wrap = a => atan2(sin(a), cos(a));
const gauss = () => sqrt(-2 * Math.log(1 - random())) * cos(2 * PI * random());

const segsOf = p => p.map((a, i) => { const b = p[(i + 1) % p.length]; return [a[0], a[1], b[0] - a[0], b[1] - a[1]]; });
export const boxSegs = o => segsOf([[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([u, v]) => {
  const c = cos(o.a) * BOX, s = sin(o.a) * BOX; return [o.x + u * c - v * s, o.y + u * s + v * c]; }));
const inPoly = (p, x, y) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
  const [a, b] = p[i], [c, d] = p[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) r = !r; } return r; };

export function cast(segs, x, y, a, far) {
  const u = cos(a), v = sin(a); let best = far;
  for (const [px, py, ex, ey] of segs) {
    const den = u * ey - v * ex; if (abs(den) < 1e-9) continue;
    const qx = px - x, qy = py - y, t = (qx * ey - qy * ex) / den;
    if (t > 0 && t < best) { const k = (qx * v - qy * u) / den; if (k >= 0 && k <= 1) best = t; }
  }
  return best;
}

export function makeTrack(raw) {
  const walls = [raw.outer, ...raw.inner].flatMap(segsOf), L = raw.line, n = L.length, line = [];
  for (let i = 0; i < n; i++) {
    const a = L[(i + n - 3) % n], b = L[(i + 3) % n], h = atan2(b[1] - a[1], b[0] - a[0]);
    line.push({ x: L[i][0], y: L[i][1], h, l: cast(walls, L[i][0], L[i][1], h + PI / 2, 9), r: cast(walls, L[i][0], L[i][1], h - PI / 2, 9) });
  }
  const step = hypot(L[1][0] - L[0][0], L[1][1] - L[0][1]);
  line.forEach((p, i) => p.k = wrap(line[(i + 3) % n].h - line[(i + n - 3) % n].h) / (6 * step));
  return { raw, walls, line, step, inside: (x, y) => inPoly(raw.outer, x, y) && !raw.inner.some(p => inPoly(p, x, y)) };
}
const wallDist = (T, x, y) => { let m = 9; for (const [a, b, u, v] of T.walls) { const t = max(0, min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v))); m = min(m, hypot(x - a - t * u, y - b - t * v)); } return m; };
export const nearest = (T, x, y, from = -1) => { const n = T.line.length; let b = 0, m = 1e9;
  const lo = from < 0 ? 0 : from - 15, hi = from < 0 ? n : from + 25;
  for (let q = lo; q < hi; q++) { const i = (q + n) % n, p = T.line[i], d = hypot(p.x - x, p.y - y); if (d < m) m = d, b = i; } return b; };
// 주행선에서 옆으로 d 만큼 벗어난 점
const at = (T, i, d) => { const p = T.line[i]; return [p.x - sin(p.h) * d, p.y + cos(p.h) * d]; };

// 장애물을 놓아도 되는 자리인가. 안 되면 이유를 돌려준다.
export function canPlace(T, car, obs, x, y) {
  if (!T.inside(x, y) || wallDist(T, x, y) < BOX) return 'wall';
  if (obs.some(o => hypot(o.x - x, o.y - y) < .45)) return 'box';
  const f = (x - car.x) * cos(car.h) + (y - car.y) * sin(car.h);
  return hypot(x - car.x, y - car.y) < (f > 0 ? 2.1 : .8) ? 'car' : '';
}

// Lattice Planner: 앞쪽 길을 격자로 나누고 가장 덜 꺾이는 점들을 이어 간다(동적 계획법).
export function plan(T, car, obs, prev) {
  const n = T.line.length, i0 = car.i, p0 = T.line[i0], d0 = -(car.x - p0.x) * sin(p0.h) + (car.y - p0.y) * cos(p0.h);
  const stride = Math.round(DS / T.step), idx = j => (i0 + j * stride) % n, nodes = [];
  let cost = new Float64Array(W).fill(Infinity); const from = [];
  const k0 = max(0, min(W - 1, Math.round(d0 / DW) + K)); cost[k0] = 0;
  const slope = Math.tan(max(-.6, min(.6, wrap(car.h - p0.h)))) * DS / DW;
  let last = 0;
  for (let j = 1; j <= N; j++) {
    const p = T.line[idx(j)], next = new Float64Array(W).fill(Infinity), bk = new Int8Array(W).fill(-1);
    let any = false;
    for (let w = 0; w < W; w++) {
      const d = (w - K) * DW; if (d > p.l || -d > p.r) continue;
      let ok = d <= max(p.l - WALL, 0) && -d <= max(p.r - WALL, 0) && d * p.k < .6, c = .5 * d * d;
      const [x, y] = at(T, idx(j), d);
      if (ok) for (const o of obs) { const g = hypot(o.x - x, o.y - y); if (g < GAP) { ok = false; break; } if (g < GAP + .25) c += 6 * (GAP + .25 - g); }
      nodes.push([x, y, ok]); if (!ok) continue;
      if (prev) c += .25 * abs(d - (prev[j] ?? d));
      for (let q = max(0, w - 2); q <= min(W - 1, w + 2); q++) {
        const e = w - q, s = cost[q] + c + .35 * e * e + (j === 1 ? .3 * (e - slope) ** 2 : 0);
        if (s < next[w]) next[w] = s, bk[w] = q, any = true;
      }
    }
    if (!any) break;
    from.push(bk); cost = next; last = j;
  }
  const off = [d0]; let w = cost.indexOf(min(...cost));
  if (last) { const t = []; for (let j = last; j >= 1; j--) { t.push((w - K) * DW); w = from[j - 1][w]; } off.push(...t.reverse()); }
  for (let r = 0; r < 3; r++) for (let j = 1, a = off[0]; j < off.length - 1; j++) { const v = off[j]; off[j] = (a + 2 * v + off[j + 1]) / 4; a = v; }
  const path = off.flatMap((d, j) => j === off.length - 1 ? [at(T, idx(j), d)] : [0, 1, 2].map(q => at(T, (idx(j) + Math.round(q * stride / 3)) % n, d + (off[j + 1] - d) * q / 3)));
  return { path, off, nodes, blocked: last < N, room: last * DS };
}

export function makeCar(T, i = 0) { const p = T.line[i]; return { x: p.x, y: p.y, h: p.h, v: 0, steer: 0, i }; }

// Pure Pursuit: 경로 위 조금 앞의 점을 향해 핸들을 꺾는다.
export function drive(T, car, P, dt) {
  const Ld = .5 + .2 * car.v, path = P.path; let g = path.at(-1);
  for (const q of path) if (hypot(q[0] - car.x, q[1] - car.y) >= Ld && cos(atan2(q[1] - car.y, q[0] - car.x) - car.h) > 0) { g = q; break; }
  const a = wrap(atan2(g[1] - car.y, g[0] - car.x) - car.h), want = max(-.5, min(.5, atan2(2 * CAR.base * sin(a), max(Ld, .3))));
  car.steer += max(-5 * dt, min(5 * dt, want - car.steer));
  let v = 3.4;                                                  // 앞쪽 굽은 정도와 남은 거리로 속도를 정한다
  for (let j = 3; j < path.length - 3; j += 2) {
    const A = path[j - 3], B = path[j], C = path[j + 3], k = abs(wrap(atan2(C[1] - B[1], C[0] - B[0]) - atan2(B[1] - A[1], B[0] - A[0]))) / .3;
    v = min(v, sqrt(3.2 / max(k, .05) + 2 * 2.5 * max(0, j - 4) * .1));
  }
  if (P.blocked) v = min(v, sqrt(max(0, 2 * 2.5 * (P.room - 1.1))));
  car.v += max(-6 * dt, min(2.5 * dt, v - car.v)); if (car.v < .02 && v === 0) car.v = 0;
  const w = car.v * Math.tan(car.steer) / CAR.base;
  car.x += car.v * cos(car.h + w * dt / 2) * dt; car.y += car.v * sin(car.h + w * dt / 2) * dt; car.h = wrap(car.h + w * dt);
  car.i = nearest(T, car.x, car.y, car.i); car.goal = g;
  return { v: car.v, w };
}

export const lidarPose = c => [c.x + cos(c.h) * CAR.lidar, c.y + sin(c.h) * CAR.lidar];
export function scan(T, car, obs, beams = 109, fov = 1.5 * PI) {
  const segs = T.walls.concat(obs.flatMap(boxSegs)), [x, y] = lidarPose(car), out = [];
  for (let b = 0; b < beams; b++) { const a = car.h - fov / 2 + fov * b / (beams - 1), r = cast(segs, x, y, a, 12); out.push([x + cos(a) * r, y + sin(a) * r, r, a - car.h]); }
  return out;
}

// Particle Filter: 후보마다 "여기 있다면 보일 거리"를 계산해 실제 LiDAR와 비슷한 후보만 남긴다.
export function scatter(car, n = 100, s = .7) { return Array.from({ length: n }, () => ({ x: car.x + gauss() * s, y: car.y + gauss() * s, h: car.h + gauss() * .35 })); }
export function locate(T, ps, u, dt, z) {
  const use = z.filter((_, i) => i % 9 === 0); let sum = 0;
  for (const p of ps) {
    const v = u.v + gauss() * .25, w = u.w + gauss() * .35; p.x += v * cos(p.h) * dt + gauss() * .02; p.y += v * sin(p.h) * dt + gauss() * .02; p.h += w * dt + gauss() * .015;
    let e = 0; if (T.inside(p.x, p.y)) { const [x, y] = lidarPose(p); for (const q of use) e += min(1, (cast(T.walls, x, y, p.h + q[3], 12) - q[2]) ** 2); p.w = exp(-e / .6); } else p.w = 1e-12;
    sum += p.w;
  }
  const out = [], st = sum / ps.length; let c = ps[0].w, i = 0, r = random() * st;
  for (let k = 0; k < ps.length; k++, r += st) { while (r > c && i < ps.length - 1) c += ps[++i].w; out.push({ x: ps[i].x, y: ps[i].y, h: ps[i].h }); }
  return out;
}
export { wallDist };
