// 채점: node grade.mjs <teams 폴더> <board.json>. 팀마다 맵 3개(장애물 없음, 적음, 많음)를 혼자 달린다.
// 코드가 그대로인 경기는 board.json 의 지난 결과를 쓴다. 경기마다 따로 띄운 프로세스에서 돌리고, 답이 없으면 끈다. 계산 시간도 재므로 한꺼번에 둘까지만 돌린다.
// 최종 평가(final.mjs)는 환경 변수 ROUNDS 로 다른 상자 배치를 준다.
import fs from 'fs'; import path from 'path'; import { createHash } from 'crypto'; import { spawn } from 'child_process'; import { fileURLToPath } from 'url'; import os from 'os'; import { rank, score, RULE } from '../static/race/engine.js';
const me = fileURLToPath(import.meta.url), R = path.join(path.dirname(me), '../static/race/'), OK = /\.(py|yaml|yml|xml|csv|json|cfg|txt)$/;
export function read(dir, at = '') {
  const r = {}; for (const e of fs.readdirSync(path.join(dir, at), { withFileTypes: true })) { const p = at ? at + '/' + e.name : e.name; if (e.name.startsWith('.') || e.name === '__pycache__') continue; if (e.isDirectory()) Object.assign(r, read(dir, p)); else if (e.isFile() && (OK.test(e.name) || path.basename(at) === 'resource') && fs.statSync(path.join(dir, p)).size < 2e6) r[p] = fs.readFileSync(path.join(dir, p), 'utf8'); } return r;
}
const raw = () => { const v = JSON.parse(fs.readFileSync(R + 'maps/venue.json')); if (process.env.ROUNDS) v.rounds = JSON.parse(process.env.ROUNDS); return v; }, hash = s => createHash('sha256').update(s).digest('hex').slice(0, 16);
if (process.argv[2] === '--one') {
  const { loadPyodide } = await import(process.env.PYODIDE || 'pyodide'), { load, open } = await import('../static/race/sim.js'), { teams, cond, log } = JSON.parse(fs.readFileSync(0, 'utf8')); let last = [];
  const env = await load(loadPyodide, fs.readFileSync(R + 'ros.py', 'utf8')), t0 = performance.now(); let r;
  try { const g = await open(env, raw(), teams, (k, s, kind) => { if (log) console.error(k, s); if (kind === 'bad') last.push(s); }, { cond }); for (; ;) { const q = g.next(); if (q.done) { r = q.value; break; } if (Math.round(q.value.t * 40) % 40 === 0) console.log('.'); } }
  catch (e) { r = { cond, error: String(e.message || e).split('\n').slice(-3).join(' ').slice(0, 300), cars: [] }; }
  if (last.length) r.error = (r.cars.some(c => c.state === '코드 오류') ? last.filter(s => !/^\[ERROR\]|^\s|Traceback/.test(s)).at(-1) : r.error); r.ms = Math.round(performance.now() - t0); r.speed = env.py.runPython('import ros; ros.scale()');
  console.log('\nRESULT ' + JSON.stringify(r)); process.exit(0);
}
const one = job => new Promise(done => {
  const p = spawn(process.execPath, [me, '--one'], { stdio: ['pipe', 'pipe', 'inherit'] }); let out = '', timer; const alive = s => { clearTimeout(timer); timer = setTimeout(() => p.kill('SIGKILL'), s * 1000); };
  alive(90); p.stdout.on('data', d => { out += d; alive(30); }); p.on('close', () => { clearTimeout(timer); const m = out.match(/RESULT (.*)/); done(m ? JSON.parse(m[1]) : { cond: job.cond, error: '코드가 30초 동안 답하지 않아 멈췄다', cars: [] }); }); p.stdin.end(JSON.stringify(job));
});
const [, , dir, boardFile] = process.argv, old = fs.existsSync(boardFile) ? JSON.parse(fs.readFileSync(boardFile)) : { cache: {}, teams: [] }, sim = hash(['engine.js', 'ros.py', 'sim.js', 'maps/venue.json'].map(f => fs.readFileSync(R + f, 'utf8')).join('') + (process.env.ROUNDS || '')), conds = raw().rounds.map((_, i) => i), cache = {};
const teams = fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory() && /^[\w.-]{1,30}$/.test(e.name)).map(e => ({ team: e.name, files: read(path.join(dir, e.name)) })).filter(t => Object.keys(t.files).length); for (const t of teams) { t.code = hash(JSON.stringify(Object.entries(t.files).sort(([a], [b]) => a < b ? -1 : 1))); t.key = hash(sim + t.code); }
const jobs = []; for (const t of teams) for (const cond of conds) jobs.push({ id: `${t.key} ${cond}`, teams: [t], cond });
const todo = jobs.filter(j => !(cache[j.id] = old.cache?.[j.id])); console.log(`경기 ${jobs.length}개 중 새로 ${todo.length}개`);
await Promise.all(Array.from({ length: Math.min(2, os.availableParallelism()) }, async () => { for (let j; j = todo.shift();) { const r = await one({ teams: j.teams.map(({ team, files }) => ({ team, files })), cond: j.cond }); cache[j.id] = { error: r.error, cars: r.cars.map(c => ({ state: c.state, laps: c.laps, time: c.time, split: c.split, gap: c.gap, top: c.top, wp: c.wp, at: c.at, ms: c.ms, lag: c.lag })) }; console.log(j.teams.map(t => t.team).join(' 대 '), j.cond, r.cars.map(c => `${c.state} ${c.time?.toFixed(2) || ''}`).join(' / '), r.error || '', r.ms + ' ms', '빠르기 ' + r.speed?.toFixed(2)); } }));
const now = new Date().toISOString(), of = raw().line.length * RULE.laps, rows = rank(teams.map(t => {
  const solo = conds.map(c => cache[`${t.key} ${c}`]), runs = solo.map(r => ({ state: r.error || r.cars[0]?.state || '실행 실패', laps: r.cars[0]?.laps || 0, time: r.cars[0]?.time || null, split: r.cars[0]?.split, gap: r.cars[0]?.gap, top: r.cars[0]?.top, ms: r.cars[0]?.ms, lag: r.cars[0]?.lag, wp: r.cars[0]?.wp || 0, of, at: r.cars[0]?.at || 0 })), prev = old.teams.find(q => q.team === t.team), same = prev?.code === t.code;      // 시뮬레이터만 바뀌어 다시 채점한 것은 새로 올린 것으로 치지 않는다
  return { team: t.team, ...score(runs), runs, at: same ? prev.at : now, fresh: !same, key: t.key, code: t.code, files: Object.keys(t.files) };
}));
// 순위 그래프와 Garage 가 읽는 기록. 코드가 바뀐 팀이 있거나 순위가 달라졌을 때만 한 줄 늘어난다.
const history = old.history || [], fresh = rows.filter(r => r.fresh), ranks = Object.fromEntries(rows.filter(r => r.rank).map(r => [r.team, r.rank])), before = history.at(-1)?.rank || {}; if (fresh.length || Object.keys(ranks).some(k => ranks[k] !== before[k])) history.push({ at: now, rank: ranks, new: fresh.map(({ team, wp, of, time, runs }) => ({ team, wp, of, time, runs })) }); for (const r of rows) delete r.fresh;
fs.writeFileSync(boardFile, JSON.stringify({ commit: process.env.GITHUB_SHA || '', updated: now, teams: rows, history, cache }, null, 1)); console.table(rows.map(({ team, rank, wp, of, time, best }) => ({ team, rank, wp, of, time, best })));
