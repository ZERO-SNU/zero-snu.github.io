// 홈 시연 시험: 장애물을 무작위로 놓아도 벽과 장애물에 닿지 않는지 확인한다.  node tools/test_sim.mjs
import fs from 'node:fs'; import assert from 'node:assert';
let seed = 1; Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const src = fs.readFileSync(new URL('../static/home/sim.js', import.meta.url), 'utf8');
const S = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
const T = S.makeTrack(JSON.parse(fs.readFileSync(new URL('../static/home/track.json', import.meta.url))));
const run = (secs, nobs, every) => {
  const car = S.makeCar(T, 30), obs = []; let P, wall = 9, box = 9, dist = 0, still = 0, t = 0, laps = 0;
  for (let f = 0; f < secs * 60; f++, t += 1 / 60) {
    if (nobs && f % (every * 60) === 60) { for (let q = 0; q < 200; q++) { const x = -10.6 + 21.2 * Math.random(), y = -3.8 + 7.6 * Math.random(); if (!S.canPlace(T, car, obs, x, y)) { obs.push({ x, y, a: Math.random() * 3 }); break; } } if (obs.length > nobs) obs.shift(); }
    if (f % 5 === 0) P = S.plan(T, car, obs, P && P.off);
    S.drive(T, car, P, 1 / 60); dist += car.v / 60; if (car.v < .05) still += 1 / 60;
    for (const m of [0, .5, 1]) { const x = car.x + Math.cos(car.h) * S.CAR.base * m, y = car.y + Math.sin(car.h) * S.CAR.base * m; wall = Math.min(wall, S.wallDist(T, x, y)); for (const o of obs) box = Math.min(box, Math.hypot(o.x - x, o.y - y)); }
  }
  return { laps: +(dist / (T.line.length * T.step)).toFixed(1), wall: +wall.toFixed(3), box: +box.toFixed(3), still: +still.toFixed(1) };
};
const clean = run(60, 0); console.log('장애물 없음', clean); assert(clean.laps > 2 && clean.wall > .2);
let hit = 0; for (let k = 0; k < 8; k++) { const r = run(90, 4, 5); console.log('장애물 4개', r); if (r.wall < .15 || r.box < S.BOX + .12) hit++; }
assert.equal(hit, 0, '부딪힌 주행이 있다');
// 위치 추정: 흩뿌린 후보가 실제 위치로 모이는가. 출발점 12곳에서 4초씩.
let miss = 0, worst = 0;
for (let r = 0; r < 12; r++) {
  const car = S.makeCar(T, r * 35); let ps = S.scatter(car), P;
  for (let f = 0; f < 240; f++) { if (f % 5 === 0) P = S.plan(T, car, [], P && P.off); const u = S.drive(T, car, P, 1 / 60); if (f % 6 === 5) ps = S.locate(T, ps, u, .1, S.scan(T, car, [])); }
  const m = k => ps.reduce((a, p) => a + p[k], 0) / ps.length, err = Math.hypot(m('x') - car.x, m('y') - car.y); worst = Math.max(worst, err); if (err > .25) miss++;
}
console.log('위치 추정: 놓친 횟수', miss + '/12', '가장 큰 오차', worst.toFixed(3), 'm'); assert.equal(miss, 0);
