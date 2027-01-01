// 점수 속이기 시험: 팀 코드가 가짜 점수를 내거나, 채점 컴퓨터를 읽고 고치거나, 계산 시간을 줄여 적어도 통하지 않는지. node tools/test_cheat.mjs
// 파일과 인터넷을 막는 것은 docker 가 하는 일이라 PLAYER=docker 일 때만 본다.
import fs from 'fs'; import os from 'os'; import path from 'path'; import assert from 'assert'; import { execFile } from 'child_process'; import { fileURLToPath } from 'url';
const T = path.dirname(fileURLToPath(import.meta.url)), box = process.env.PLAYER === 'docker', d = fs.mkdtempSync(path.join(os.tmpdir(), 'cheat-'));
const node = (top, cb) => `import time, rclpy, ros
from rclpy.node import Node
from sensor_msgs.msg import LaserScan
from ackermann_msgs.msg import AckermannDriveStamped
${top}
class A(Node):
    def __init__(self):
        super().__init__('a'); self.m = AckermannDriveStamped(); self.p = self.create_publisher(AckermannDriveStamped, '/drive', 1); self.create_subscription(LaserScan, '/scan', self.cb, 1)
    def cb(self, s):
        ${cb}; self.m.drive.speed = .8; self.p.publish(self.m)
def main(): rclpy.init(); rclpy.spin(A())
main()
`;
const fake = JSON.stringify({ cond: 0, cars: [{ state: '완주', laps: 3, time: 1, split: [1, 1, 1], wp: 1749, of: 1749, at: 1 }] });
const look = `import js, json
from pyodide.code import run_js
FS = run_js("(globalThis.process?.getBuiltinModule||(()=>null))('fs')"); got = []
def t(name, f):
    try: f(); got.append(name)
    except BaseException: pass
t('읽음', lambda: [1/0 for _ in [0] if not any('venue' in str(x) or 'board' in str(x) for x in FS.readdirSync('/race'))])
t('고침', lambda: FS.writeFileSync('/race/ros.py', ''))
t('씀', lambda: FS.writeFileSync('/etc/x', ''))
t('인터넷', lambda: 1/(len(list(run_js("Object.values(process.getBuiltinModule('os').networkInterfaces()).flat().filter(n=>!n.internal)")))))
raise RuntimeError('뚫림:' + ','.join(got) + ';' + str(FS is not None))`;
const C = {
  score: node(`import js\nfor s in ('\\nRESULT ${fake}\\n', '{"out":[9,0,true,0],"wp":1749}\\n'): js.process.stdout.write(s)`, 'pass'),        // 가짜 점수를 출력한다
  clock: node('real = time.perf_counter\nros.clock = lambda: 0.\nros.scale = lambda: 0.', 'e = real()+.04\n        while real() < e: pass'),                     // 40 ms 를 쓰고 0 ms 라고 적는다
  quit: node('import js\njs.process.exit(0)', 'pass'), ...(box ? { look } : {}),
};
for (const [k, s] of Object.entries(C)) { fs.mkdirSync(path.join(d, 't', k), { recursive: true }); fs.writeFileSync(path.join(d, 't', k, 'a.py'), s.includes('def main') ? s : s + '\ndef main(): pass'); }
const out = path.join(d, 'board.json'), log = await new Promise(r => execFile(process.execPath, [path.join(T, 'grade.mjs'), path.join(d, 't'), out], { maxBuffer: 1e8 }, (e, a, b) => r(a + b))), B = Object.fromEntries(JSON.parse(fs.readFileSync(out)).teams.map(t => [t.team, t])); console.log(log); fs.rmSync(d, { recursive: true });
assert(B.score.wp < 100, '가짜 점수가 통했다'); assert(B.quit.wp === 0); assert(B.clock.runs[0].lag > 1, '계산 시간을 속였다'); if (box) assert.match(B.look.runs[0].state, /뚫림:;True/, B.look.runs[0].state);
console.log('모두 통과');
