// 대회 페이지: 우분투 터미널, 실시간 지도, 순위표. 물리는 engine.js, ROS 는 ros.py 에 있다.
const HERE = new URL('.', import.meta.url).href, $ = i => document.getElementById(i), LOCAL = location.hostname === 'localhost';
const RAW = LOCAL ? 'http://localhost:1517/' : 'https://raw.githubusercontent.com/ZERO-SNU/zero-snu.github.io/', KEY = 'zero-race-src', COL = ['#3584e4', '#e66100'];
const el = (t, x = '', c = '') => { const e = document.createElement(t); e.textContent = x; if (c) e.className = c; return e; };
const get = async (u, k = 'json') => { const r = await fetch(u); if (!r.ok) throw Error(`${r.status} ${u}`); return r[k](); };
const SKELETON = ['package.xml', 'setup.py', 'setup.cfg', 'resource/my_drive', 'launch/race.launch.py', 'config/race.yaml', 'my_drive/__init__.py', 'my_drive/drive_node.py'];
let src = {}, board = { teams: [] }, raw, worker, busy = null, wait = {}, asked = 0, guard;

// ---- 파일 ----
const save = () => { try { localStorage[KEY] = JSON.stringify(src); } catch { } };
const base = p => p.split('/').pop(), dir = p => p.split('/').slice(0, -1).join('/');
const pkgs = () => Object.keys(src).filter(p => base(p) === 'package.xml').map(p => ({ name: src[p].match(/<name>\s*([\w-]+)/)?.[1] || dir(p), dir: dir(p) }));
const start = () => { const f = Object.keys(src).find(p => p.endsWith('race.launch.py')), p = f && pkgs().find(q => f.startsWith(q.dir ? q.dir + '/' : '')); if (p) return `ros2 launch ${p.name} race.launch.py`; const n = Object.keys(src).find(p => p.endsWith('.py') && src[p].includes('def main(')); return n ? 'python3 ' + n : ''; };
async function team(name) {
  const t = board.teams.find(q => q.team === name); if (!t) throw Error(`'${name}' 팀이 없다. 있는 팀: ${board.teams.map(q => q.team).join(', ')}`);
  return Object.fromEntries(await Promise.all(t.files.map(async f => [f, await get(`${RAW}${LOCAL ? '' : board.commit + '/'}teams/${name}/${f.split('/').map(encodeURIComponent).join('/')}`, 'text')])));
}
async function drop(list) {
  const got = {}, OK = /\.(py|yaml|yml|xml|csv|json|cfg|txt)$/, tab = tabs.find(t => !t.run) || add(); let size = 0;
  for (const [p, f] of list) if (OK.test(p) && !/(^|\/)(\.|__pycache__|build\/|install\/|log\/)/.test(p)) { if ((size += f.size) > 4e6) return tab.put('파일이 모두 합쳐 4 MB를 넘는다.', 'bad'); got[p] = (await f.text()).replace(/\r\n/g, '\n'); }
  pick(tab); if (!Object.keys(got).length) return tab.put('.py, .yaml, .xml, .csv 파일이 없다.', 'bad');
  src = got; save(); tab.cwd = ''; tab.put(`파일 ${Object.keys(got).length}개를 ~/race_ws/src 에 넣었다.` + (pkgs().length ? ` 패키지: ${pkgs().map(p => p.name).join(', ')}` : '')); const s = start(); s ? tab.put(['실행: ', s]) : tab.put('race.launch.py 나 main() 이 있는 .py 파일이 필요하다.', 'warn');
}
const walk = async (e, at = '') => e.isFile ? [[at + e.name, await new Promise((r, j) => e.file(r, j))]] : (await (async () => { const rd = e.createReader(), all = []; for (; ;) { const b = await new Promise((r, j) => rd.readEntries(r, j)); if (!b.length) return all; all.push(...b); } })()).reduce(async (a, c) => [...await a, ...await walk(c, at + e.name + '/')], []);
addEventListener('dragover', e => { e.preventDefault(); $('term').classList.add('over'); }); addEventListener('dragleave', e => { if (!e.relatedTarget) $('term').classList.remove('over'); });
addEventListener('drop', async e => { e.preventDefault(); $('term').classList.remove('over'); const es = [...e.dataTransfer.items].map(i => i.webkitGetAsEntry?.() || null), fs = [...e.dataTransfer.files]; drop(es.some(Boolean) ? (await Promise.all(es.filter(Boolean).map(q => walk(q)))).flat() : fs.map(f => [f.name, f])); });
$('pick').onchange = e => { drop([...e.target.files].map(f => [f.webkitRelativePath || f.name, f])); e.target.value = ''; };
function zip(files) {       // 압축 없는 zip
  const T = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; }), parts = [], heads = []; let at = 0;
  const num = (...v) => { const b = new DataView(new ArrayBuffer(v.reduce((a, q) => a + q[1], 0))); let i = 0; for (const [n, s] of v) { s === 2 ? b.setUint16(i, n, true) : b.setUint32(i, n, true); i += s; } return new Uint8Array(b.buffer); };
  for (const [p, s] of Object.entries(files)) { const name = new TextEncoder().encode(p), d = new TextEncoder().encode(s); let c = ~0; for (const b of d) c = T[(c ^ b) & 255] ^ c >>> 8; const info = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x21, 2], [~c >>> 0, 4], [d.length, 4], [d.length, 4], [name.length, 2], [0, 2]]; parts.push(num([0x04034b50, 4], ...info), name, d); heads.push(num([0x02014b50, 4], [20, 2], ...info, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]), name); at += 30 + name.length + d.length; }
  const n = Object.keys(files).length, size = heads.reduce((a, h) => a + h.length, 0); return new Blob([...parts, ...heads, num([0x06054b50, 4], [0, 2], [0, 2], [n, 2], [n, 2], [size, 4], [at, 4], [0, 2])]);
}

// ---- 터미널 ----
const tabs = []; let cur, seen = '';
function add() {
  const t = { out: el('div', '', 'out'), cwd: '', hist: [], at: 0, run: null, last: 0, tab: el('button', '', 'tab') }; t.tab.onclick = () => pick(t); t.tab.setAttribute('role', 'tab');
  t.put = (x, c = '') => {        // 배열의 둘째 칸은 눌러서 실행하는 명령
    const r = el('div', Array.isArray(x) ? x[0] : x, c); if (x[1] && Array.isArray(x)) { const b = el('button', x[1], 'cmd'); b.onclick = () => type(x[1], t); r.append(b, x[2] || ''); }
    t.out.append(r); while (t.out.childNodes.length > 800) t.out.firstChild.remove(); if (t === cur) down();
  };
  tabs.push(t); $('tabs').insertBefore(t.tab, $('plus')); names(); return t;
}
const names = () => tabs.forEach((t, i) => { t.tab.textContent = `zero@race: ${t.run || '~/race_ws/src' + (t.cwd && '/' + t.cwd)}`; t.tab.title = t.tab.textContent; });
const down = () => { const s = $('scroll'); if (!s.dataset.up) s.scrollTop = 1e9; };
function pick(t) { cur = t; for (const q of tabs) { q.tab.setAttribute('aria-selected', q === t); q.out.remove(); } $('scroll').prepend(t.out); $('scroll').dataset.up = ''; prompt(); down(); }
const PS = t => { const s = el('span', '', 'ps'); s.append(el('b', 'zero@race'), ':', el('i', '~/race_ws/src' + (t.cwd && '/' + t.cwd)), '$ '); return s; };
const prompt = () => { $('ps').replaceChildren(...(cur.run ? [] : [PS(cur)])); $('stop').hidden = !cur.run; names(); };
const finish = t => { t.run = null; if (t === cur) prompt(); down(); };
$('plus').onclick = () => { pick(add()); $('in').focus(); };
$('scroll').onscroll = () => { const s = $('scroll'); s.dataset.up = s.scrollHeight - s.scrollTop - s.clientHeight > 60 ? '1' : ''; };
$('scroll').onclick = e => { if (!getSelection().toString() && !e.target.closest('button')) $('in').focus({ preventScroll: true }); };
$('stop').onclick = () => intr(cur);
$('line').onsubmit = e => { e.preventDefault(); const s = $('in').value; $('in').value = ''; enter(cur, s); };
const type = (s, t = cur) => { if (t.run) t = tabs.find(q => !q.run) || add(); if (/^(query|ros2 (launch|run)|python3)/.test(s) && busy) intr(busy); pick(t); enter(t, s); };
function enter(t, s) {
  $('scroll').dataset.up = ''; if (t.run) return t.put(s); const r = el('div'); r.append(PS(t), s); t.out.append(r); s = s.trim(); if (s) { t.hist.push(s); t.at = t.hist.length; }
  Promise.resolve().then(() => command(t, s)).catch(e => { t.put(String(e.message || e), 'bad'); finish(t); }).finally(() => { if (t === cur) prompt(); down(); });
}
function intr(t) {
  if (!t.run) { t.put('^C'); return down(); } t.put('^C'); if (t.stop) t.stop(); finish(t);
}
$('in').onkeydown = e => {
  const t = cur, i = $('in'); $('scroll').dataset.up = '';
  if (e.ctrlKey && e.key === 'c' && !getSelection().toString() && i.selectionStart === i.selectionEnd) { e.preventDefault(); i.value = ''; intr(t); }
  else if (e.ctrlKey && e.key === 'l') { e.preventDefault(); t.out.replaceChildren(); }
  else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); t.at = Math.max(0, Math.min(t.hist.length, t.at + (e.key === 'ArrowUp' ? -1 : 1))); i.value = t.hist[t.at] || ''; }
  else if (e.key === 'Tab' && !e.shiftKey && i.value) { e.preventDefault(); complete(t, i); }
};
function complete(t, i) {
  const w = i.value.split(' '), last = w.at(-1), P = pkgs().map(p => p.name), pre = w.slice(0, -1).join(' ');
  const pool = w.length === 1 ? Object.keys(CMD) : pre === 'ros2' ? ['launch', 'run', 'topic', 'node', 'param'] : /^ros2 (launch|run)$/.test(pre) ? P : /^ros2 launch \S+$/.test(pre) ? Object.keys(src).filter(p => p.endsWith('.launch.py')).map(base) : pre === 'ros2 topic' ? ['list', 'echo', 'hz'] : /^ros2 topic/.test(pre) ? ['/scan', '/car_state/odom', '/odom', '/map', '/drive', '/pf/pose', '/planner/waypoints'] : /^query/.test(pre) ? board.teams.map(q => q.team)
    : [...new Set(Object.keys(src).map(p => t.cwd ? p.startsWith(t.cwd + '/') && p.slice(t.cwd.length + 1) : p).filter(Boolean).map(p => { const j = p.indexOf('/', last.length); return j < 0 ? p : p.slice(0, j + 1); }))];
  const hit = pool.filter(p => p.startsWith(last)); if (!hit.length) return; let c = hit[0]; for (const h of hit) while (!h.startsWith(c)) c = c.slice(0, -1);
  if (hit.length > 1 && c === last) { const r = el('div'); r.append(PS(t), i.value); t.out.append(r); t.put(hit.join('  ')); } w[w.length - 1] = c; i.value = w.join(' ') + (hit.length === 1 && !c.endsWith('/') ? ' ' : '');
}
const full = (t, p = '') => { const o = []; for (const q of ((p.startsWith('~/race_ws/src') ? p.slice(13) : (t.cwd ? t.cwd + '/' : '') + p)).split('/')) if (q === '..') o.pop(); else if (q && q !== '.') o.push(q); return o.join('/'); };
const isDir = p => !p || Object.keys(src).some(f => f.startsWith(p + '/'));
const file = (t, p) => { const f = full(t, p); if (!(f in src)) throw Error(`${p}: ${isDir(f) ? 'Is a directory' : 'No such file or directory'}`); return f; };
const opts = a => Object.fromEntries(a.filter(q => q.includes(':=')).map(q => q.split(/:=(.*)/s)));
const need = () => { if (!busy) throw Error('지금 돌고 있는 노드가 없다. 다른 탭에서 먼저 실행한다.'); };
const ask = () => new Promise(r => { wait[++asked] = r; worker.postMessage({ type: 'info', id: asked }); });
const CMD = {
  help(t) {
    t.put(['', start() || 'help', '   내 코드로 달린다']); t.put(['', 'query fast', '   올라온 팀의 코드로 달린다']); t.put(['', 'query fast map', '   두 팀이 겨룬다']); t.put(['', 'skeleton', '   빈칸을 채우며 시작하는 코드를 넣는다']);
    for (const s of ['뒤에 붙이는 것: opponent:=fast(상대 팀)  log_level:=debug(모든 로그)  rate:=5(5배 빠르게)  cond:=1(다른 바닥, 0~2)', 'ros2 topic list | echo | hz, ros2 node list, ros2 param list   (+ 를 눌러 새 탭에서)', 'ls, cd, cat, nano(고치기), cp, mv, rm, clear, history', 'upload(폴더 넣기), download(내 코드 받기), reset(기본 코드로)', 'Ctrl+C 멈추기, Tab 자동 완성, ↑ 지난 명령']) t.put(s);
  },
  ls(t, a) { const long = a.some(q => q.startsWith('-')), p = full(t, a.find(q => !q.startsWith('-'))); if (p in src) return t.put(p); if (!isDir(p)) throw Error(`ls: cannot access '${p}': No such file or directory`); const n = p ? p.length + 1 : 0, m = new Map(); for (const f of Object.keys(src)) if (!p || f.startsWith(p + '/')) { const r = f.slice(n), i = r.indexOf('/'); m.set(i < 0 ? r : r.slice(0, i), i >= 0); } const r = el('div'); for (const [k, d] of [...m].sort()) r.append(el('span', k, d ? 'dir' : ''), long ? '\n' : '  '); t.out.append(r); },
  cd(t, [p]) { const f = !p || p === '~' ? '' : full(t, p); if (!isDir(f)) throw Error(`bash: cd: ${p}: No such file or directory`); t.cwd = f; },
  pwd(t) { t.put('/home/zero/race_ws/src' + (t.cwd && '/' + t.cwd)); },
  cat(t, a) { for (const p of a) t.put(src[file(t, p)].replace(/\n$/, '')); },
  rm(t, a) { for (const p of a.filter(q => !q.startsWith('-'))) { const f = full(t, p), all = Object.keys(src).filter(q => q === f || f && q.startsWith(f + '/')); if (!all.length) throw Error(`rm: cannot remove '${p}': No such file or directory`); if (!(f in src) && !a.some(q => /^-\w*r/.test(q))) throw Error(`rm: cannot remove '${p}': Is a directory`); all.forEach(q => delete src[q]); } save(); },
  cp(t, a, move) { a = a.filter(q => !q.startsWith('-')); if (a.length < 2) throw Error('cp <원래 파일> <새 파일>'); const f = full(t, a[0]), g = isDir(full(t, a[1])) ? [full(t, a[1]), base(f)].filter(Boolean).join('/') : full(t, a[1]), all = Object.keys(src).filter(q => q === f || q.startsWith(f + '/')); if (!all.length) throw Error(`cannot stat '${a[0]}': No such file or directory`); for (const q of all) { const s = src[q]; if (move) delete src[q]; src[g + q.slice(f.length)] = s; } save(); },
  mv(t, a) { CMD.cp(t, a, true); },
  nano(t, [p]) { if (!p) throw Error('nano <파일>'); const f = full(t, p); if (isDir(f)) throw Error(`nano: ${p}: Is a directory`); $('nano').hidden = false; $('nname').textContent = f; $('text').value = src[f] ?? ''; $('text').focus(); $('text').setSelectionRange(0, 0); $('text').scrollTop = 0; $('nmsg').textContent = ''; },
  clear(t) { t.out.replaceChildren(); }, history(t) { t.hist.forEach((h, i) => t.put(`${String(i + 1).padStart(5)}  ${h}`)); }, echo(t, a) { t.put(a.join(' ')); }, source() { }, export() { },
  upload() { $('pick').click(); },
  download() { const a = el('a'); a.href = URL.createObjectURL(zip(src)); a.download = 'race_ws.zip'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); },
  async reset(t, a, files = () => team('easy'), what = '기본 코드') { if (!confirm(`지금 ~/race_ws/src 의 코드를 지우고 ${what}를 넣을까요?`)) return; src = await files(); t.cwd = ''; save(); t.put([`${what}를 넣었다. 실행: `, start()]); },
  async skeleton(t, a) { await CMD.reset(t, a, async () => Object.fromEntries(await Promise.all(SKELETON.map(async f => ['my_drive/' + f, await get(HERE + 'skeleton/my_drive/' + f, 'text')]))), '스켈레톤 코드'); t.put(['채울 파일: ', 'nano my_drive/my_drive/drive_node.py']); },
  colcon(t) { for (const p of pkgs()) { t.put(`Starting >>> ${p.name}`); t.put(`Finished <<< ${p.name}`, 'info'); } t.put(`Summary: ${pkgs().length} packages finished (Python 패키지라 이 페이지에서는 빌드 없이 바로 실행된다)`); },
  git(t) { t.put('코드 제출은 오른쪽 위의 "코드 올리기" 에서 한다. 순서는 "지시서" 5번에 있다.'); },
  async python3(t, a) { const f = file(t, a[0] || ''); await go(t, { kind: 'python', file: f }, opts(a)); },
  async query(t, a) { const T = a.filter(q => !q.includes(':=')); if (!T.length || T.length > 2) throw Error('query <팀>  또는  query <팀> <팀>\n있는 팀: ' + board.teams.map(q => q.team).join(', ')); await play(t, await Promise.all(T.map(async n => ({ team: n, files: await team(n), cmd: { kind: 'auto', args: opts(a) } }))), opts(a)); },
  async ros2(t, a) {
    const [w, x, y] = a;
    if (w === 'launch') { if (!y) throw Error('ros2 launch <패키지> race.launch.py'); return go(t, { kind: 'launch', pkg: x, file: y, args: opts(a) }, opts(a)); }
    if (w === 'run') { if (!y) throw Error('ros2 run <패키지> <노드>'); const i = a.indexOf('--log-level'), p = {}, m = {}; a.forEach((q, j) => { if (/^(-p|--param)$/.test(q)) Object.assign(p, opts([a[j + 1] || ''])); if (/^(-r|--remap)$/.test(q)) Object.assign(m, opts([a[j + 1] || ''])); }); return go(t, { kind: 'run', pkg: x, exe: y, params: p, remap: m, level: i > 0 ? a[i + 1] : 'info' }, {}); }
    if (w === 'topic' && x === 'list') { need(); return t.put(Object.keys((await ask()).topics).join('\n')); }
    if (w === 'topic' && x === 'info') { need(); const q = await ask(); if (!q.topics[y]) throw Error(`Unknown topic '${y}'`); t.put(`Type: ${q.topics[y][0]}\nPublisher: ${q.pubs[y].join(', ') || '시뮬레이터'}\nSubscription: ${q.subs[y].join(', ') || '-'}`); return; }
    if (w === 'topic' && x === 'echo') { need(); if (!y) throw Error('ros2 topic echo <토픽>'); t.run = 'ros2 topic echo ' + y; t.topic = y; worker.postMessage({ type: 'watch', topic: y, on: true }); t.stop = () => { t.topic = null; worker?.postMessage({ type: 'watch', topic: y, on: false }); }; return; }
    if (w === 'topic' && x === 'hz') { need(); let last = null; t.run = 'ros2 topic hz ' + y; const id = setInterval(async () => { if (!busy) { t.stop(); return finish(t); } const q = await ask(), n = q?.topics[y]?.[1]; if (n === undefined) return t.put(`WARNING: topic [${y}] does not appear to be published yet`, 'warn'); if (last) t.put(`average rate: ${((n - last[0]) / Math.max(.01, clock - last[1])).toFixed(3)}`); last = [n, clock]; }, 1000); t.stop = () => clearInterval(id); return; }
    if (w === 'node' && x === 'list') { need(); return t.put((await ask()).nodes.map(n => '/' + n).join('\n')); }
    if (w === 'param') { need(); for (const [n, p] of Object.entries((await ask()).params)) t.put(`/${n}:\n` + Object.entries(p).map(([k, v]) => `  ${k}: ${v}`).join('\n')); return; }
    throw Error('ros2 launch | run | topic list, echo, hz, info | node list | param list');
  },
};
Object.assign(CMD, { vim: CMD.nano, vi: CMD.nano, gedit: CMD.nano, code: CMD.nano, python: CMD.python3 });
async function command(t, s) { const [c, ...a] = s.split(/\s+/); if (!c) return; if (!Object.hasOwn(CMD, c)) throw Error(`${c}: command not found (help 를 치면 명령이 나온다)`); await CMD[c](t, a); }
const go = async (t, cmd, o) => play(t, [{ team: '내 코드', files: src, cmd }, ...(o.opponent ? [{ team: o.opponent, files: await team(o.opponent), cmd: { kind: 'auto' } }] : [])], o);

// ---- 달리기 ----
let clock = 0;
function quit() { clearTimeout(guard); worker?.terminate(); worker = null; busy = null; for (const id in wait) { wait[id](null); delete wait[id]; } for (const t of tabs) if (t.topic) { t.topic = null; finish(t); } }
// Ctrl+C: 노드만 끈다. 1초 안에 답이 없으면 통째로 끈다.
function soft() { if (!view) return quit(); const w = worker; clearTimeout(guard); w.postMessage({ type: 'stop' }); w.onmessage = ({ data: d }) => { if (d.type === 'stopped') { clearTimeout(guard); busy = null; } }; guard = setTimeout(quit, 1000); for (const q of tabs) if (q.topic) { q.topic = null; finish(q); } }
const boot = () => worker ??= new Worker(HERE + 'worker.js', { type: 'module' });
const watchdog = (t, s) => { clearTimeout(guard); guard = setTimeout(() => { quit(); t.put(s > 30 ? 'Python 을 불러오지 못했다. 인터넷 연결을 확인한다.' : '코드가 10초 넘게 답하지 않아 멈췄다. 끝나지 않는 반복문이 있는지 확인한다.', 'bad'); finish(t); }, s * 1000); };
async function play(t, teams, o) {
  for (let i = 0; busy && !busy.run && i < 15; i++) await new Promise(r => setTimeout(r, 100));
  if (busy) throw Error('이미 달리고 있다. 그 탭에서 Ctrl+C 로 먼저 멈춘다.');
  const rate = Math.min(20, Math.max(.1, +o.rate || 1)), cond = Math.min(2, Math.max(0, o.cond | 0)); t.run = teams.map(q => q.team).join(' 대 '); busy = t; t.stop = soft; if (t === cur) prompt(); view = null; trail = [[], []]; hud('노드를 준비하는 중');
  if (!worker || !play.told) t.put('Python 을 준비한다. 처음 한 번은 몇 초 걸린다.', 'dim'); play.told = 1; boot();
  watchdog(t, 90); const two = teams.length > 1, w = worker; w.onerror = e => { quit(); t.put('실행하지 못했다. ' + (e.message || '인터넷 연결을 확인한다.'), 'bad'); finish(t); };
  w.onmessage = ({ data: d }) => {
    if (d.type === 'info') { wait[d.id]?.(d.info); delete wait[d.id]; return; }
    if (d.type === 'log') for (const [k, s, kind] of d.lines) { if (kind.startsWith('echo ')) { if (!k) for (const q of tabs) if (q.topic === kind.slice(5)) q.put(s); } else t.put((two ? `${teams[k].team} | ` : '') + s, kind); }
    if (d.type === 'start' || d.type === 'state') watchdog(t, 10);
    if (d.type === 'state') { clock = d.t; view = d; d.cars.forEach((c, k) => { trail[k].push(c.pose); if (trail[k].length > 70) trail[k].shift(); }); draw(); hud(); }
    if (d.type === 'fail') { stop(); t.put(d.text, 'bad'); hud('시작하지 못했다'); finish(t); }
    if (d.type === 'end') { stop(); const r = d.result; for (const c of r.cars) t.put(`[race] ${c.team}: ${c.state === '달리는 중' ? '경기 끝' : c.state}, ${c.laps}바퀴` + (c.time ? `, ${c.time.toFixed(2)}초` : '') + (c.best ? `, 가장 빠른 바퀴 ${c.best.toFixed(2)}초` : ''), c.time ? 'info' : 'warn'); if (r.winner >= 0) t.put(`[race] ${r.cars[r.winner].team} 승리`, 'info'); hud(r.winner >= 0 ? r.cars[r.winner].team + ' 승리' : r.cars[0].state + (r.cars[0].time ? ` ${r.cars[0].time.toFixed(2)}초` : '')); finish(t); }
  };
  const stop = () => { clearTimeout(guard); busy = null; for (const q of tabs) if (q.topic) { q.topic = null; finish(q); } };
  w.postMessage({ type: 'run', raw, teams, rate, cond });
}

// ---- 지도 ----
const g = $('map').getContext('2d'); let view = null, trail = [[], []], zoom, W = 0;
function size() {
  const p = raw.walls.flat(), x = p.map(a => a[0]), y = p.map(a => a[1]), a = Math.min(...x) - .5, t = Math.max(...y) + .5, w = Math.max(...x) + .5 - a, h = t - Math.min(...y) + .5, k = devicePixelRatio || 1, c = $('map'); W = c.clientWidth; const H = c.clientHeight, z = Math.min(W / w, H / h);
  c.width = W * k; c.height = H * k; zoom = [z * k, 0, 0, -z * k, ((W - w * z) / 2 - a * z) * k, ((H - h * z) / 2 + t * z) * k]; draw();
}
const rect = (x, y, a, l, w, c) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.fillRect(-l, -w, 2 * l, 2 * w); g.restore(); };
function draw() {
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, $('map').width, $('map').height); g.setTransform(...zoom); g.fillStyle = '#d5d5d5'; g.strokeStyle = '#000'; g.lineWidth = .08; g.beginPath(); for (const w of raw.walls) { w.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); } g.fill('evenodd'); g.stroke();
  const [a, , , b] = raw.line; rect(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]), .04, .5, '#fff'); if (!view) return;
  const s = view.cars[0], n = s.scan.length, [x, y, h] = s.pose; g.fillStyle = '#e01b24'; s.scan.forEach((d, i) => { if (d >= 10) return; const q = h + (2 * i / (n - 1) - 1) * .75 * Math.PI, X = x + .106 * Math.cos(h) + d * Math.cos(q), Y = y + .106 * Math.sin(h) + d * Math.sin(q); g.fillRect(X - .04, Y - .04, .08, .08); });
  view.cars.forEach((c, k) => { g.strokeStyle = COL[k]; g.lineWidth = .05; g.beginPath(); trail[k].forEach(p => g.lineTo(p[0], p[1])); g.stroke(); rect(...c.pose, .25, .155, COL[k]); rect(c.pose[0] + .15 * Math.cos(c.pose[2]), c.pose[1] + .15 * Math.sin(c.pose[2]), c.pose[2], .04, .13, '#fff'); });
}
function hud(s) { if (!view) return $('hud').replaceChildren(s || ''); $('hud').replaceChildren(...view.cars.map((c, k) => { const e = el('span', `${c.team}  ${Math.min(3, c.laps.length + 1)}/3바퀴  ${c.v.toFixed(1)} m/s`); e.style.setProperty('--c', COL[k]); return e; }), el('b', s || clock.toFixed(1) + '초')); }

// ---- 순위표 ----
function table() {
  $('rows').replaceChildren(...board.teams.map((r, i) => {
    const tr = el('tr'), n = el('td'), b = el('button', r.team); b.title = `query ${r.team}`; b.onclick = () => type(`query ${r.team}`); n.append(b); if (r.note) n.append(el('small', r.note));
    tr.append(el('td', r.done ? i + 1 : '-'), n, el('td', `${r.done}/3`), el('td', r.time ? r.time.toFixed(2) + '초' : '-'), el('td', r.best ? r.best.toFixed(2) + '초' : '-'), el('td', `${r.win}승 ${r.lose}패`), el('td', new Date(r.at).toLocaleDateString('ko', { month: 'numeric', day: 'numeric' }))); return tr;
  }));
}

// ---- 편집기 ----
const keep = () => { src[$('nname').textContent] = $('text').value; save(); $('nmsg').textContent = '저장했다'; };
const leave = () => { if ($('text').value !== (src[$('nname').textContent] ?? '') && confirm('바꾼 내용을 저장할까요?')) keep(); $('nano').hidden = true; $('in').focus(); };
$('nsave').onclick = keep; $('nexit').onclick = leave; $('text').oninput = () => $('nmsg').textContent = '';
$('text').onkeydown = e => { if (e.ctrlKey && /^[so]$/.test(e.key)) { e.preventDefault(); keep(); } else if (e.ctrlKey && e.key === 'x' && e.target.selectionStart === e.target.selectionEnd || e.key === 'Escape') { e.preventDefault(); leave(); } else if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); document.execCommand('insertText', false, '    '); } };

const tickClock = () => $('clock').textContent = new Date().toLocaleString('ko', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }); tickClock(); setInterval(tickClock, 10000);
pick(add()); raw = await get(HERE + 'maps/venue.json'); size(); new ResizeObserver(() => $('map').clientWidth && size()).observe($('map'));
try { board = await get(RAW + (LOCAL ? '' : 'main/') + 'teams/board.json'); table(); } catch { $('rows').append(el('tr', '순위를 불러오지 못했다. 잠시 뒤 새로고침한다.')); }
try { src = JSON.parse(localStorage[KEY]); } catch { try { src = await team('easy'); } catch { } }
cur.put('ROS 2 노드 폴더를 이 창에 끌어다 놓으면 그대로 달린다. 아래 명령을 눌러도 실행된다. 처음이면 오른쪽 위의 지시서를 본다.'); CMD.help(cur); down(); hud('기다리는 중'); boot().postMessage({ type: 'warm' }); if (innerWidth > 900) $('in').focus({ preventScroll: true });
