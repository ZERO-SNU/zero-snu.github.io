// 대회장 지도 위에 차를 그린다. Home 과 Drive 가 함께 쓴다.
// all: 달린 길을 지우지 않고 모두 남긴다. 노드가 보낸 길(routes)은 토픽마다 색을 달리해 그린다.
export const HUE = ['#0b8a4b', '#8a3ffc', '#b5179e', '#5b6472'];
// 점 p 에서 꺾은선 L 까지 가장 가까운 점과 거리
export function nearest(L, p) {
  let best = [...L[0], Math.hypot(L[0][0] - p[0], L[0][1] - p[1])];
  for (let i = 1; i < L.length; i++) { const [a, b] = L[i - 1], u = L[i][0] - a, v = L[i][1] - b, t = Math.max(0, Math.min(1, ((p[0] - a) * u + (p[1] - b) * v) / (u * u + v * v || 1))), x = a + t * u, y = b + t * v, d = Math.hypot(x - p[0], y - p[1]); if (d < best[2]) best = [x, y, d]; }
  return best;
}
// 차에서 벽과 상자까지 n 개의 거리(앞 270도, 최대 10 m). 첫 화면 그림에만 쓴다. 채점은 engine.js 의 lidar 가 한다.
export const edges = (raw, boxes) => [...raw.walls, ...boxes.map(([x, y, r]) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => [x + .15 * (i * Math.cos(r) - j * Math.sin(r)), y + .15 * (i * Math.sin(r) + j * Math.cos(r))]))].flatMap(W => W.map((p, i) => [...p, ...W[(i + 1) % W.length]]));
export const beams = (S, [x, y, r], n = 91) => { const X = x + .165 * Math.cos(r), Y = y + .165 * Math.sin(r); return Array.from({ length: n }, (_, i) => { const q = r + (2 * i / (n - 1) - 1) * .75 * Math.PI, c = Math.cos(q), s = Math.sin(q); let best = 10;
  for (const [a, b, u, v] of S) { const dx = u - a, dy = v - b, D = c * dy - s * dx, t = ((a - X) * dy - (b - Y) * dx) / D, k = ((a - X) * s - (b - Y) * c) / D; if (t > 0 && t < best && k >= 0 && k <= 1) best = t; } return best; }); };
export function map(canvas, raw, { road = '#e6edf7', edge = '#0f1728', car = '#1d5fc4', line = car, fan = '', all = false } = {}) {
  const g = canvas.getContext('2d'), P = raw.walls.flat(), xs = P.map(p => p[0]), ys = P.map(p => p[1]), a = Math.min(...xs) - .5, top = Math.max(...ys) + .5, w = Math.max(...xs) + .5 - a, h = top - Math.min(...ys) + .5; let M, trail = [], now = null, boxes = [], routes = {}; const off = new Set();
  const stroke = (L, c, k) => { if (L.length < 2) return; g.strokeStyle = c; g.lineWidth = k; g.beginPath(); L.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); };
  const rect = (x, y, r, l, k, c) => { g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = c; g.fillRect(-l, -k, 2 * l, 2 * k); g.restore(); };
  function draw() {
    if (!M) return; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); g.setTransform(...M); g.fillStyle = road; g.strokeStyle = edge; g.lineWidth = .08; g.beginPath(); for (const W of raw.walls) { W.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); } g.fill('evenodd'); g.stroke(); for (const b of boxes) rect(...b, .15, .15, edge);
    const [s, , , e] = raw.line; rect(...s, Math.atan2(e[1] - s[1], e[0] - s[0]), .05, .5, line); if (!now) return;
    const [x, y, r] = now.pose, n = now.scan?.length, X = x + .165 * Math.cos(r), Y = y + .165 * Math.sin(r), hit = Array.from(now.scan || [], (d, i) => { const q = r + (2 * i / (n - 1) - 1) * .75 * Math.PI; return [X + d * Math.cos(q), Y + d * Math.sin(q), d]; });
    // LiDAR: 닿은 점을 찍는다. fan 색을 주면 차에서 나가는 선도 그린다
    g.lineJoin = 'round'; for (const r of Object.values(routes)) if (!off.has(r.topic)) { stroke(r.past, r.color, .05); stroke(r.now, r.color, .09); }
    if (off.has('/scan')) { } else if (fan) { g.strokeStyle = g.fillStyle = fan; g.globalAlpha = .45; g.lineWidth = .025; g.beginPath(); for (const q of hit) { g.moveTo(X, Y); g.lineTo(q[0], q[1]); } g.stroke(); g.globalAlpha = 1; for (const [u, v, d] of hit) if (d < 10) g.fillRect(u - .05, v - .05, .1, .1); } else { g.fillStyle = '#e01b24'; for (const [u, v, d] of hit) if (d < 10) g.fillRect(u - .04, v - .04, .08, .08); }
    if (all) { if (!off.has('')) stroke(trail, car, .06); } else for (let i = (g.strokeStyle = car, g.lineWidth = .06, 1); i < trail.length; i++) { g.globalAlpha = i / trail.length; g.beginPath(); g.moveTo(trail[i - 1][0], trail[i - 1][1]); g.lineTo(trail[i][0], trail[i][1]); g.stroke(); } g.globalAlpha = 1; rect(x, y, r, .29, .155, car); rect(x + .15 * Math.cos(r), y + .15 * Math.sin(r), r, .04, .13, '#fff');
  }
  const size = () => { const s = getComputedStyle(canvas), W = canvas.clientWidth - parseFloat(s.paddingLeft) * 2, H = canvas.clientHeight - parseFloat(s.paddingTop) * 2, k = devicePixelRatio || 1; if (W < 20 || H < 20) return; const z = Math.min(W / w, H / h); canvas.width = W * k; canvas.height = H * k; M = [z * k, 0, 0, -z * k, ((W - w * z) / 2 - a * z) * k, ((H - h * z) / 2 + top * z) * k]; draw(); };
  new ResizeObserver(size).observe(canvas); size();
  return { boxes(b) { boxes = b; draw(); }, clear() { trail = []; now = null; routes = {}; draw(); }, show(c) { now = c; trail.push(c.pose); if (!all && trail.length > 90) trail.shift(); draw(); },
    // 노드가 새로 보낸 길. 길마다 차에서 가장 가까웠던 점(past)과 차가 벗어난 거리(평균, 최대)를 모은다.
    plan(got, pose) {
      for (const [topic, L] of Object.entries(got)) if (L.length > 1) (routes[topic] ??= { topic, color: HUE[Math.min(HUE.length - 1, Object.keys(routes).length)], past: [], n: 0, sum: 0, max: 0 }).now = L;
      for (const r of Object.values(routes)) { const q = nearest(r.now, pose); r.past.push(q); r.n++; r.sum += q[2]; r.max = Math.max(r.max, q[2]); }
    },
    routes: () => Object.values(routes), toggle(k) { off.has(k) ? off.delete(k) : off.add(k); draw(); return !off.has(k); }, off, save: () => ({ trail, now, boxes, routes }), load(s) { ({ trail, now, boxes, routes } = s); draw(); } };
}
