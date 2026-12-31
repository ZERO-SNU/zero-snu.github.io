// 채점: node grade.mjs <teams 폴더> <board.json>. 팀마다 조건 3개로 혼자 달리고, 두 팀씩 자리를 바꿔 두 번 겨룬다.
// 코드가 그대로인 경기는 board.json 의 지난 결과를 쓴다. 경기마다 따로 띄운 프로세스에서 돌리고, 답이 없으면 끈다.
import fs from 'fs'; import path from 'path'; import { createHash } from 'crypto'; import { spawn } from 'child_process'; import { fileURLToPath } from 'url'; import os from 'os';
const me = fileURLToPath(import.meta.url), R = path.join(path.dirname(me), '../static/race/'), OK = /\.(py|yaml|yml|xml|csv|json|cfg|txt)$/;
export function read(dir, at = '') {
  const r = {}; for (const e of fs.readdirSync(path.join(dir, at), { withFileTypes: true })) { const p = at ? at + '/' + e.name : e.name; if (e.name.startsWith('.') || e.name === '__pycache__') continue; if (e.isDirectory()) Object.assign(r, read(dir, p)); else if (e.isFile() && OK.test(e.name) && fs.statSync(path.join(dir, p)).size < 2e6) r[p] = fs.readFileSync(path.join(dir, p), 'utf8'); } return r;
}
const raw = () => JSON.parse(fs.readFileSync(R + 'maps/venue.json')), hash = s => createHash('sha256').update(s).digest('hex').slice(0, 16);
if (process.argv[2] === '--one') {
  const { loadPyodide } = await import(process.env.PYODIDE || 'pyodide'), { load, open } = await import('../static/race/sim.js'), { teams, cond, log } = JSON.parse(fs.readFileSync(0, 'utf8')); let last = [];
  const env = await load(loadPyodide, fs.readFileSync(R + 'ros.py', 'utf8')), t0 = performance.now(); let r;
  try { const g = await open(env, raw(), teams, (k, s, kind) => { if (log) console.error(k, s); if (kind === 'bad') last.push(s); }, { cond }); for (; ;) { const q = g.next(); if (q.done) { r = q.value; break; } if (Math.round(q.value.t * 40) % 40 === 0) console.log('.'); } }
  catch (e) { r = { cond, error: String(e.message || e).split('\n').slice(-3).join(' ').slice(0, 300), cars: [] }; }
  if (last.length) r.error = (r.cars.some(c => c.state === '코드 오류') ? last.filter(s => !/^\[ERROR\]|^\s|Traceback/.test(s)).at(-1) : r.error); r.ms = Math.round(performance.now() - t0);
  console.log('\nRESULT ' + JSON.stringify(r)); process.exit(0);
}
const one = job => new Promise(done => {
  const p = spawn(process.execPath, [me, '--one'], { stdio: ['pipe', 'pipe', 'inherit'] }); let out = '', timer; const alive = s => { clearTimeout(timer); timer = setTimeout(() => p.kill('SIGKILL'), s * 1000); };
  alive(90); p.stdout.on('data', d => { out += d; alive(30); }); p.on('close', () => { clearTimeout(timer); const m = out.match(/RESULT (.*)/); done(m ? JSON.parse(m[1]) : { cond: job.cond, error: '코드가 30초 동안 답하지 않아 멈췄다', cars: [] }); }); p.stdin.end(JSON.stringify(job));
});
const [, , dir, boardFile] = process.argv, old = fs.existsSync(boardFile) ? JSON.parse(fs.readFileSync(boardFile)) : { cache: {}, teams: [] }, sim = hash(['engine.js', 'ros.py', 'sim.js', 'maps/venue.json'].map(f => fs.readFileSync(R + f, 'utf8')).join('')), cache = {};
const teams = fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory() && /^[\w.-]{1,30}$/.test(e.name)).map(e => ({ team: e.name, files: read(path.join(dir, e.name)) })).filter(t => Object.keys(t.files).length); for (const t of teams) t.key = hash(sim + JSON.stringify(t.files));
const jobs = []; for (const t of teams) for (const cond of [0, 1, 2]) jobs.push({ id: `${t.key} ${cond}`, teams: [t], cond });
for (const [i, a] of teams.entries()) for (const b of teams.slice(i + 1)) for (const T of [[a, b], [b, a]]) jobs.push({ id: T.map(t => t.key).join(' '), teams: T, cond: 0 });
const todo = jobs.filter(j => !(cache[j.id] = old.cache?.[j.id])); console.log(`경기 ${jobs.length}개 중 새로 ${todo.length}개`);
await Promise.all(Array.from({ length: Math.min(4, os.availableParallelism()) }, async () => { for (let j; j = todo.shift();) { const r = await one({ teams: j.teams.map(({ team, files }) => ({ team, files })), cond: j.cond }); cache[j.id] = { error: r.error, winner: r.winner, cars: r.cars.map(c => ({ state: c.state, laps: c.laps, time: c.time, best: c.best })) }; console.log(j.teams.map(t => t.team).join(' 대 '), j.cond, r.cars.map(c => `${c.state} ${c.time?.toFixed(2) || ''}`).join(' / '), r.error || '', r.ms + ' ms'); } }));
const now = new Date().toISOString(), rows = teams.map(t => {
  const solo = [0, 1, 2].map(c => cache[`${t.key} ${c}`]), done = solo.filter(r => r.cars[0]?.time), prev = old.teams.find(q => q.team === t.team); let win = 0, lose = 0;
  for (const j of jobs) if (j.teams.length > 1 && j.teams.includes(t)) { const w = cache[j.id].winner; if (w >= 0) j.teams[w] === t ? win++ : lose++; }
  return { team: t.team, done: done.length, time: done.length ? done.reduce((a, r) => a + r.cars[0].time, 0) / done.length : null, best: done.length ? Math.min(...done.map(r => r.cars[0].best)) : null, win, lose, note: done.length === 3 ? '' : solo.map(r => r.error || r.cars[0]?.state).find(s => s && s !== '완주'), at: prev?.key === t.key ? prev.at : now, key: t.key, files: Object.keys(t.files) };
}).sort((a, b) => b.done - a.done || (a.time ?? 1e9) - (b.time ?? 1e9) || b.win - a.win);
fs.writeFileSync(boardFile, JSON.stringify({ commit: process.env.GITHUB_SHA || '', updated: now, teams: rows, cache }, null, 1)); console.table(rows.map(({ team, done, time, best, win, lose, note }) => ({ team, done, time, best, win, lose, note })));
