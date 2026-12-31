// 첫 화면용 가벼운 차(static/home/car.bin)를 만든다. car.js 를 고쳤을 때만 다시 실행한다.
// 홈을 연 브라우저 콘솔에 이 파일 내용을 붙여 넣으면 car.bin 이 내려받아진다.
// 가까운 꼭짓점을 CELL(mm) 격자로 합쳐 줄인다. 덩어리 2개: 몸체, 바퀴 하나(네 번 재사용). gzip 으로 압축한다.
async function bakeCar(BODY = 8, WHEEL = 7) {
  const T = await import('three'), { car, parts } = await import('/home/car.js');
  car.updateWorldMatrix(true, true); const inv = car.matrixWorld.clone().invert(), V3 = T.Vector3;
  const lump = (root, base, skip, CELL) => {
    const map = new Map(), P = [], idx = [], seen = new Set();
    const walk = o => { if (skip.includes(o)) return; if (o.isMesh && o.geometry.type !== 'PlaneGeometry') {
      const g = o.geometry, m = new T.Matrix4().multiplyMatrices(base, o.matrixWorld), nm = new T.Matrix3().getNormalMatrix(m), flip = m.determinant() < 0, c = o.material.color, p = new V3(), n = new V3();
      const id = i => { p.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m); n.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(nm).normalize();
        const k = [p.x, p.y, p.z].map(v => Math.round(v / CELL)).join() + '|' + [n.x, n.y, n.z].map(v => Math.round(v)).join() + '|' + c.getHex(); let a = map.get(k);
        if (a === undefined) { a = P.length; map.set(k, a); P.push([0, 0, 0, 0, 0, 0, 0, c]); } const q = P[a]; q[0] += p.x; q[1] += p.y; q[2] += p.z; q[3] += n.x; q[4] += n.y; q[5] += n.z; q[6]++; return a; };
      const N = g.index ? g.index.count : g.attributes.position.count;
      for (let i = 0; i < N; i += 3) { const t = [0, 1, 2].map(k => id(g.index ? g.index.getX(i + k) : i + k)); if (flip) t.reverse(); if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue; const k = [...t].sort((a, b) => a - b).join(); if (!seen.has(k)) seen.add(k), idx.push(...t); }
    } o.children.forEach(walk); };
    walk(root); return { P, idx };
  };
  const wh = parts['바퀴'], L = [{ ...lump(car, inv, [wh, parts['감지 상자']], BODY) }];
  L.push(lump(wh.children[0], wh.children[0].matrixWorld.clone().invert(), [], WHEEL));
  // 머리말(JSON) + 덩어리마다: 위치 int16 x3(0.05 mm), 법선 int8 x3, 색 uint8 x3, 번호 uint16
  const head = L.map(l => ({ v: l.P.length, i: l.idx.length })), js = new TextEncoder().encode(JSON.stringify(head).padEnd(1024)), parts2 = [js];
  for (const { P, idx } of L) {
    const a = new Int16Array(P.length * 3), n = new Int8Array(P.length * 3), c = new Uint8Array(P.length * 3), v = new V3();
    P.forEach((q, i) => { a.set([q[0] / q[6] * 20, q[1] / q[6] * 20, q[2] / q[6] * 20].map(Math.round), i * 3); v.set(q[3], q[4], q[5]).normalize(); n.set([v.x * 127, v.y * 127, v.z * 127], i * 3); c.set([q[7].r, q[7].g, q[7].b].map(x => Math.round(Math.sqrt(x) * 255)), i * 3); });
    parts2.push(a, n, c, new Uint16Array(idx));
  }
  if (L.some(l => l.P.length > 65535)) throw Error('꼭짓점이 너무 많다');
  return { blob: await new Response(new Blob(parts2).stream().pipeThrough(new CompressionStream('gzip'))).blob(), info: head };
}
if (!window.bakeOnly) bakeCar().then(({ blob, info }) => { console.log(info); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'car.bin'; a.click(); });
