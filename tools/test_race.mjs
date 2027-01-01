// 대회 시뮬레이터 시험: 물리와 LiDAR 가 기준 계산과 같은지, 승패 규칙이 맞는지. node tools/test_race.mjs
import fs from 'fs'; import assert from 'assert'; import * as E from '../static/race/engine.js';
const r = JSON.parse(fs.readFileSync(new URL('race_ref.json', import.meta.url))), m = E.makeMap(JSON.parse(fs.readFileSync(new URL('race_boxes.json', import.meta.url))));
const X = new Array(7).fill(0); X[4] = .3; let worst = 0;
r.orders.forEach(([s, v], k) => { E.step(X, Array(10).fill(s), Array(10).fill(v), { ...E.CAR, mu: E.CAR.mu * .9 }); worst = Math.max(worst, ...X.map((x, i) => { const d = Math.abs(x - r.states[k][i]); return i === 4 ? Math.abs(Math.sin(d)) : d; })); });
const scan = E.lidar(m, ...r.at, [...m.raw.boxes.map(b => [...b, .15, .15]), [...r.car, .25, .155]], 181, Math.PI / 2), ds = Math.max(...scan.map((d, i) => Math.abs(d - r.scan[i])));
console.log('물리 최대 차이', worst, '| LiDAR 최대 차이', ds, 'm'); assert(worst < 1e-6); assert(ds < .03);
const box = d => [d, 0, 0, .25, .155]; assert(E.touching(box(0), box(.49)) && !E.touching(box(0), box(.51)));
const c = (state, dist) => ({ state, dist }); assert.equal(E.winner([c('완주', 9), c('달리는 중', 8)]), 0); assert.equal(E.winner([c('벽 충돌', 9), c('달리는 중', 2)]), 1); assert.equal(E.winner([c('벽 충돌', 9), c('벽 충돌', 2)]), -1); assert.equal(E.winner([c('달리는 중', 3), c('달리는 중', 4)]), 1);
let b = 0; for (const g of [-3, -.5, .5, .9]) b = E.chaser(b, g); assert.equal(b, 0); assert.equal(E.chaser(b, 1.1), 1);      // 앞지르다 끼어들면 앞지른 차 책임
assert.deepEqual(E.rank([{ wp: 9, time: 1 }, { wp: 40, time: 40 }, { wp: 60, time: 60 }, { wp: 60, time: 50 }, { wp: 60, time: 60 }]).map(q => [q.wp, q.time, q.rank]), [[60, 50, 1], [60, 60, 2], [60, 60, 2], [40, 40, 4], [9, 1, 5]]);
{ // 웨이포인트: 가운데 길을 그대로 따라가면 세 바퀴에 정확히 3n 개, 벽에 닿으면 거기까지만 센다
  const V = E.makeMap(JSON.parse(fs.readFileSync(new URL('../static/race/maps/venue.json', import.meta.url)))), n = V.line.length, run = drive => { const g = E.race(V, [{ team: 'a', drive }], { noise: 0 }); for (; ;) { const q = g.next(); if (q.done) return q.value.cars[0]; } };
  let i = 0; const a = run(({ pose: [x, y, h] }) => { for (let k = 0; k < 20; k++) { const p = V.line[(i + 1) % n], q = V.line[i % n]; if (Math.hypot(p[0] - x, p[1] - y) < Math.hypot(q[0] - x, q[1] - y)) i++; else break; } const t = V.line[(i + 7) % n], d = Math.atan2(t[1] - y, t[0] - x) - h; return [1.2, Math.atan(2 * .324 * Math.sin(d) / Math.hypot(t[0] - x, t[1] - y))]; });
  assert.equal(a.state, '완주'); assert.equal(a.wp, 3 * n); assert.equal(a.of, 3 * n); assert(Math.abs(a.at - a.time) < 1e-9);
  const b = run(() => [1, 0]); assert.equal(b.state, '벽 충돌'); assert(b.wp > 0 && b.wp < n && b.at > 0); console.log('웨이포인트', n, '개 x 3 =', a.wp, '| 곧게 가면', b.wp, '개');
}
console.log('모두 통과');
