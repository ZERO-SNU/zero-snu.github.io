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
assert.deepEqual(E.rank([{ done: 0, dist: 9 }, { done: 2, time: 40 }, { done: 3, time: 60 }, { done: 0, dist: 20 }, { done: 3, time: 60 }]).map(q => q.rank), [1, 1, 3, 4, 5]);
console.log('모두 통과');
