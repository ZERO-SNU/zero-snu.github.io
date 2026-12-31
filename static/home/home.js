// 홈 화면: 실제 대회장 Map 위를 달리는 차(위)와 3D 차 모델(아래)
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as S from './sim.js';

const $ = id => document.getElementById(id), { PI, sin, cos, tan, abs, min, max, hypot, atan2 } = Math;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const V = (x, y, h = 0) => new T.Vector3(x, h, -y);           // 트랙 좌표 -> 화면 좌표
const dark = () => document.documentElement.classList.contains('dark');
const onTheme = f => new MutationObserver(f).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

function setup(canvas, shadow, dpr) {
  const re = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  re.setPixelRatio(min(devicePixelRatio, dpr)); re.shadowMap.enabled = true; re.shadowMap.type = T.PCFSoftShadowMap; re.toneMapping = T.NeutralToneMapping;
  const sc = new T.Scene();
  const sun = new T.DirectionalLight('#ffffff', 2.4); sun.castShadow = true; sun.shadow.mapSize.set(shadow, shadow); sc.add(sun, sun.target);
  return { re, sc, sun };
}
// 화면에 보일 때만 그린다
function loop(el, f) {
  let id = 0, last = 0; const tick = t => { id = requestAnimationFrame(tick); const dt = min(.05, (t - last) / 1000); last = t; f(dt, t / 1000); };
  new IntersectionObserver(([e]) => { cancelAnimationFrame(id); id = 0; if (e.isIntersecting) { last = performance.now(); id = requestAnimationFrame(tick); } }).observe(el);
}

// ---------- 트랙 ----------
// 미리 줄여 둔 차(tools/bake_car.js 로 만든 car.bin)를 읽는다
function racer(buf) {
  const info = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 0, 1024))), mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, side: T.DoubleSide }), wheels = [], body = new T.Group(); let o = 1024;
  info.forEach((h, k) => {
    const g = new T.BufferGeometry(), n = h.v * 3, take = (A, m) => { const a = new A(buf.slice(o, o + m * A.BYTES_PER_ELEMENT)); o += m * A.BYTES_PER_ELEMENT; return a; };
    g.setAttribute('position', new T.BufferAttribute(Float32Array.from(take(Int16Array, n), v => v / 20), 3)); g.setAttribute('normal', new T.BufferAttribute(take(Int8Array, n), 3, true));
    g.setAttribute('color', new T.BufferAttribute(Float32Array.from(take(Uint8Array, n), v => (v / 255) ** 2), 3)); g.setIndex(new T.BufferAttribute(take(Uint16Array, h.i), 1));
    const m = new T.Mesh(g, mat); m.castShadow = true; if (!k) return body.add(m);
    for (const x of [0, 324]) for (const s of [1, -1]) { const pivot = new T.Group(), side = new T.Group(), spin = new T.Mesh(g, mat); spin.castShadow = true; pivot.position.set(x, s * 125, 50); side.rotation.z = s > 0 ? 0 : PI; side.add(spin); pivot.add(side); body.add(pivot); wheels.push({ pivot, spin, s, front: x > 0 }); }
  });
  return { body, wheels };
}
async function track() {
  const hero = $('hm-hero'), canvas = $('hm-track');
  const get = f => fetch(new URL(f, import.meta.url)).then(r => { if (!r.ok) throw Error(f); return r; });
  const [raw, bin] = await Promise.all([get('track.json').then(r => r.json()), get('car.bin').then(r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())]), Tr = S.makeTrack(raw);
  const { re, sc, sun } = setup(canvas, matchMedia('(max-width:900px)').matches ? 2048 : 4096, matchMedia('(max-width:900px)').matches ? 1.5 : 2);
  sc.add(new T.HemisphereLight('#ffffff', '#c9d3e0', 1.9)); sun.position.set(-7, 15, 8);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 9, bottom: -9, near: 1, far: 34 }); sun.shadow.radius = 4; sun.shadow.bias = -.0005; sun.shadow.normalBias = .02;
  const M = (c, o) => new T.MeshStandardMaterial({ color: c, roughness: .75, ...o });
  const flat = (c, o) => new T.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, toneMapped: false, ...o });

  // 바닥과 벽
  const shape = p => p.map(q => new T.Vector2(...q)), floorS = new T.Shape(shape(raw.outer)); floorS.holes = raw.inner.map(p => new T.Path(shape(p)));
  const floorM = M('#ffffff', { roughness: .9 }), wallM = M('#255690', { roughness: .5 }), groundM = new T.ShadowMaterial({ opacity: .2 });
  const floor = new T.Mesh(new T.ShapeGeometry(floorS), floorM); floor.rotation.x = -PI / 2; floor.receiveShadow = true;
  const ground = new T.Mesh(new T.PlaneGeometry(90, 90), groundM); ground.rotation.x = -PI / 2; ground.position.y = -.012; ground.receiveShadow = true; sc.add(ground, floor);
  const area = p => p.reduce((a, q, i) => { const b = p[(i + 1) % p.length]; return a + q[0] * b[1] - b[0] * q[1]; }, 0);
  const wall = (p, out) => {                                   // 바깥쪽으로 두께를 준 띠
    const s = Math.sign(area(p)) * out, n = p.length, O = p.map((q, i) => {
      const a = p[(i + n - 1) % n], b = p[(i + 1) % n], u = atan2(q[1] - a[1], q[0] - a[0]), v = atan2(b[1] - q[1], b[0] - q[0]), h = u + S.wrap(v - u) / 2, k = .13 / max(.5, cos(S.wrap(v - u) / 2));
      return [q[0] + sin(h) * s * k, q[1] - cos(h) * s * k];
    });
    const [A, B] = out > 0 ? [O, p] : [p, O], w = new T.Shape(shape(A)); w.holes = [new T.Path(shape(B))];
    const m = new T.Mesh(new T.ExtrudeGeometry(w, { depth: .3, bevelEnabled: true, bevelSize: .018, bevelThickness: .018, bevelSegments: 2 }), wallM);
    m.rotation.x = -PI / 2; m.castShadow = m.receiveShadow = true; sc.add(m);
  };
  wall(raw.outer, 1); raw.inner.forEach(p => wall(p, -1));

  // 바닥에 까는 띠(경로)
  const band = (w, y, mat, cap = 400) => {
    const g = new T.BufferGeometry(), a = new Float32Array(cap * 6), ix = []; for (let i = 0; i < cap - 1; i++) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    g.setAttribute('position', new T.BufferAttribute(a, 3)); g.setIndex(ix); const m = new T.Mesh(g, mat); mat.side = T.DoubleSide; m.frustumCulled = false; m.renderOrder = y * 1000; sc.add(m);
    return { m, set(p) { const n = min(p.length, cap); for (let i = 0; i < n; i++) { const b = p[max(0, i - 1)], c = p[min(n - 1, i + 1)], h = atan2(c[1] - b[1], c[0] - b[0]), s = sin(h) * w / 2, k = cos(h) * w / 2; a.set([p[i][0] - s, y, -p[i][1] - k, p[i][0] + s, y, -p[i][1] + k], i * 6); } g.setDrawRange(0, max(0, n - 1) * 6); g.attributes.position.needsUpdate = true; } };
  };
  const guideM = flat('#255690', { opacity: .28 }), pathM = flat('#f26a1b'), aimM = flat('#255690');
  const line = Tr.line; for (let i = 0; i < line.length; i += 6) band(.045, .006, guideM, 4).set([0, 1, 2, 3].map(k => { const q = line[(i + k) % line.length]; return [q.x, q.y]; }));
  const pathB = band(.085, .014, pathM), aimB = band(.05, .02, aimM, 40);
  const dots = (n, size, mat) => { const m = new T.InstancedMesh(new T.CircleGeometry(size, 14).rotateX(-PI / 2), mat, n); m.frustumCulled = false; m.count = 0; sc.add(m); return m; };
  const gridD = dots(1100, .026, flat('#fff')), hitD = dots(120, .034, flat('#f26a1b')), goal = new T.Mesh(new T.TorusGeometry(.17, .035, 10, 40).rotateX(PI / 2), flat('#255690')); goal.position.y = .03; sc.add(goal);
  gridD.renderOrder = 8; hitD.renderOrder = 9;
  const arrow = new T.Shape([[.2, 0], [-.13, .1], [-.06, 0], [-.13, -.1]].map(q => new T.Vector2(...q)));
  const partD = new T.InstancedMesh(new T.ShapeGeometry(arrow).rotateX(-PI / 2), flat('#255690', { opacity: .75 }), 100); partD.frustumCulled = false; partD.renderOrder = 30; partD.position.y = .03; partD.material.depthTest = false; sc.add(partD);
  const rayG = new T.BufferGeometry(); rayG.setAttribute('position', new T.BufferAttribute(new Float32Array(109 * 6), 3)); const rays = new T.LineSegments(rayG, new T.LineBasicMaterial({ color: '#f26a1b', transparent: true, opacity: .38, toneMapped: false })); rays.frustumCulled = false; sc.add(rays);
  const fanG = new T.BufferGeometry(); fanG.setAttribute('position', new T.BufferAttribute(new Float32Array(110 * 3), 3)); { const ix = []; for (let i = 1; i < 109; i++) ix.push(0, i, i + 1); fanG.setIndex(ix); }
  const fan = new T.Mesh(fanG, flat('#f26a1b', { opacity: .12, side: T.DoubleSide })); fan.frustumCulled = false; fan.renderOrder = 7; sc.add(fan);

  // 차와 장애물
  const { body, wheels } = racer(bin), holder = new T.Group(); body.rotation.x = -PI / 2; body.scale.setScalar(S.CAR.scale / 1000); holder.add(body); sc.add(holder);
  const boxG = new RoundedBoxGeometry(.3, .3, .3, 3, .02), boxM = M('#d9a066', { roughness: .9 }), tapeG = new T.BoxGeometry(.07, .302, .302), tapeM = M('#efe3c8');
  const crate = () => { const g = new T.Group(), a = new T.Mesh(boxG, boxM), b = new T.Mesh(tapeG, tapeM); a.castShadow = a.receiveShadow = true; a.position.y = b.position.y = .15; g.add(a, b); sc.add(g); return g; };
  const ghost = crate(); ghost.visible = false; ghost.traverse(o => { if (o.isMesh) { o.castShadow = false; o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .5; } });
  const car = S.makeCar(Tr, 330), obs = []; let P = null, ps = S.scatter(car), u = { v: 0, w: 0 }, roll = 0, mode = 'plan', chase = false, play = !calm, frame = 0, pfT = 0, planT = 0, fresh = true;
  const msg = (t, warn) => { const m = $('hm-msg'); if (m.textContent !== t) m.textContent = t; m.classList.toggle('hm-warn', !!warn); };
  const why = { wall: '트랙 안쪽 바닥에 놓는다.', box: '다른 장애물과 너무 가깝다.', car: '차와 너무 가깝다. 조금 더 앞에 놓는다.' };
  let hold = 0; const say = (t, w) => { msg(t, w); hold = 2.6; };
  const put = (x, y, quiet) => {
    const no = S.canPlace(Tr, car, obs, x, y); if (no) { quiet || say(why[no], true); return false; }
    if (obs.length >= 6) { const o = obs.shift(); sc.remove(o.g); }
    const q = line[S.nearest(Tr, x, y)], o = { x, y, a: q.h + .25, g: crate(), t: quiet || calm ? 1 : 0 }; obs.push(o); quiet || say('경로를 바꿔 피해 간다.'); return true;
  };
  const drop = o => { obs.splice(obs.indexOf(o), 1); sc.remove(o.g); };
  const beside = (i, d) => { const q = line[(i + line.length) % line.length]; return [q.x - sin(q.h) * d, q.y + cos(q.h) * d]; };
  put(...beside(385, -.05), true); put(...beside(60, .1), true); put(...beside(210, -.1), true);

  // 카메라: 전체 보기는 트랙이 글자와 버튼에 가리지 않는 자리에 맞춘다
  const cam = new T.PerspectiveCamera(26, 1, .05, 120), eye = new T.Vector3(), look = new T.Vector3(); let W = 1, H = 1, tall = false, over = null;
  const pts = raw.outer.flatMap(([x, y]) => [V(x, y), V(x, y, .33)]);
  const fit = () => {
    W = canvas.clientWidth; H = canvas.clientHeight; re.setSize(W, H, false); cam.aspect = W / H; tall = W / H < 1;
    const az = tall ? PI / 2 : -.1, el = tall ? 1.12 : .86, dir = new T.Vector3(sin(az) * cos(el), sin(el), cos(az) * cos(el));
    const box = tall ? [-.95, .95, -.7, .52] : [-.93, .93, -.74, W > 1100 ? .62 : .5], c = new T.PerspectiveCamera(26, W / H, .05, 200), v = new T.Vector3(); let lo = 5, hi = 120, b;
    for (let i = 0; i < 24; i++) { const d = (lo + hi) / 2; c.position.copy(dir).multiplyScalar(d); c.lookAt(0, 0, 0); c.updateMatrixWorld(); c.updateProjectionMatrix(); b = [9, -9, 9, -9]; for (const p of pts) { v.copy(p).project(c); b = [min(b[0], v.x), max(b[1], v.x), min(b[2], v.y), max(b[3], v.y)]; } b[1] - b[0] < box[1] - box[0] && b[3] - b[2] < box[3] - box[2] ? hi = d : lo = d; }
    over = { p: dir.multiplyScalar(hi), sx: (box[0] + box[1] - b[0] - b[1]) / 2, sy: (tall ? (box[2] + box[3]) / 2 : box[2] + (b[3] - b[2]) / 2) - (b[2] + b[3]) / 2 };
  };
  new ResizeObserver(fit).observe(canvas); fit();
  let intro = calm ? 0 : 2.4, mix = calm ? 0 : 1, mx = 0, my = 0; const chaseP = new T.Vector3(), chaseL = new T.Vector3(); let ready = false;
  const view = dt => {
    intro -= dt; hero.classList.toggle('hm-intro', mix > .35 && !chase); const to = chase || intro > 0 ? 1 : 0;                // 처음에는 차를 가까이 보여 주고 전체로 빠진다
    mix = calm ? to : max(0, min(1, mix + Math.sign(to - mix) * dt / 1.6)); if (abs(mix - to) < .012) mix = to;
    const back = 2.5, tp = V(car.x - cos(car.h) * back, car.y - sin(car.h) * back, 1.25), tl = V(car.x + cos(car.h) * 1.3, car.y + sin(car.h) * 1.3, .1), k = ready ? min(1, dt * 4) : 1; ready = true;
    chaseP.lerp(tp, k); chaseL.lerp(tl, min(1, k * 1.6));
    const e = mix * mix * (3 - 2 * mix); eye.copy(over.p).applyAxisAngle(new T.Vector3(0, 1, 0), mx * .05); eye.y += my * .5; eye.lerp(chaseP, e); look.set(0, 0, 0).lerp(chaseL, e);
    cam.position.copy(eye); cam.lookAt(look); cam.fov = 26 + 16 * e; cam.updateProjectionMatrix();
    cam.projectionMatrix.elements[8] -= over.sx * (1 - e); cam.projectionMatrix.elements[9] -= over.sy * (1 - e) + (chase ? .16 : -.12) * e; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();
  };

  // 누르기, 끌기
  const rc = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), tmp = new T.Vector3(); let down = null, drag = null;
  const spot = e => { const r = canvas.getBoundingClientRect(); rc.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam); const p = rc.ray.intersectPlane(plane, tmp); return p && [p.x, -p.z]; };
  const over2 = e => { const r = canvas.getBoundingClientRect(); let b = null, m = e.pointerType === 'touch' ? 30 : 22; for (const o of obs) { tmp.copy(V(o.x, o.y, .15)).project(cam); if (abs(tmp.z) > 1) continue; const d = hypot((tmp.x + 1) / 2 * r.width - e.clientX + r.left, (1 - tmp.y) / 2 * r.height - e.clientY + r.top); if (d < m) m = d, b = o; } return b; };
  canvas.onpointerdown = e => { if (e.button) return; down = [e.clientX, e.clientY]; drag = over2(e); if (drag) { drag.was = [drag.x, drag.y]; if (e.pointerType !== 'touch') canvas.setPointerCapture(e.pointerId); } };
  canvas.onpointermove = e => {
    if (e.pointerType === 'touch') return; const r = canvas.getBoundingClientRect(); if (!calm) mx = (e.clientX - r.left) / r.width * 2 - 1, my = (e.clientY - r.top) / r.height * 2 - 1;
    const q = spot(e), o = drag || over2(e); ghost.visible = false;
    if (drag && q && hypot(e.clientX - down[0], e.clientY - down[1]) > 5) { drag.moved = true; if (!S.canPlace(Tr, car, obs.filter(b => b !== drag), ...q)) [drag.x, drag.y] = q; }
    else if (!o && q && !S.canPlace(Tr, car, obs, ...q)) { ghost.visible = true; ghost.position.copy(V(...q)); ghost.rotation.y = line[S.nearest(Tr, ...q)].h + .25; }
    canvas.style.cursor = drag ? 'grabbing' : o ? 'grab' : ghost.visible ? 'pointer' : 'default';
  };
  canvas.onpointerup = e => {
    if (!down) return; const still = hypot(e.clientX - down[0], e.clientY - down[1]) < 9, o = drag, moved = o && o.moved; down = drag = null; if (o) o.moved = false;
    if (moved) return say('경로를 바꿔 피해 간다.'); if (!still) return; if (o) { drop(o); return say('장애물을 치웠다.'); }
    const q = spot(e); ghost.visible = false; if (q) put(...q);
  };
  canvas.onpointercancel = () => { down = drag = null; }; canvas.onpointerleave = () => { ghost.visible = false; mx = my = 0; };

  // 버튼
  $('hm-cam').onclick = e => { chase = !chase; hero.classList.toggle('hm-chase', chase); e.currentTarget.setAttribute('aria-pressed', chase); e.currentTarget.textContent = chase ? '전체 보기' : '차 따라가기'; };
  $('hm-add').onclick = () => { for (let k = 0; k < 40; k++) if (put(...beside(car.i + 30 + k * 4, (Math.random() - .5) * .7), true)) { obs.at(-1).t = calm ? 1 : 0; return say('차 앞에 장애물을 놓았다.'); } say('놓을 자리가 없다. 장애물을 치워 본다.', true); };
  $('hm-clear').onclick = () => { [...obs].forEach(drop); say('트랙이 비었다.'); };
  const label = () => $('hm-play').textContent = play ? '멈추기' : '달리기'; $('hm-play').onclick = () => { play = !play; label(); }; label();
  const more = $('hm-more'), show = k => {
    mode = k; for (const b of $('hm-layers').querySelectorAll('button')) { const on = b.dataset.k === k; b.setAttribute('aria-pressed', on); if (on) more.textContent = b.querySelector('b').textContent + ' 글 읽기'; }
    more.href = more.dataset[k]; if (k === 'pf') ps = S.scatter(car), pfT = -1.1;             // 흩뿌린 모습을 잠깐 보여 준다
    rays.visible = fan.visible = hitD.visible = k === 'lidar'; partD.visible = k === 'pf'; gridD.visible = k === 'plan'; goal.visible = aimB.m.visible = k === 'pp'; dirty = true;
  };
  let dirty = true; for (const b of $('hm-layers').querySelectorAll('button')) b.onclick = () => { intro = 0; show(b.dataset.k); };

  const paint = () => { const d = dark(); floorM.color.set(d ? '#2a323d' : '#ffffff'); wallM.color.set(d ? '#3f7cc0' : '#255690'); groundM.opacity = d ? .5 : .2; for (const m of [guideM, aimM, goal.material, partD.material]) m.color.set(d ? '#8fc0f5' : '#255690'); dirty = true; };
  onTheme(paint);
  const mt = new T.Matrix4(), cl = new T.Color(), okC = () => cl.set(dark() ? '#7f8c9c' : '#a9b6c6'), noC = '#e2452f';
  const place = (m, i, x, y, h) => m.setMatrixAt(i, mt.makeRotationY(h || 0).setPosition(x, .016, -y));

  show('plan'); paint(); await re.compileAsync(sc, cam); hero.classList.remove('hm-loading');
  loop(hero, dt => {
    if (play) { const n = dt > .02 ? 2 : 1; for (let k = 0; k < n; k++) { planT += dt / n; if (!P || planT > .08) P = S.plan(Tr, car, obs, P && P.off), planT = 0, fresh = true; /* 1초에 12번 */ u = S.drive(Tr, car, P, dt / n); } roll += u.v * dt / (.05 * S.CAR.scale); }
    else if (!P || dirty || frame++ % 6 === 0) { P = S.plan(Tr, car, obs, P && P.off); fresh = true; if (!car.goal) S.drive(Tr, { ...car }, P, .001); car.goal ||= P.path[8]; }
    if (dirty) fresh = true; dirty = false;
    holder.position.copy(V(car.x, car.y)); holder.rotation.y = car.h;
    for (const w of wheels) { w.pivot.rotation.z = w.front ? car.steer : 0; w.spin.rotation.y = roll * w.s; }
    for (const o of obs) { o.t = min(1, o.t + dt * 2.6); const b = 1 - o.t; o.g.position.copy(V(o.x, o.y, o === drag ? .12 : b * b * 1.6)); o.g.rotation.y = o.a; o.g.scale.setScalar(.6 + .4 * o.t); }
    const nose = S.lidarPose(car), f = P.path.findIndex(q => (q[0] - nose[0]) * cos(car.h) + (q[1] - nose[1]) * sin(car.h) > 0); pathB.set([nose, ...P.path.slice(max(0, f))]);
    if (mode === 'plan' && fresh) { fresh = false; gridD.count = min(1100, P.nodes.length); P.nodes.forEach(([x, y, ok], i) => { if (i < 1100) { place(gridD, i, x, y); gridD.setColorAt(i, ok ? okC() : cl.set(noC)); } }); gridD.instanceMatrix.needsUpdate = true; if (gridD.instanceColor) gridD.instanceColor.needsUpdate = true; }
    if (mode === 'lidar') {
      const z = S.scan(Tr, car, obs), a = rayG.attributes.position.array, b = fanG.attributes.position.array, h = .2 * S.CAR.scale; b.set([nose[0], .02, -nose[1]]);
      z.forEach(([x, y], i) => { a.set([nose[0], h, -nose[1], x, h, -y], i * 6); b.set([x, .02, -y], i * 3 + 3); const s = hitD; s.setMatrixAt(i, mt.identity().setPosition(x, .31, -y)); }); hitD.count = z.length; hitD.material.depthTest = false; hitD.instanceMatrix.needsUpdate = true; rayG.attributes.position.needsUpdate = fanG.attributes.position.needsUpdate = true;
    }
    if (mode === 'pf') { pfT += dt; if (play) for (const p of ps) p.x += u.v * cos(p.h) * dt, p.y += u.v * sin(p.h) * dt, p.h += u.w * dt; if (pfT > .2) { ps = S.locate(Tr, ps, { v: 0, w: 0 }, .15, S.scan(Tr, car, [])); pfT = 0; } ps.forEach((p, i) => place(partD, i, p.x + cos(p.h) * .2, p.y + sin(p.h) * .2, p.h)); partD.instanceMatrix.needsUpdate = true; }
    if (mode === 'pp' && car.goal) { const [x, y] = car.goal, R = S.CAR.base / (tan(car.steer) || 1e-4), d = hypot(x - car.x, y - car.y), s = []; for (let i = 0; i <= 24; i++) { const a = d * i / 24 / R; s.push([car.x + R * (sin(car.h + a) - sin(car.h)), car.y - R * (cos(car.h + a) - cos(car.h))]); } aimB.set(s); goal.position.set(x, .04, -y); }
    if ((hold -= dt) < 0) P.blocked && car.v < .3 && play ? msg('지나갈 틈이 없다. 장애물을 눌러 치워 본다.', true) : msg('트랙을 누르면 장애물이 놓인다.');
    view(dt); re.render(sc, cam);
  });
  window.zeroHome = { car, obs, put, show, S, Tr, get plan() { return P; },
    screen(i, d) { const r = canvas.getBoundingClientRect(), v = V(...beside(i, d)).project(cam); return [(v.x + 1) / 2 * r.width + r.left, (1 - v.y) / 2 * r.height + r.top]; } };   // tools 시험용
}

// ---------- 차 모델 ----------
async function viewer() {
  const [{ car, parts }, { OrbitControls }, { RoomEnvironment }] = await Promise.all([import('./car.js'), import('three/addons/controls/OrbitControls.js'), import('three/addons/environments/RoomEnvironment.js')]);
  const canvas = $('hm-model'), { re, sc, sun } = setup(canvas, 2048, 2); sc.environment = new T.PMREMGenerator(re).fromScene(new RoomEnvironment(), .03).texture;
  sc.environmentIntensity = .95; re.toneMappingExposure = 1.15; sun.position.set(330, 800, 420); sun.target.position.set(160, 0, 0);
  Object.assign(sun.shadow.camera, { left: -420, right: 420, top: 420, bottom: -420, near: 100, far: 1900 }); sun.shadow.radius = 5; sun.shadow.bias = -.0004; sun.shadow.normalBias = .6;
  const floor = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.ShadowMaterial({ opacity: .32 })); floor.rotation.x = -PI / 2; floor.receiveShadow = true; sc.add(car, floor);
  const cam = new T.PerspectiveCamera(30, 1, 10, 6000), oc = new OrbitControls(cam, canvas); oc.enableDamping = true; oc.enableZoom = oc.enablePan = false; oc.maxPolarAngle = 1.5; oc.autoRotate = !calm; oc.autoRotateSpeed = .7; canvas.style.touchAction = 'pan-y';
  const home = [[600, 390, 520], [150, 70, 0]], at = { '라이다': [268, 125], '컴퓨터': [190, 110], 'VESC': [80, 100], '전원 보드': [76, 125], '모터': [72, 60], '배터리': [137, 55], '조향 서보': [222, 60] };
  let ex = 0, goalEx = 0, sel = null, T1 = new T.Vector3(...home[1]), zoom = 1, zNow = 1, aspect = 1;
  const base = new T.Vector3(...home[0]).sub(T1).length();
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; re.setSize(w, h, false); cam.aspect = aspect = w / h; cam.updateProjectionMatrix(); }; new ResizeObserver(size).observe(canvas); size();
  cam.position.set(...home[0]); oc.target.copy(T1);
  const ghosts = new Map(), dim = m => { if (!ghosts.has(m)) { const c = m.clone(); c.transparent = true; c.opacity = .16; c.depthWrite = false; ghosts.set(m, c); } return ghosts.get(m); };
  const info = $('hm-info'), first = info.textContent;
  const pick = n => {
    sel = n === sel ? null : n; oc.autoRotate = false; info.replaceChildren();
    if (sel) { const b = document.createElement('b'); b.textContent = sel; info.append(b, parts[sel].userData.info); } else info.textContent = first;
    for (const g of Object.values(parts)) g.traverse(o => { if (!o.isMesh) return; o.userData.m ??= o.material; o.material = sel && g.name !== sel ? dim(o.userData.m) : o.userData.m; });
    for (const b of $('hm-parts').children) b.setAttribute('aria-pressed', b.textContent === sel);
    T1 = sel && at[sel] ? new T.Vector3(at[sel][0], at[sel][1], 0) : new T.Vector3(...home[1]); zoom = sel ? .72 : 1;
  };
  for (const n of Object.keys(at)) { const b = document.createElement('button'); b.textContent = n; b.setAttribute('aria-pressed', false); b.onclick = () => pick(n); $('hm-parts').append(b); }
  $('hm-ex').oninput = e => { goalEx = +e.target.value; };
  let down = null; canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; oc.autoRotate = false; });
  canvas.addEventListener('pointerup', e => {
    if (!down || hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; const r = canvas.getBoundingClientRect(), rc = new T.Raycaster(); rc.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
    const h = rc.intersectObjects(Object.values(parts).filter(g => g.visible), true)[0]; if (!h) { if (sel) pick(sel); return; } let g = h.object; while (!parts[g.name]) g = g.parent; pick(g.name);
  });
  await re.compileAsync(sc, cam); $('hm-car').classList.remove('hm-loading');
  loop(canvas, dt => {
    const k = calm ? 1 : min(1, dt * 6); ex += (goalEx - ex) * k; zNow += (zoom * (1 + ex * .28) - zNow) * k;
    for (const g of Object.values(parts)) g.position.copy(g.userData.out).multiplyScalar(ex);
    const off = cam.position.clone().sub(oc.target); oc.target.lerp(T1, k); off.setLength(base * 1.1 * zNow * max(1, 1.45 / aspect)); cam.position.copy(oc.target).add(off);
    oc.update(dt); re.render(sc, cam);
  });
}

try {
  await track();
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); viewer().catch(e => { console.error(e); $('hm-car').hidden = true; }); } }, { rootMargin: '0px' }).observe($('hm-car'));
} catch (e) { console.error(e); $('hm-hero').classList.replace('hm-loading', 'hm-off'); $('hm-car').hidden = true; }
