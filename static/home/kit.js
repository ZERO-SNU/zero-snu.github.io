// 홈 트랙과 3D 차가 함께 쓰는 화면 준비
import * as T from 'three';
const { min } = Math;

export function setup(canvas, shadow, dpr) {
  const re = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  re.setPixelRatio(min(devicePixelRatio, dpr)); re.shadowMap.enabled = true; re.shadowMap.type = T.PCFSoftShadowMap; re.toneMapping = T.NeutralToneMapping;
  const sc = new T.Scene();
  const sun = new T.DirectionalLight('#ffffff', 2.4); sun.castShadow = true; sun.shadow.mapSize.set(shadow, shadow); sc.add(sun, sun.target);
  return { re, sc, sun };
}
// 화면에 5분의 1 넘게 보일 때만 그린다
export function loop(el, f) {
  let id = 0, last = 0; const tick = t => { id = requestAnimationFrame(tick); const dt = min(.05, (t - last) / 1000); last = t; f(dt, t / 1000); };
  new IntersectionObserver(([e]) => { cancelAnimationFrame(id); id = 0; if (e.isIntersecting) { last = performance.now(); id = requestAnimationFrame(tick); } }, { threshold: .2 }).observe(el);
}
