// 대회장 지도 위에 차를 그린다. Home 과 Query 가 함께 쓴다.
export function map(canvas, raw, { road = '#e6edf7', edge = '#0f1728', car = '#1d5fc4', line = car, fan = '' } = {}) {
  const g = canvas.getContext('2d'), P = raw.walls.flat(), xs = P.map(p => p[0]), ys = P.map(p => p[1]), a = Math.min(...xs) - .5, top = Math.max(...ys) + .5, w = Math.max(...xs) + .5 - a, h = top - Math.min(...ys) + .5; let M, trail = [], now = null, boxes = [];
  const rect = (x, y, r, l, k, c) => { g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = c; g.fillRect(-l, -k, 2 * l, 2 * k); g.restore(); };
  function draw() {
    if (!M) return; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); g.setTransform(...M); g.fillStyle = road; g.strokeStyle = edge; g.lineWidth = .08; g.beginPath(); for (const W of raw.walls) { W.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); } g.fill('evenodd'); g.stroke(); for (const b of boxes) rect(...b, .15, .15, edge);
    const [s, , , e] = raw.line; rect(...s, Math.atan2(e[1] - s[1], e[0] - s[0]), .05, .5, line); if (!now) return;
    const [x, y, r] = now.pose, n = now.scan?.length, X = x + .165 * Math.cos(r), Y = y + .165 * Math.sin(r), hit = Array.from(now.scan || [], (d, i) => { const q = r + (2 * i / (n - 1) - 1) * .75 * Math.PI; return [X + d * Math.cos(q), Y + d * Math.sin(q), d]; });
    // LiDAR: fan 색을 주면 보이는 넓이를 칠하고, 아니면 닿은 점을 찍는다
    if (fan) { g.fillStyle = fan; g.beginPath(); g.moveTo(X, Y); for (const q of hit) g.lineTo(q[0], q[1]); g.fill(); } else { g.fillStyle = '#e01b24'; for (const [u, v, d] of hit) if (d < 10) g.fillRect(u - .04, v - .04, .08, .08); }
    g.strokeStyle = car; g.lineWidth = .06; for (let i = 1; i < trail.length; i++) { g.globalAlpha = i / trail.length; g.beginPath(); g.moveTo(trail[i - 1][0], trail[i - 1][1]); g.lineTo(trail[i][0], trail[i][1]); g.stroke(); } g.globalAlpha = 1; rect(x, y, r, .29, .155, car); rect(x + .15 * Math.cos(r), y + .15 * Math.sin(r), r, .04, .13, '#fff');
  }
  const size = () => { const s = getComputedStyle(canvas), W = canvas.clientWidth - parseFloat(s.paddingLeft) * 2, H = canvas.clientHeight - parseFloat(s.paddingTop) * 2, k = devicePixelRatio || 1; if (W < 20 || H < 20) return; const z = Math.min(W / w, H / h); canvas.width = W * k; canvas.height = H * k; M = [z * k, 0, 0, -z * k, ((W - w * z) / 2 - a * z) * k, ((H - h * z) / 2 + top * z) * k]; draw(); };
  new ResizeObserver(size).observe(canvas); size();
  return { boxes(b) { boxes = b; draw(); }, clear() { trail = []; now = null; draw(); }, show(c) { now = c; trail.push(c.pose); if (trail.length > 90) trail.shift(); draw(); } };
}
