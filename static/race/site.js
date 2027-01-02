// Race 페이지들이 함께 쓰는 것(로그인, 순위 자료, 팀 코드)과 Home, Drive, Garage, Ranking 화면
import { map, edges, beams } from './view.js'; import { rank, score, RULE } from './engine.js';
export const HERE = new URL('.', import.meta.url).href, REPO = 'ZERO-SNU/zero-snu.github.io', LOCAL = location.hostname === 'localhost', RAW = LOCAL ? 'http://localhost:1517/' : `https://raw.githubusercontent.com/${REPO}/`;
export const el = (t, x = '', c = '', ...kids) => { const e = document.createElement(t); e.textContent = x; if (c) e.className = c; e.append(...kids); return e; };
export const get = async (u, k = 'json', o) => { const r = await fetch(u, o); if (!r.ok) throw Error(`${r.status} ${u}`); return r[k](); };
export const COND = ['장애물 없음', '장애물 적음', '장애물 많음'], sec = t => t ? t.toFixed(2) + '초' : '-', num = n => n.toLocaleString('ko'), points = r => r.wp === undefined ? '-' : `${num(r.wp)} / ${num(r.of)}`, ended = s => s === '완주' ? '모두 통과' : s, NAME = { easy: '기본 코드' }, label = t => NAME[t] || t, COLOR = { T1: '#3987e5', 고능한공학: '#d95926', lee3s: '#199e70', easy: '#c98500' };
const when = s => new Date(s).toLocaleString('ko', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
// raw 주소는 5분 동안 옛 파일을 줄 수 있어서 API 로 먼저 묻는다(한 시간에 60번까지).
const official = () => LOCAL ? get(RAW + 'teams/board.json') : get(`https://api.github.com/repos/${REPO}/contents/teams/board.json`, 'json', { headers: { Accept: 'application/vnd.github.raw' }, cache: 'no-cache' }).catch(() => get(`${RAW}main/teams/board.json`));
// 마감 뒤 tools/final.mjs 가 만든 최종 결과. 마감은 final.mjs 의 DEADLINE 과 같다. 아직 없으면 null
const UNTIL = +new Date('2027-01-10T15:00:00Z'), final = async () => LOCAL || Date.now() > UNTIL ? get(LOCAL ? RAW + 'teams/final.json' : `${RAW}main/teams/final.json`).catch(() => null) : null;
// Drive 를 마치면 채점을 기다리지 않고 내 화면의 순위에 먼저 넣는다. 같은 시뮬레이터라 결과가 같다. 채점이 끝나면 그 결과를 쓴다.
const WAIT = 'zero-race-wait', RUNS = 'zero-race-runs-', past = () => { try { return JSON.parse(localStorage[RUNS + me]); } catch { return []; } };
export async function board() {
  const b = await official(); let w; try { w = JSON.parse(localStorage[WAIT]); } catch { return b; }
  const r = b.teams.find(q => q.team === w.team); if (w.team !== me || r && (r.at > w.at || r.runs.every((q, i) => q.state === w.runs[i].state && Math.abs((q.time || 0) - (w.runs[i].time || 0)) < .1))) return b;
  const s = score(w.runs); b.teams = rank([...b.teams.filter(q => q !== r), { ...r, ...s, runs: w.runs, team: me, at: w.at, wait: true }]); b.updated = new Date().toISOString(); b.wait = true;
  b.history.push({ at: w.at, rank: Object.fromEntries(b.teams.filter(q => q.rank).map(q => [q.team, q.rank])), new: [{ team: me, ...s, runs: w.runs }], wait: true }); return b;
}
// 팀이 마지막으로 올린 코드. GitHub 에 바로 묻고, 답이 없으면 순위표에 적힌 버전을 쓴다.
export async function code(team) {
  let at = '', files; const top = `teams/${team}/`;
  try { if (LOCAL) throw 0; const A = `https://api.github.com/repos/${REPO}/`, c = await get(A + 'commits/main'), t = await get(`${A}git/trees/${c.commit.tree.sha}?recursive=1`); at = c.sha + '/'; files = t.tree.filter(f => f.type === 'blob' && f.path.startsWith(top) && /\.(py|yaml|yml|xml|csv|json|cfg|txt)$|\/resource\//.test(f.path)).map(f => f.path.slice(top.length)); }
  catch { const b = await official(), t = b.teams.find(q => q.team === team); if (!t) throw Error('아직 올린 코드가 없다.'); at = LOCAL ? '' : b.commit + '/'; files = t.files; }
  if (!files.length) throw Error('아직 올린 코드가 없다.'); return Object.fromEntries(await Promise.all(files.map(async f => [f, await get(RAW + at + top + f.split('/').map(encodeURIComponent).join('/'), 'text')])));
}
// 팀 이름은 GitHub 폴더 이름과 같다.
// 로그인은 화면을 우리 팀 것으로 맞추는 용도다. 저장소가 공개라서 코드를 숨기지는 못한다.
const KEY = 'zero-race-team', PASS = { T1: '48be7c85a3f9ad1f', 고능한공학: 'afad33bd49f625ca', lee3s: 'a63a349ebdf375a9', GANGHEE: '4781e13a0adf78e5' };
const hash = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('zero-race ' + s)))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
// 이름을 바꾸기 전에 로그인한 브라우저의 로그인과 주행 기록을 새 이름으로 옮긴다.
for (const [a, b] of [['team1', 'T1'], ['team2', '고능한공학'], ['team3', 'lee3s'], ['ta', 'GANGHEE']]) { if (localStorage[KEY] === a) localStorage[KEY] = b; if (localStorage[RUNS + a]) { localStorage[RUNS + b] ??= localStorage[RUNS + a]; localStorage.removeItem(RUNS + a); } }
export const me = PASS[localStorage[KEY]] ? localStorage[KEY] : null;
{
  const w = document.getElementById('who'), bar = w.parentNode, on = bar.querySelector('[aria-current]'); if (on) bar.scrollLeft = on.offsetLeft - 60; if (me) { const b = el('button', '로그아웃'); b.onclick = () => { localStorage.removeItem(KEY); location.reload(); }; w.append(el('span', label(me), 'me'), b); } else { const a = el('a', '로그인'); a.href = w.dataset.login; w.append(a); }
}
function login(app) {
  const f = el('form', '', 'login card'), id = el('input'), pw = el('input'), msg = el('p'); id.autocomplete = 'username'; id.autocapitalize = 'off'; pw.type = 'password'; pw.autocomplete = 'current-password'; id.required = pw.required = true; msg.setAttribute('role', 'alert');
  f.append(el('h1', '팀 로그인'), el('label', '팀 이름', '', id), el('label', '비밀번호', '', pw), el('button', '로그인', 'btn'), msg); app.append(f); id.focus();
  f.onsubmit = async e => { e.preventDefault(); const t = Object.keys(PASS).find(k => label(k).toLowerCase() === id.value.normalize().trim().toLowerCase()); if (t && await hash(t + ' ' + pw.value) === PASS[t]) { localStorage[KEY] = t; location.reload(); } else { msg.textContent = '팀 이름이나 비밀번호가 다르다.'; pw.value = ''; pw.focus(); } };
}
const page = (app, title, text, ...right) => { const p = el('div', '', 'pg'), h = el('header', '', '', el('div', '', '', el('h1', title), el('p', text)), ...right); p.append(h); app.append(p); return p; };
const table = (head, rows) => el('div', '', 'card scroll', el('table', '', '', el('thead', '', '', el('tr', '', '', ...head.map(h => el('th', h)))), el('tbody', '', '', ...rows)));
// 순위에는 쓰지 않는 참고 값: 바퀴마다의 기록, 벽까지 가장 가까웠던 거리, 최고 속도
const load = r => r.ms ? [`계산 평균 ${r.ms.toFixed(1)} ms`, ...(r.lag ? [`연산 밀림 ${r.lag.toFixed(1)}초`] : [])] : [];
const more = r => [...load(r), ...(r.split?.length ? [r.split.map(t => t.toFixed(1)).join(' / ') + '초', (r.state === '완주' ? `벽까지 ${Math.round(r.gap * 100)} cm, ` : '') + `최고 ${r.top.toFixed(1)} m/s`] : [])];
const cell = r => el('td', '', '', el('b', points(r)), el('small', r.state === '완주' ? `모두 통과, ${sec(r.time)}` : r.at ? `${r.state}, ${sec(r.at)}` : r.state), ...more(r).map(s => el('small', s)));

const PAGE = {
  // 예제 코드 map 이 '장애물 많음'에서 실제로 달린 한 바퀴를 되풀이한다. line: 레이스라인, lap: 0.1초마다 [x, y, 방향, 그때 계획한 길의 점들]
  async home(app) {
    const c = el('canvas'); c.setAttribute('role', 'img'); c.setAttribute('aria-label', '대회장 지도를 도는 차'); app.append(c); const [raw, { line, lap }] = await Promise.all([get(HERE + 'maps/venue.json'), get(HERE + 'maps/lap.json')]), v = map(c, raw, { road: '#0a101e', edge: '#dbe8f8', car: '#8ab8f0', line: '#fff', fan: '#8ab8f0', plan: '#4ade80' }); v.boxes(raw.rounds[2]); const S = edges(raw, raw.rounds[2]), race = [...line, line[0]], pair = L => Array.from({ length: L.length / 2 }, (_, k) => [L[2 * k], L[2 * k + 1]]), at = (pose, plan) => ({ pose, scan: beams(S, pose), race, plan: pair(plan) }); 
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return v.show(at(lap[0], lap[0][3])); const N = lap.length, t0 = performance.now();
    const tick = t => { const k = Math.max(0, t - t0) / 100 % N, i = Math.floor(k), f = k - i, p = lap[i], q = lap[(i + 1) % N]; const pose = [p[0] + f * (q[0] - p[0]), p[1] + f * (q[1] - p[1]), p[2] + f * Math.atan2(Math.sin(q[2] - p[2]), Math.cos(q[2] - p[2]))]; v.show(at(pose, p[3].map((d, j) => d + f * (q[3][j] - d)))); requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  },
  async drive(app) {
    const p = page(app, 'Drive', `GitHub의 teams/${me}에 올린 코드를 세 맵에서 달린다.`), log = el('div', '', 'log'), say = (s, c) => { const end = log.scrollHeight - log.scrollTop - log.clientHeight < 40; log.append(el('div', s, c)); while (log.childNodes.length > 400) log.firstChild.remove(); if (end) log.scrollTop = 1e9; }, c = el('canvas'), left = el('span', '버튼을 누르면 달린다'), right = el('b'), go = el('button', '주행 시작', 'btn'), err = el('p', '', 'err'), stat = el('p', '', 'stat'), key = el('div', '', 'rk'), li = COND.map(n => el('li', '', '', el('button', n), el('span', '-'), el('small'))), runs = [], got = [];
    p.append(el('div', '', 'q', el('section', '', 'card', c, el('div', '', 'hud', left, right), key), el('aside', '', 'card', go, el('ol', '', '', ...li), err, stat), log)); log.hidden = true; const raw = await get(HERE + 'maps/venue.json'), v = map(c, raw, { all: true }), of = raw.line.length * RULE.laps; let w;
    // RViz 의 Displays 처럼 그리는 것을 켜고 끈다. 노드가 길을 보내면 토픽이 하나씩 늘어난다.
    const item = (k, color, name) => { const b = el('input'), n = el('small'), s = el('label', '', '', b, el('i'), el('span', name), n); b.type = 'checkbox'; b.checked = !v.off.has(k); b.onchange = () => v.toggle(k); s.children[1].style.background = color; key.append(s); return n; };
    let rows = {}; const legend = () => { const R = v.routes(); if (!key.childNodes.length || R.length !== Object.keys(rows).length || R.some(r => !rows[r.topic])) { key.replaceChildren(); item('', '#6aa5f5', '실제로 달린 길'); item('/scan', '#e01b24', 'LiDAR'); rows = Object.fromEntries(R.map(r => [r.topic, item(r.topic, r.color, '계획한 길 ' + r.topic)])); } for (const r of R) rows[r.topic].textContent = `차와 평균 ${Math.round(r.sum / r.n * 100)} cm, 최대 ${Math.round(r.max * 100)} cm`; }; legend();
    li.forEach((q, i) => { const b = q.firstChild; b.disabled = true; b.onclick = () => { v.load(runs[i]); legend(); left.textContent = COND[i] + ' 다시 보기'; right.textContent = ''; }; });
    const boot = () => { w = new Worker(HERE + 'worker.js', { type: 'module' }); w.postMessage({ type: 'warm' }); }; boot();
    const one = (files, cond) => new Promise(done => {
      let last = '', guard; const live = s => { clearTimeout(guard); guard = setTimeout(() => { w.terminate(); boot(); done({ state: '코드가 답하지 않는다', laps: 0 }); }, s * 1000); }; live(90); v.clear(); v.boxes(raw.rounds[cond]);
      w.onmessage = ({ data: d }) => {
        if (d.type === 'log') for (const [, s, k] of d.lines) { if (k === 'bad') last = s; say(s, k); } if (d.type === 'start' || d.type === 'state') live(10);
        if (d.type === 'state') { const q = d.cars[0]; v.plan(d.routes, q.pose); v.show(q); legend(); left.textContent = [COND[cond], `${Math.min(3, q.laps.length + 1)}바퀴째`, `웨이포인트 ${num(q.wp)} / ${num(of)}`, `${q.v.toFixed(1)} m/s`, ...(q.ms > 15 ? [`연산 밀림 ${q.ms.toFixed(0)} ms`] : [])].join(" · "); right.textContent = d.t.toFixed(1) + '초'; }
        if (d.type === 'fail') { clearTimeout(guard); done({ state: '실행 실패', laps: 0, error: d.text }); } if (d.type === 'end') { clearTimeout(guard); const q = d.result.cars[0]; done({ ...q, error: q.state === '코드 오류' ? last : '' }); }
      }; w.onerror = () => { clearTimeout(guard); boot(); done({ state: '실행 실패', laps: 0, error: '인터넷 연결을 확인한다.' }); }; w.postMessage({ type: 'run', raw, teams: [{ team: me, files, cmd: { kind: 'auto', args: { log_level: 'debug' } } }], rate: 4, cond });
    });
    go.onclick = async () => {
      go.disabled = true; go.textContent = '달리는 중'; for (const q of li) q.firstChild.disabled = true; runs.length = got.length = 0; err.textContent = ''; log.replaceChildren(); log.hidden = false; li.forEach(q => { q.children[1].textContent = '-'; q.lastChild.textContent = ''; }); left.textContent = '코드를 가져와 Python을 준비하는 중'; right.textContent = '';
      try { const files = await code(me); for (const [i, q] of li.entries()) { q.className = 'on'; say(COND[i]); q.children[1].textContent = '달리는 중'; const r = await one(files, i); q.className = ''; runs[i] = v.save(); got[i] = r; q.children[1].textContent = points({ wp: 0, of, ...r }); q.lastChild.textContent = [ended(r.state) + (r.at ? ', ' + sec(r.at) : ''), ...more(r)].join('\n'); if (r.error) { err.textContent = r.error; for (let j = i + 1; j < 3; j++) runs[j] = null; break; } }
        const R = COND.map((_, i) => { const { state, laps, time, split, gap, top, ms, lag, wp = 0, at = 0 } = got[i] || { state: '실행 실패', laps: 0 }; return { state, laps, time, split, gap, top, ms, lag, wp, of, at }; }); const at = new Date().toISOString(); localStorage[WAIT] = JSON.stringify({ team: me, at, runs: R }); const mine = await board().then(b => b.teams.find(t => t.team === me)).catch(() => 0); localStorage[RUNS + me] = JSON.stringify([...past(), { at, runs: R, ...score(R), rank: mine?.rank }].slice(-30)); if (mine) stat.textContent = `지금 ${mine.rank}위다. Ranking과 Garage에 바로 나온다.`;
        left.textContent = '끝났다. 맵 이름을 누르면 그때 달린 길을 다시 본다.'; } catch (e) { err.textContent = e.message; left.textContent = ''; }
      li.forEach((q, i) => q.firstChild.disabled = !runs[i]); go.disabled = false; go.textContent = '다시 달리기';
    };
    stat.textContent = '순위는 GitHub에 코드를 올리면 자동으로 다시 매겨진다.';
    if (!LOCAL) get(`https://api.github.com/repos/${REPO}/actions/workflows/race-grade.yml/runs?per_page=1`).then(({ workflow_runs: [r] }) => { if (r) stat.prepend(r.status === 'completed' ? `마지막 채점 ${when(r.updated_at)}${r.conclusion === 'success' ? '' : ' (실패)'}. ` : '지금 채점하고 있다. '); }).catch(() => { });
  },
  // 채점 기록(모두에게 같음)과 Drive 에서 직접 달린 기록(이 브라우저에 30개까지)을 시간 순서로 섞는다
  async garage(app) {
    const p = page(app, 'Garage', `${label(me)}의 기록. 직접 달린 기록은 이 브라우저에만 남는다.`), b = await board().catch(() => ({ history: [] })), H = [...b.history.filter(h => !h.wait).flatMap(h => h.new.filter(n => n.team === me).map(n => ({ ...n, at: h.at, rank: h.rank[me], kind: '채점' }))), ...past().map(r => ({ ...r, kind: '직접 달림' }))].sort((x, y) => new Date(y.at) - new Date(x.at));
    p.append(H.length ? table(['달린 때', '구분', ...COND, '합계', '순위'], H.map(h => el('tr', '', '', el('td', when(h.at)), el('td', h.kind), ...h.runs.map(cell), el('td', '', '', el('b', points(h)), el('small', sec(h.time))), el('td', h.rank ? h.rank + '위' : '-')))) : el('p', '아직 달린 기록이 없다.'));
  },
  async ranking(app) {
    const [b, f] = await Promise.all([board(), final()]); if (f) await finals(app, f);
    const G = el('button', '그래프'), T = el('button', '표'), seg = el('div', '', 'seg', G, T), p = page(app, f ? '연습 순위' : 'Ranking', f ? '마감 전의 맵 세 개로 매긴 순위다.' : '지금은 연습 순위다. 최종 순위는 마감 뒤에 상자를 새로 놓고 정한다.', seg), chart = graph(b);
    const tbl = table(['순위', '팀', '통과한 웨이포인트', '시간 합', '가장 빠른 바퀴', '마지막으로 올린 때'], b.teams.map(r => el('tr', '', '', el('td', '', '', el('b', r.rank || '비교용')), el('td', '', '', el('b', label(r.team)), ...(r.wait ? [el('small', '채점 중')] : [])), el('td', points(r)), el('td', sec(r.time)), el('td', sec(r.best)), el('td', when(r.at)))));
    const show = t => { chart.hidden = t; tbl.hidden = !t; G.setAttribute('aria-pressed', !t); T.setAttribute('aria-pressed', t); }; G.onclick = () => show(false); T.onclick = () => show(true); p.append(chart, tbl); show(false);
    if (b.wait) { p.querySelector('header p').textContent = '방금 Drive에서 달린 결과를 먼저 넣었다. 채점이 끝나면 모두에게 보인다.'; setTimeout(() => { if (app.isConnected) { app.replaceChildren(); PAGE.ranking(app).catch(() => { }); } }, 60000); }
  },
};
// 최종 순위: 표와, 평가에 쓴 상자 배치
async function finals(app, f) {
  const p = page(app, '최종 순위', `마감 뒤에 뽑은 상자 배치로 맵 ${f.rounds.length}개를 달린 결과다.`), raw = await get(HERE + 'maps/venue.json'), name = i => `평가 ${i + 1}`, maps = el('div', '', 'finals');
  p.append(table(['순위', '팀', '통과한 웨이포인트', '시간 합', ...f.rounds.map((_, i) => name(i))], f.teams.map(r => el('tr', '', '', el('td', '', '', el('b', r.rank || '비교용')), el('td', '', '', el('b', label(r.team))), el('td', points(r)), el('td', sec(r.time)), ...r.runs.map(q => el('td', '', '', el('b', num(q.wp)), el('small', ended(q.state)), el('small', sec(q.at))))))), maps);
  f.rounds.forEach((b, i) => { const c = el('canvas'); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${name(i)}의 상자 배치`); maps.append(el('figure', '', '', c, el('figcaption', `${name(i)}. 상자 ${b.length}개`))); map(c, raw, { road: '#0a101e', edge: '#dbe8f8', car: '#8ab8f0', line: '#fff' }).boxes(b); });
}
function graph(b) {
  const small = innerWidth < 700, W = Math.max(290, Math.min(1230, innerWidth - 66)), Ht = small ? 360 : 520, L = small ? 26 : 46, R = small ? 74 : 120, top = 24, bot = 44, H = b.history, ids = b.teams.filter(t => t.rank).map(t => t.team).sort(), n = ids.length, t0 = +new Date(H[0].at), t1 = Math.max(+new Date(b.updated), t0 + 6e4);
  const X = t => L + 14 + (t - t0) / (t1 - t0) * (W - L - R - 28), Y = r => top + 14 + (r - 1) / Math.max(1, n - 1) * (Ht - top - bot - 28), S = (t, a, x = '') => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in a) e.setAttribute(k, a[k]); e.textContent = x; return e; };
  const svg = S('svg', { viewBox: `0 0 ${W} ${Ht}`, role: 'img', 'aria-label': '팀별 순위의 변화. 같은 내용이 표에 있다.' }), box = el('div', '', 'card'), plot = el('div', '', 'plot', svg), tip = el('div', '', 'tip'); tip.hidden = true;
  for (let r = 1; r <= n; r++) svg.append(S('line', { x1: L, x2: W - R, y1: Y(r), y2: Y(r), stroke: '#475878' }), S('text', { x: L - 14, y: Y(r) + 5, 'text-anchor': 'end' }, r));
  const pts = [...H.map(h => ({ t: +new Date(h.at), rank: h.rank })), { t: t1, rank: H.at(-1).rank }], same = (q, id) => { const g = ids.filter(i => q.rank[i] === q.rank[id]); return g.indexOf(id) - (g.length - 1) / 2; };
  const marks = pts.length > 3 ? [pts[0], pts.find(q => Math.abs(X(q.t) - (X(t0) + X(t1)) / 2) < W / 2 - L - R - 130), pts.at(-1)].filter(Boolean) : [pts[0], pts.at(-1)]; marks.forEach((q, i) => svg.append(S('text', { x: X(q.t), y: Ht - 10, 'text-anchor': i ? i === marks.length - 1 ? 'end' : 'middle' : 'start' }, when(q.t))));
  const cross = S('line', { y1: top, y2: Ht - bot, stroke: '#c9d6e8', visibility: 'hidden' }); svg.append(cross);
  for (const id of ids) {      // 순위가 같은 팀의 선은 조금씩 벌려 그린다
    const Q = pts.filter(q => q.rank[id]), y = q => Y(q.rank[id]) + same(q, id) * 7, c = COLOR[id] || '#c9d6e8', z = Q.at(-1);
    svg.append(S('polyline', { points: Q.map(q => `${X(q.t)},${y(q)}`).join(' '), fill: 'none', stroke: c, 'stroke-width': id === me ? 4 : 2.5, 'stroke-linejoin': 'round' })); for (const q of Q.slice(0, -1)) if (H.find(h => +new Date(h.at) === q.t)?.new.some(k => k.team === id)) svg.append(S('circle', { cx: X(q.t), cy: y(q), r: 5, fill: c, stroke: '#1d2945', 'stroke-width': 2 }));
    svg.append(S('text', { x: W - R + 2, y: Y(z.rank[id]) + same(z, id) * 20 + 5, class: 'nm' }, label(id)));
  }
  svg.onpointermove = e => { const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, q = pts.reduce((a, c) => Math.abs(X(c.t) - x) < Math.abs(X(a.t) - x) ? c : a); cross.setAttribute('x1', X(q.t)); cross.setAttribute('x2', X(q.t)); cross.setAttribute('visibility', 'visible'); tip.replaceChildren(el('time', when(q.t)), ...ids.filter(i => q.rank[i]).sort((i, j) => q.rank[i] - q.rank[j]).map(i => { const d = el('div'), k = el('i'); k.style.background = COLOR[i] || '#c9d6e8'; d.append(k, `${q.rank[i]}위  ${label(i)}`); return d; })); tip.hidden = false; const px = X(q.t) / W * r.width; tip.style.top = '2rem'; tip.style.left = (px > r.width / 2 ? px - tip.offsetWidth - 4 : px + 28) + 'px'; };
  svg.onpointerleave = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); }; plot.append(tip);
  box.append(plot, el('div', '', 'key', ...ids.map(i => { const s = el('span'), k = el('i'); k.style.background = COLOR[i] || '#c9d6e8'; s.append(k, label(i)); return s; }))); return box;
}
const app = document.getElementById('app'), name = app?.dataset.page;
if (app) { if (['drive', 'garage'].includes(name) && !me) login(app); else PAGE[name](app).catch(e => app.append(el('p', '불러오지 못했다. 잠시 뒤 새로고침한다.', 'pg'))); }
