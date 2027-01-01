// 최종 평가의 상자 배치와 마감 커밋 고르기 시험: node tools/test_final.mjs
import assert from 'assert'; import { layouts, open, venue, last, COUNTS } from './final.mjs';
const m = venue(), L = m.line, n = L.length, at = b => L.reduce((a, p, i) => { const d = Math.hypot(p[0] - b[0], p[1] - b[1]); return d < a[0] ? [d, i] : a; }, [9, 0])[1];
assert.deepEqual(layouts('a', m), layouts('a', m)); assert.notDeepEqual(layouts('a', m), layouts('b', m));
for (let s = 0; s < 8; s++) layouts('시험 ' + s, m).forEach((R, i) => { assert.equal(R.length, COUNTS[i]); assert(open(m, R)); const k = R.map(at); for (const a of k) { assert(a >= 25); for (const b of k) if (a !== b) assert(Math.min((a - b + n) % n, (b - a + n) % n) >= 38); } });
assert(open(m, [])); const p = L[90], q = L[91]; assert(!open(m, [[...p, Math.atan2(q[1] - p[1], q[0] - p[0])]]));   // 길 한가운데의 상자는 막힌 것으로 본다
const P = [['2027-01-10T14:59:59Z', 'b'], ['2027-01-10T15:00:00Z', 'c'], ['2027-01-09T10:00:00Z', 'a']].map(([timestamp, after]) => ({ timestamp, after })); assert.equal(last(P, '2027-01-10T15:00:00Z'), 'b'); assert.equal(last(P, '2027-01-01T00:00:00Z'), undefined);
console.log('모두 통과');
