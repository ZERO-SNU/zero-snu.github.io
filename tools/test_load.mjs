// 연산 밀림 시험: 계산이 짧으면 그대로, 15 ms 를 넘으면 스캔을 버리고 명령이 늦게 나가는지. node tools/test_load.mjs (pyodide 가 필요하다)
import fs from 'fs'; import assert from 'assert'; import { load, open } from '../static/race/sim.js';
const R = new URL('../static/race/', import.meta.url), { loadPyodide } = await import(process.env.PYODIDE || 'pyodide'), env = await load(loadPyodide, fs.readFileSync(new URL('ros.py', R), 'utf8')), raw = JSON.parse(fs.readFileSync(new URL('maps/venue.json', R)));
// 스캔을 받을 때마다 가짜 시계를 ms 만큼 돌리고, 몇 번째로 받았는지를 핸들 값으로 보낸다
const node = ms => `import rclpy, ros
from rclpy.node import Node
from sensor_msgs.msg import LaserScan
from ackermann_msgs.msg import AckermannDriveStamped
class A(Node):
    def __init__(self):
        super().__init__('a'); self.n, self.beats, self.m = 0, 0, AckermannDriveStamped(); self.p = self.create_publisher(AckermannDriveStamped, '/drive', 1); self.create_subscription(LaserScan, '/scan', self.cb, 1)
    def cb(self, s): ros.fake[0] += ${ms}/1000; self.n += 1; self.m.drive.speed = .1; self.m.drive.steering_angle = self.n*1e-4; self.p.publish(self.m)
def main(): rclpy.init(); rclpy.spin(A())
main()
`;
env.py.runPython('import ros; ros.fake = [0.]; ros.clock = lambda: ros.fake[0]');
for (const [ms, step, lag] of [[14, 1, false], [20, 1, true], [60, 3, true]]) {
  const g = await open(env, raw, [{ team: 'a', files: { 'a.py': node(ms) } }], () => { }, { cond: 0, noise: 0 }); let n = [], q; for (let i = 0; i < 200; i++) { q = g.next().value.cars[0]; n.push(Math.round(q.order[1] * 1e4)); }
  const d = n.slice(150).map((v, i) => v - n[149 + i]); assert.equal(d.reduce((a, b) => a + b) / 50 > 1 / step - .05 && d.reduce((a, b) => a + b) / 50 < 1 / step + .05, true); assert.equal(Math.max(...d), 1);
  const got = env.py.runPython('ros.cars[0].procs[0].nodes[0].n'), late = got - n.at(-1); assert.equal(late, lag ? 1 : 0); assert.equal(q.now > 15, lag); console.log(`${ms} ms: 스캔 ${step}번에 한 번 답한다, 명령 ${late ? '늦음' : '바로'}`);
}
console.log('모두 통과');
