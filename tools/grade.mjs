// 채점: node grade.mjs <teams 폴더> <board.json> [지난 board.json]. 팀마다 맵 3개(장애물 없음, 적음, 많음)를 혼자 달린다.
// 코드가 그대로인 경기는 지난 결과를 쓴다. GitHub 에서는 저장소의 board.json 이 아니라 지난 채점이 남긴 파일을 준다(race-grade.yml). 경기마다 따로 띄운 프로세스에서 돌린다. 계산 시간도 재므로 한꺼번에 둘까지만 돌린다.
// 최종 평가(final.mjs)는 환경 변수 ROUNDS 로 다른 상자 배치를 준다.
import fs from 'fs'; import path from 'path'; import { createHash } from 'crypto'; import { spawn } from 'child_process'; import { fileURLToPath } from 'url'; import os from 'os'; import { makeMap, race, rank, score, RULE } from '../static/race/engine.js';
const me = fileURLToPath(import.meta.url), R = path.join(path.dirname(me), '../static/race/'), OK = /\.(py|yaml|yml|xml|csv|json|cfg|txt)$/;
export function read(dir, at = '') {
  const r = {}; for (const e of fs.readdirSync(path.join(dir, at), { withFileTypes: true })) { const p = at ? at + '/' + e.name : e.name; if (e.name.startsWith('.') || e.name === '__pycache__') continue; if (e.isDirectory()) Object.assign(r, read(dir, p)); else if (e.isFile() && (OK.test(e.name) || path.basename(at) === 'resource') && fs.statSync(path.join(dir, p)).size < 2e6) r[p] = fs.readFileSync(path.join(dir, p), 'utf8'); } return r;
}
const raw = () => { const v = JSON.parse(fs.readFileSync(R + 'maps/venue.json')); if (process.env.ROUNDS) v.rounds = JSON.parse(process.env.ROUNDS); return v; }, hash = s => createHash('sha256').update(s).digest('hex').slice(0, 16);
// 심판. 시뮬레이터, 점수, 시간 재기는 여기서 하고, 팀 코드는 따로 띄운 player.mjs 에서 돈다. 둘은 센서와 명령만 주고받는다.
// PLAYER: docker 면 인터넷과 파일이 없는 상자 안에서 띄운다(GitHub 채점). 없으면 그냥 다른 프로그램으로 띄운다(내 컴퓨터에서 시험할 때).
const SLACK = .003;      // 메시지를 만들고 주고받는 데 드는 시간(초). 코드가 적어 낸 계산 시간이 심판이 잰 시간보다 이만큼 넘게 짧으면 심판이 잰 것을 쓴다
function player() {
  const T = path.dirname(me), name = 'race-' + process.pid, lib = path.dirname(process.env.PYODIDE ? fileURLToPath(process.env.PYODIDE) : path.join(T, 'node_modules/pyodide/pyodide.mjs')), use = [path.join(T, 'player.mjs'), ...['engine.js', 'sim.js', 'ros.py'].map(f => path.resolve(R, f))], box = process.env.PLAYER === 'docker';
  const p = box ? spawn('docker', ['run', '-i', '--rm', '--name', name, '--network', 'none', '--read-only', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges', '--user', '65534', '--pids-limit', '128', '--memory', '3g', '--cpus', '1', ...[...use, lib].flatMap(f => ['-v', `${f}:/race/${f === lib ? 'pyodide' : path.basename(f)}:ro`]), 'node:22-slim', 'node', '/race/player.mjs', '/race', '/race/pyodide/pyodide.mjs'], { stdio: ['pipe', 'pipe', 'inherit'] })
    : spawn(process.execPath, [use[0], path.resolve(R), path.join(lib, 'pyodide.mjs')], { stdio: ['pipe', 'pipe', 'inherit'], env: {} });
  let buf = '', wait, timer; const stop = why => { clearTimeout(timer); box ? spawn('docker', ['rm', '-f', name], { stdio: 'ignore' }) : p.kill('SIGKILL'); wait?.reject(Error(why)); wait = null; };
  p.stdin.on('error', () => { }); p.on('close', () => stop('코드가 프로그램을 꺼 버렸다'));
  p.stdout.on('data', d => { buf += d; if (buf.length > 5e6) return stop('출력이 너무 많다'); for (let i; (i = buf.indexOf('\n')) >= 0;) { const s = buf.slice(0, i); buf = buf.slice(i + 1); if (wait) { const w = wait; wait = null; clearTimeout(timer); w.resolve([s, performance.now()]); } } });
  const ask = (q, s = 30) => new Promise((resolve, reject) => { wait = { resolve, reject }; timer = setTimeout(() => stop(`코드가 ${s}초 동안 답하지 않아 멈췄다`), s * 1000); p.stdin.write(JSON.stringify(q) + '\n'); }).then(([s, at]) => [JSON.parse(s), at]);
  return { ask, stop };
}
if (process.argv[2] === '--one') {
  const { loadPyodide } = await import(process.env.PYODIDE || 'pyodide'), { load, grid, pace } = await import('../static/race/sim.js'), { teams: [team], cond, log } = JSON.parse(fs.readFileSync(0, 'utf8')), P = player(), m = makeMap(raw()), last = [], say = (s, kind) => { if (log) console.error(s); if (kind === 'bad') last.push(s); }, hear = L => { if (Array.isArray(L)) for (const [s, kind] of L) say(String(s).slice(0, 500), kind); };
  const t0 = performance.now(); let r, env, over = [];
  try {
    const [hi] = await P.ask({ files: team.files, cmd: team.cmd, grid: grid(m) }, 80); hear(hi.log); if (hi.bad) throw Error(String(hi.bad)); env = await load(loadPyodide, fs.readFileSync(R + 'ros.py', 'utf8'));      // 여기의 ros.py 는 컴퓨터 빠르기만 잰다
    const g = race(m, [{ team: team.team, drive: pace(function* (q) { return yield { ask: q }; }, env.ros, s => say(s)) }], { cond }); let q = g.next();
    while (!q.done) {
      if (performance.now() - t0 > 9e5) throw Error('한 맵에 15분이 넘게 걸려 멈췄다');
      if (!q.value.ask) { if (Math.round(q.value.t * 40) % 40 === 0) console.log('.'); q = g.next(); continue; }
      const { scan, ...rest } = q.value.ask, at = performance.now(), [a, end] = await P.ask({ ...rest, scan: Buffer.from(scan.buffer).toString('base64') }); hear(a.log); const wall = (end - at) / 1000, o = Array.isArray(a.out) ? a.out : null, n = x => typeof x === 'number' ? x : NaN, spent = o ? Math.max(0, n(o[3]) || 0) : 0; over.push(wall - spent); console.log('.');
      q = g.next(o && [n(o[0]), n(o[1]), !!o[2], Math.max(spent, wall - SLACK / env.ros.scale())]);
    }
    r = q.value;
  } catch (e) { r = { cond, error: String(e.message || e).split('\n').slice(-3).join(' ').slice(0, 300), cars: [] }; }
  if (last.length && r.cars.some(c => c.state === '코드 오류')) r.error = last.filter(s => !/^\[ERROR\]|^\s|Traceback/.test(s)).at(-1); P.stop(''); r.ms = Math.round(performance.now() - t0); r.speed = env?.ros.scale(); over.sort((a, b) => a - b); r.over = [.5, .95].map(q => +(over[Math.floor(over.length * q)] * 1000).toFixed(1));
  console.log('\nRESULT ' + JSON.stringify(r)); await new Promise(r => setTimeout(r, 300)); process.exit(0);
}
const one = job => new Promise(done => {
  const p = spawn(process.execPath, [me, '--one'], { stdio: ['pipe', 'pipe', 'inherit'] }); let out = '', timer; const alive = s => { clearTimeout(timer); timer = setTimeout(() => p.kill('SIGKILL'), s * 1000); };
  alive(150); p.stdout.on('data', d => { out += d; alive(60); }); p.on('close', () => { clearTimeout(timer); const m = out.match(/RESULT (.*)/); done(m ? JSON.parse(m[1]) : { cond: job.cond, error: '코드가 30초 동안 답하지 않아 멈췄다', cars: [] }); }); p.stdin.end(JSON.stringify(job));
});
const [, , dir, boardFile, oldFile = boardFile] = process.argv, NEW = { team1: 'T1', team2: '고능한공학', team3: 'lee3s', ta: 'GANGHEE' },      // 이름을 바꾸기 전의 기록을 새 이름으로 읽는다
  old = fs.existsSync(oldFile) ? JSON.parse(fs.readFileSync(oldFile, 'utf8').replace(/"(team[123]|ta)"/g, (_, t) => `"${NEW[t]}"`)) : { cache: {}, teams: [] }, sim = hash(['engine.js', 'ros.py', 'sim.js', 'maps/venue.json', '../../tools/player.mjs'].map(f => fs.readFileSync(R + f, 'utf8')).join('') + (process.env.ROUNDS || '')), conds = raw().rounds.map((_, i) => i), cache = {};
const teams = fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory() && /^[\p{L}\p{N}_.-]{1,30}$/u.test(e.name)).map(e => ({ team: e.name, files: read(path.join(dir, e.name)) })).filter(t => Object.keys(t.files).length); for (const t of teams) { t.code = hash(JSON.stringify(Object.entries(t.files).sort(([a], [b]) => a < b ? -1 : 1))); t.key = hash(sim + t.code); }
const jobs = []; for (const t of teams) for (const cond of conds) jobs.push({ id: `${t.key} ${cond}`, teams: [t], cond });
const todo = jobs.filter(j => !(cache[j.id] = old.cache?.[j.id])); console.log(`경기 ${jobs.length}개 중 새로 ${todo.length}개`);
await Promise.all(Array.from({ length: Math.min(2, os.availableParallelism()) }, async () => { for (let j; j = todo.shift();) { const r = await one({ teams: j.teams.map(({ team, files }) => ({ team, files })), cond: j.cond }); cache[j.id] = { error: r.error, cars: r.cars.map(c => ({ state: c.state, laps: c.laps, time: c.time, split: c.split, gap: c.gap, top: c.top, wp: c.wp, at: c.at, ms: c.ms, lag: c.lag })) }; console.log(j.teams.map(t => t.team).join(' 대 '), j.cond, r.cars.map(c => `${c.state} ${c.time?.toFixed(2) || ''}`).join(' / '), r.error || '', r.ms + ' ms', '빠르기 ' + r.speed?.toFixed(2), '주고받기 ' + r.over + ' ms'); } }));
const now = new Date().toISOString(), of = raw().line.length * RULE.laps, rows = rank(teams.map(t => {
  const solo = conds.map(c => cache[`${t.key} ${c}`]), runs = solo.map(r => ({ state: r.error || r.cars[0]?.state || '실행 실패', laps: r.cars[0]?.laps || 0, time: r.cars[0]?.time || null, split: r.cars[0]?.split, gap: r.cars[0]?.gap, top: r.cars[0]?.top, ms: r.cars[0]?.ms, lag: r.cars[0]?.lag, wp: r.cars[0]?.wp || 0, of, at: r.cars[0]?.at || 0 })), prev = old.teams.find(q => q.team === t.team), same = prev?.code === t.code;      // 시뮬레이터만 바뀌어 다시 채점한 것은 새로 올린 것으로 치지 않는다
  return { team: t.team, ...score(runs), runs, at: same ? prev.at : now, fresh: !same, key: t.key, code: t.code, files: Object.keys(t.files) };
}));
// 순위 그래프와 Garage 가 읽는 기록. 코드가 바뀐 팀이 있거나 순위가 달라졌을 때만 한 줄 늘어난다.
const history = old.history || [], fresh = rows.filter(r => r.fresh), ranks = Object.fromEntries(rows.filter(r => r.rank).map(r => [r.team, r.rank])), before = history.at(-1)?.rank || {}; if (fresh.length || Object.keys(ranks).some(k => ranks[k] !== before[k])) history.push({ at: now, rank: ranks, new: fresh.map(({ team, wp, of, time, runs }) => ({ team, wp, of, time, runs })) }); for (const r of rows) delete r.fresh;
fs.writeFileSync(boardFile, JSON.stringify({ commit: process.env.GITHUB_SHA || '', updated: now, teams: rows, history, cache }, null, 1)); console.table(rows.map(({ team, rank, wp, of, time, best }) => ({ team, rank, wp, of, time, best })));
