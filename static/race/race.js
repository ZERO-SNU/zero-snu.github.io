// 대회 페이지. 물리와 규칙은 engine.js, Python 실행은 worker.js 에 있다.
const HERE = new URL('.', import.meta.url).href;
const $ = i => document.getElementById(i), el = (t, x = '') => { const e = document.createElement(t); e.textContent = x; return e; };
const MAPS = { venue: '대회장', wide: '넓은 길', narrow: '좁은 길', boxes: '장애물' }, COL = ['#255690', '#d9520a'], NAME = { easy: '쉬운 코드', fast: '빠른 코드', map: '지도 코드' }, KEY = 'zero-race';
const get = async (p, k) => { const r = await fetch(p); if (!r.ok) throw Error(p); return r[k](); };
const raws = {}, base = {}; try { await Promise.all([...Object.keys(MAPS).map(async k => raws[k] = await get(`${HERE}maps/${k}.json`, 'json')), ...Object.keys(NAME).map(async k => base[k] = await get(`${HERE}code/${k}.py`, 'text'))]); } catch (e) { $('msg').textContent = '맵과 기본 코드를 받지 못했다. 새로고침한다.'; $('msg').className = 'bad'; throw e; }
for (const k in MAPS) { const o = el('option', MAPS[k]); o.value = k; $('map').append(o); }
let files = {}, label = '', runs = [], cur = null, M = raws.venue, T = 0, on = false, last = 0, W = 0, zoom, worker, timer, busy = false;

// 코드
const LINE = /^([A-Z][A-Z0-9_]*)(\s*=\s*)(-?\d*\.?\d+)([ \t]*)(?:#[ \t]*(.*))?$/gm;
const keep = () => { files['drive.py'] = $('code').value; const more = Object.keys(files).length - 1; $('file').textContent = `지금 코드: ${label}` + (more ? ` 외 ${more}개` : ''); try { localStorage[KEY] = JSON.stringify([files, label]); } catch {} };
function setCode(f, name) { files = f; label = name; $('code').value = f['drive.py']; keep(); numbers(); }
function numbers() {
  $('nums').replaceChildren(...[...$('code').value.matchAll(LINE)].map(m => {
    const l = el('label'), t = el('div'), i = el('input'); l.className = 'num'; t.append(el('b', m[1]), el('span', m[5] || '')); i.type = 'number'; i.step = 'any'; i.value = m[3];
    i.oninput = () => { if (i.value === '' || !isFinite(i.value)) return; $('code').value = $('code').value.replace(LINE, (all, n, eq, v, sp, c) => n === m[1] ? n + eq + i.value + sp + (c === undefined ? '' : '# ' + c) : all); keep(); }; l.append(t, i); return l; }));
  if (!$('nums').children.length) $('nums').append(el('p', '코드 위쪽에 이름을 대문자로 쓴 숫자(예: MAX_SPEED = 2.5)가 있으면 여기에 나온다.'));
}
$('code').oninput = () => { keep(); numbers(); };
// 파일 여러 개를 받는다. drive.py 가 시작점이고, 하나뿐인 .py 는 이름이 달라도 drive.py 로 본다. drive.py 없이 넣으면 지금 코드에 더한다.
async function take(list) {
  const all = [...list], py = all.filter(f => /\.py$/i.test(f.name)); if (!all.length) return;
  if (all.some(f => !/\.(py|csv)$/i.test(f.name))) return tell('.py와 .csv 파일만 넣을 수 있다. 폴더나 zip이면 안의 파일을 골라 넣는다.', true);
  if (all.reduce((a, f) => a + f.size, 0) > 2e6) return tell('파일이 너무 크다. 모두 합쳐 2 MB까지 넣을 수 있다.', true);
  const main = py.find(f => f.name === 'drive.py') || (py.length === 1 && all.length === 1 && py[0]), got = main ? {} : { ...files };
  if (!main && py.length > 1 && !confirm('drive.py가 없다. 지금 drive.py에 이 파일들을 더할까요?')) return;
  for (const f of all) got[f === main ? 'drive.py' : f.name] = (await f.text()).replace(/\r\n/g, '\n');
  setCode(got, main ? main.name : label); tell(`파일 ${all.length}개를 넣었다. 달리기를 누른다.`);
}
$('pick').onchange = async e => { await take(e.target.files); e.target.value = ''; };
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('over'); }); addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('over'); });
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('over'); take(e.dataTransfer.files); });
document.querySelectorAll('[data-base]').forEach(b => b.onclick = () => { if (!Object.values(base).includes($('code').value) && !confirm('지금 코드를 지우고 바꿀까요?')) return; setCode({ 'drive.py': base[b.dataset.base] }, NAME[b.dataset.base]); });
$('save').onclick = () => { const a = el('a'); a.href = URL.createObjectURL(new Blob([$('code').value])); a.download = 'drive.py'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };

// 달리기
const tell = (t, bad) => { $('msg').textContent = t; $('msg').className = bad ? 'bad' : ''; };
function stop() { clearTimeout(timer); busy = false; $('go').textContent = '달리기'; }
function kill(t) { worker?.terminate(); worker = null; stop(); tell(t, true); }
const guard = s => { clearTimeout(timer); timer = setTimeout(() => kill(s > 30 ? 'Python을 불러오지 못했다. 인터넷 연결을 확인한다.' : '코드가 10초 넘게 답하지 않아 멈췄다. 끝나지 않는 반복문이 있는지 확인한다.'), s * 1000); };
$('go').onclick = () => {
  if (busy) return kill('멈췄다.');
  const foe = $('foe').value, codes = [{ team: '내 코드', files: { ...files, 'drive.py': $('code').value } }]; if (foe) codes.push({ team: NAME[foe], files: { 'drive.py': base[foe] } });
  const jobs = $('mode').value === 'all' ? Object.keys(MAPS).flatMap(map => [0, 1, 2].map(cond => ({ map, cond }))) : [{ map: $('map').value, cond: 0 }];
  if (!worker) { worker = new Worker(HERE + 'worker.js', { type: 'module' }); worker.onerror = e => kill('실행하지 못했다. ' + (e.message || '인터넷 연결을 확인한다.')); }
  runs = []; $('t').replaceChildren(); busy = true; $('go').textContent = '멈추기'; tell('Python을 준비하고 있다. 처음 한 번은 몇 초 걸린다.'); guard(90);
  worker.onmessage = ({ data: d }) => {
    if (d.type === 'error') { stop(); return tell(d.text, true); }
    if (d.type === 'done') { stop(); return summary(); }
    guard(10); if (d.type === 'tick') tell(`달리는 중 (${d.i + 1}/${jobs.length}) ${d.t.toFixed(0)}초`);
    if (d.type === 'result') { runs.push(d); rows(d); if (runs.length === 1) show(d); }
  };
  worker.postMessage({ jobs, codes, raws });
};
function summary() {
  const mine = runs.map(d => d.r.cars[0]), err = mine.find(c => c.error); if (err) return tell('내 코드 오류. ' + err.error, true);
  if (runs[0].r.cars.length > 1) { const w = runs.filter(d => d.r.winner === 0).length, l = runs.filter(d => d.r.winner === 1).length; return tell(`${w}승 ${l}패` + (runs.length - w - l ? `, 무효 ${runs.length - w - l}번` : '')); }
  const ok = mine.filter(c => c.time); tell(runs.length === 1 ? (ok.length ? `완주했다. 세 바퀴에 ${ok[0].time.toFixed(2)}초 걸렸다.` : `${mine[0].state}. ${mine[0].laps}바퀴를 돌았다.`) : `${runs.length}번 중 ${ok.length}번 완주했다.` + (ok.length ? ` 완주한 시간의 합은 ${ok.reduce((a, c) => a + c.time, 0).toFixed(2)}초다.` : ''));
}
function rows(d) { d.r.cars.forEach((c, i) => { const r = el('tr'), n = el('td', c.team + (d.r.winner === i ? ' (승리)' : '')), k = el('i'), b = el('td'), a = el('button', '보기'); r.dataset.i = d.i; k.style.background = COL[i]; n.prepend(k); a.onclick = () => show(d); if (!i) b.append(a);
  r.append(el('td', i ? '' : MAPS[d.map]), el('td', i ? '' : ['보통', '다른 바닥 1', '다른 바닥 2'][d.r.cond]), n, el('td', c.state === '달리는 중' ? '경기 끝' : c.state), el('td', c.laps), el('td', c.time ? c.time.toFixed(2) + '초' : '-'), el('td', c.best ? c.best.toFixed(2) + '초' : '-'), b); $('t').append(r); }); }

// 다시 보기
const g = $('c').getContext('2d');
function show(d) { cur = d; M = raws[d.map]; T = 0; on = true; $('play').textContent = '멈추기'; $('at').max = d.r.cars[0].trace.length - 1; for (const r of $('t').rows) r.className = +r.dataset.i === d.i ? 'on' : ''; size(); }
function size() { const p = M.walls.flat(), x = p.map(a => a[0]), y = p.map(a => a[1]), a = Math.min(...x) - .4, t = Math.max(...y) + .4, w = Math.max(...x) + .4 - a, h = t - Math.min(...y) + .4, k = devicePixelRatio || 1; W = $('c').clientWidth; const z = Math.min(W / w, innerHeight * .62 / h), m = (W - w * z) / 2;
  $('c').width = W * k; $('c').height = h * z * k; $('c').style.height = h * z + 'px'; zoom = [z * k, 0, 0, -z * k, (m - a * z) * k, t * z * k]; draw(); }
const box = (x, y, a, l, w, c) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.fillRect(-l, -w, 2 * l, 2 * w); g.restore(); };
function draw() {
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, $('c').width, $('c').height); g.setTransform(...zoom); g.lineWidth = .06; g.strokeStyle = '#8fb4dd'; g.fillStyle = '#fff'; g.beginPath(); for (const w of M.walls) { w.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); } g.fill('evenodd'); g.stroke();
  const [a, , , b] = M.line; box(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]), .04, .5, '#8fb4dd'); for (const q of M.boxes || []) box(q[0], q[1], q[2], .15, .15, '#b98a50');
  if (!cur) return; const n = Math.floor(T), f = T - n;
  cur.r.cars.forEach((c, i) => { const p = c.trace, e = p.length - 1, A = p[Math.min(n, e)], B = p[Math.min(n + 1, e)], d = Math.atan2(Math.sin(B[2] - A[2]), Math.cos(B[2] - A[2])); g.strokeStyle = COL[i]; g.lineWidth = .04; g.beginPath(); for (let j = Math.max(0, n - 60); j <= Math.min(n, e); j++) g.lineTo(p[j][0], p[j][1]); g.stroke(); box(A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + d * f, .25, .155, COL[i]); });
  $('at').value = n; $('clock').textContent = (T * .05).toFixed(1) + '초';
}
$('play').onclick = () => { if (!cur) return; if (!on && T >= +$('at').max) T = 0; on = !on; $('play').textContent = on ? '멈추기' : '재생'; }; $('at').oninput = e => { T = +e.target.value; on = false; $('play').textContent = '재생'; draw(); };
$('map').onchange = () => { cur = null; on = false; T = 0; $('at').max = 0; M = raws[$('map').value]; size(); };
function tick(t) { const d = Math.min(.1, (t - last) / 1000); last = t; if ($('c').clientWidth !== W) size(); if (on) { T = Math.min(+$('at').max, T + d * 20); draw(); if (T >= +$('at').max) { on = false; $('play').textContent = '다시 재생'; } } requestAnimationFrame(tick); }
try { const [f, n] = JSON.parse(localStorage[KEY]); setCode(f, n); } catch { setCode({ 'drive.py': base.easy }, NAME.easy); }
size(); requestAnimationFrame(tick);
