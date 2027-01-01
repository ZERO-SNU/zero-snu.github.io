"""브라우저 안의 작은 ROS 2. 실제 차에서 쓰는 Python 노드(rclpy)를 고치지 않고 돌린다.
시간은 시뮬레이터 시간이고, 노드는 한 프로세스 안에서 차례로 불린다. C++ 노드, 스레드, 서비스는 없다."""
import array, copy, glob, importlib, json, math, os, shutil, signal, sys, time, traceback, types
import numpy as np
import yaml

EPOCH = 1_800_000_000


# ---- 메시지 -------------------------------------------------------------------------------------
SPEC = '''
builtin_interfaces/Time sec:i nanosec:i
std_msgs/Header stamp:Time frame_id:s
std_msgs/Bool data:b
std_msgs/Int32 data:i
std_msgs/Float32 data:f
std_msgs/Float64 data:f
std_msgs/String data:s
std_msgs/ColorRGBA r:f g:f b:f a:f
std_msgs/Float32MultiArray data:f[]
std_msgs/Float64MultiArray data:d[]
geometry_msgs/Point x:f y:f z:f
geometry_msgs/Vector3 x:f y:f z:f
geometry_msgs/Quaternion x:f y:f z:f w:one
geometry_msgs/Pose position:Point orientation:Quaternion
geometry_msgs/PoseStamped header:Header pose:Pose
geometry_msgs/PoseArray header:Header poses:Pose[]
geometry_msgs/PointStamped header:Header point:Point
geometry_msgs/PoseWithCovariance pose:Pose covariance:cov
geometry_msgs/PoseWithCovarianceStamped header:Header pose:PoseWithCovariance
geometry_msgs/Twist linear:Vector3 angular:Vector3
geometry_msgs/TwistStamped header:Header twist:Twist
geometry_msgs/TwistWithCovariance twist:Twist covariance:cov
nav_msgs/Odometry header:Header child_frame_id:s pose:PoseWithCovariance twist:TwistWithCovariance
nav_msgs/Path header:Header poses:PoseStamped[]
nav_msgs/MapMetaData map_load_time:Time resolution:f width:i height:i origin:Pose
nav_msgs/OccupancyGrid header:Header info:MapMetaData data:b8[]
sensor_msgs/LaserScan header:Header angle_min:f angle_max:f angle_increment:f time_increment:f scan_time:f range_min:f range_max:f ranges:f[] intensities:f[]
ackermann_msgs/AckermannDrive steering_angle:f steering_angle_velocity:f speed:f acceleration:f jerk:f
ackermann_msgs/AckermannDriveStamped header:Header drive:AckermannDrive
visualization_msgs/Marker header:Header ns:s id:i type:i action:i pose:Pose scale:Vector3 color:ColorRGBA lifetime:Time frame_locked:b points:Point[] colors:ColorRGBA[] text:s
visualization_msgs/MarkerArray markers:Marker[]
f110_msgs/Wpnt id:i s_m:f d_m:f x_m:f y_m:f d_right:f d_left:f psi_rad:f kappa_radpm:f vx_mps:f ax_mps2:f
f110_msgs/WpntArray header:Header wpnts:Wpnt[]
f110_msgs/Obstacle id:i s_start:f s_end:f d_right:f d_left:f s_center:f d_center:f size:f x_m:f y_m:f vs:f vd:f speed_known:b is_static:b is_visible:b is_opponent:b
f110_msgs/ObstacleArray header:Header obstacles:Obstacle[]
'''
MSG, KIND = {}, {'f': float, 'one': float, 'i': int, 's': str, 'b': bool}
ZERO = {'f': 0., 'one': 1., 'i': 0, 's': '', 'b': False}
ARRAY = {'f[]': 'f', 'd[]': 'd', 'b8[]': 'b', 'cov': 'd'}


class Message:
    __slots__ = ()
    _f = {}

    def __init__(self, **kw):
        for k, t in self._f.items():
            object.__setattr__(self, k, ZERO[t] if t in ZERO else array.array(ARRAY[t], [0]*36 if t == 'cov' else []) if t in ARRAY else [] if t.endswith('[]') else MSG[t]())
        for k, v in kw.items():
            setattr(self, k, v)

    def __setattr__(self, k, v):        # 실제 rclpy 처럼 자료형이 다르면 멈춘다. 실차에 올리기 전에 알 수 있다.
        t = self._f.get(k)
        if t is None:
            raise AttributeError(f"'{type(self).__name__}' object has no attribute '{k}'")
        if t in KIND:
            if not isinstance(v, KIND[t]) or t == 'i' and isinstance(v, bool):
                raise AssertionError(f"The '{k}' field must be of type '{KIND[t].__name__}' ({type(v).__name__} 을 넣었다)")
        elif t in ARRAY:
            v = array.array(ARRAY[t], v)
        elif t.endswith('[]'):
            v = list(v)
        elif not isinstance(v, MSG[t]):
            raise AssertionError(f"The '{k}' field must be a sub message of type '{t}'")
        object.__setattr__(self, k, v)

    def __eq__(self, o):
        return type(o) is type(self) and all(getattr(self, k) == getattr(o, k) for k in self._f)

    __hash__ = None

    def __repr__(self):
        return f"{type(self).__name__}({', '.join(f'{k}={getattr(self, k)!r}' for k in self._f)})"

    @classmethod
    def get_fields_and_field_types(cls):
        return dict(cls._f)


def module(name, **kw):
    m = sys.modules.get(name)
    if m is None:
        m = sys.modules[name] = types.ModuleType(name); m.__path__ = []
        if '.' in name:
            setattr(module(name.rpartition('.')[0]), name.rpartition('.')[2], m)
    m.__dict__.update(kw)
    return m


for row in SPEC.split('\n'):
    if row:
        name, *fields = row.split(); pkg, name = name.split('/'); fields = dict(f.split(':') for f in fields)
        MSG[name] = type(name, (Message,), {'__slots__': tuple(fields), '_f': fields, '_full': f'{pkg}/msg/{name}'}); module(pkg+'.msg', **{name: MSG[name]})
for i, k in enumerate('ARROW CUBE SPHERE CYLINDER LINE_STRIP LINE_LIST CUBE_LIST SPHERE_LIST POINTS TEXT_VIEW_FACING'.split()):
    setattr(MSG['Marker'], k, i)
MSG['Marker'].ADD, MSG['Marker'].MODIFY, MSG['Marker'].DELETE, MSG['Marker'].DELETEALL = 0, 0, 2, 3


# ---- 차 한 대의 ROS: 프로세스, 노드, 토픽 ------------------------------------------------------------
class Spin(BaseException):
    """rclpy.spin 에 닿으면 main 을 빠져나와 시뮬레이터에 차례를 넘긴다."""


class Proc:
    def __init__(self, name, params=(), remap=(), level=20, node_name=None):
        self.name, self.params, self.remap, self.level, self.node_name = name, dict(params), dict(remap), level, node_name
        self.nodes, self.closing, self.dead, self.spun, self.text = [], False, False, False, ''


class Car:
    def __init__(self, k):
        self.k, self.procs, self.subs, self.pubs, self.timers, self.queue = k, [], [], [], [], []
        self.count, self.types, self.latched, self.drive, self.drive_t, self.modules, self.watch, self.seen = {}, {}, {}, None, 0., {}, set(), {}
        self.routes, self.pose = {}, (0., 0., 0.)
        self.cost, self.costs, self.total, self.scans, self.recent, self.due, self.next, self.lag = 0., [], 0., 0, 0., 0., None, 0     # 계산 시간


LIMIT, clock = .015, time.perf_counter      # 스캔 한 번에 쓸 수 있는 계산 시간(초). 최근 1초의 평균이 이보다 길면 걸린 만큼 명령이 밀린다
# 컴퓨터마다 빠르기가 달라서, 늘 같은 시험 계산(bench)을 사이사이 돌려 보고 걸린 시간을 기준 컴퓨터의 시간으로 바꾼다
REF, marks, ARR, NUMS = .002, [], np.linspace(.1, 9., 1081), [i*.37 % 1 for i in range(6000)]      # REF: 기준 컴퓨터에서 bench 가 걸리는 시간(초)


def bench():
    t, s = clock(), 0.
    for q in NUMS: s += q*q if q > .5 else max(q, .1)           # 파이썬 반복문과 numpy 를 반쯤 섞는다
    for i in range(60): s += float(np.minimum(ARR*np.cos(ARR+i), 3.).argmax())
    marks.append(clock()-t); del marks[:-20]


def scale(): m = sum(marks)/max(1, len(marks)); return REF/m if m else 1.


now, cars, car, proc, out = 0., {}, None, None, None       # out(차 번호, 글, 종류)는 JS 가 넣어 준다


def say(text, kind=''):
    if proc and not proc.closing:
        out(car.k, (f'[{proc.name}] ' if proc.name else '')+text, kind)


class Out:
    encoding = 'utf-8'

    def __init__(self, kind): self.kind = kind
    def isatty(self): return False
    def flush(self): pass

    def write(self, s):
        if proc is None: return len(s)
        *rows, proc.text = (proc.text+s).split('\n')
        for r in rows: say(r, self.kind)
        return len(s)


sys.stdout, sys.stderr = Out(''), Out('')


def enter(c):
    """차마다 같은 이름의 패키지를 쓸 수 있으니 모듈을 바꿔 끼운다."""
    global car
    if car is c: return
    if car:
        car.modules = {n: m for n, m in sys.modules.items() if (getattr(m, '__file__', None) or '').startswith('/ws')}
        for n in car.modules: del sys.modules[n]
    car = c
    sys.modules.update(c.modules); sys.path[:] = c.path+[p for p in sys.path if not p.startswith('/ws')]
    os.chdir(f'/ws/{c.k}'); importlib.invalidate_caches()


def guard(p, fn, *a):
    """노드 코드를 부른다. 예외가 나면 실제 launch 처럼 그 프로세스만 죽는다."""
    global proc
    if p.dead: return
    old, proc, t0 = proc, p, clock()
    try:
        fn(*a)
    except Spin:
        p.spun = True
    except (Exception, KeyboardInterrupt, SystemExit) as e:
        p.closing = False
        rows = [f for f in traceback.extract_tb(e.__traceback__) if f.filename.startswith('/ws')]
        say('Traceback (most recent call last):', 'bad')
        for f in rows: say(f'  File "{f.filename.split("/", 3)[3]}", line {f.lineno}, in {f.name}', 'bad'); say(f'    {f.line}', 'bad')
        if isinstance(e, SyntaxError) and e.filename: say(f'  File "{e.filename.split("/", 3)[-1]}", line {e.lineno}', 'bad'); say(f'    {(e.text or "").strip()}', 'bad')
        say(f'{type(e).__name__}: {e.msg if isinstance(e, SyntaxError) else e}', 'bad')
        die(p, 1)
    finally:
        p.closing = False; proc = old
        if not old: car.cost += clock()-t0


def die(p, code):
    p.dead = True
    for q in (car.subs, car.pubs, car.timers): q[:] = [x for x in q if x.proc is not p]
    out(car.k, f'[ERROR] [{p.name or "python3"}]: process has died [exit code {code}]' if code else f'[INFO] [{p.name or "python3"}]: process has finished cleanly', 'bad' if code else '')


def pump():
    for _ in range(2000):                       # 서로 되부르는 토픽이 있어도 멈춘다
        if not car.queue: return
        topic, msg, only = car.queue.pop(0)
        for s in [only] if only else list(car.subs):
            if s.topic == topic and not s.proc.dead: guard(s.proc, s.cb, msg)
    car.queue.clear()


ROUTE = ('nav_msgs/msg/Path', 'f110_msgs/msg/WpntArray')       # Query 지도에 그려 주는 길


def publish(topic, msg, keep=False):
    car.count[topic] = car.count.get(topic, 0)+1; car.types[topic] = msg._full
    if keep: car.latched[topic] = msg
    if topic == '/drive': car.drive, car.drive_t = (float(msg.drive.speed), float(msg.drive.steering_angle)), now
    if topic in car.watch: out(car.k, show(msg)+'\n---', 'echo '+topic)
    if msg._full in ROUTE: car.routes[topic] = msg
    car.queue.append((topic, msg, None))


def show(m, pad=''):
    rows = []
    for k in m._f:
        v = getattr(m, k)
        if isinstance(v, Message): rows += [f'{pad}{k}:', show(v, pad+'  ')]
        elif isinstance(v, (list, array.array)):
            rows.append(f'{pad}{k}:'+('' if len(v) else ' []'))
            for q in list(v)[:12]: rows.append(f'{pad}- '+(show(q, pad+'  ').strip() if isinstance(q, Message) else str(q)))
            if len(v) > 12: rows.append(f"{pad}- '...' (모두 {len(v)}개)")
        else: rows.append(f"{pad}{k}: {repr(v) if isinstance(v, str) else str(v).lower() if isinstance(v, bool) else v}")
    return '\n'.join(rows)


def stamp(t):
    s = int(t); return MSG['Time'](sec=EPOCH+s, nanosec=int((t-s)*1e9))


# ---- rclpy -------------------------------------------------------------------------------------
class Handle:
    def __init__(self, **kw): self.__dict__.update(kw)
    def cancel(self): self.off = True
    def reset(self): self.off, self.next = False, now+self.period
    def is_canceled(self): return self.off
    def destroy(self): pass
    def get_subscription_count(self): return sum(s.topic == self.topic for s in car.subs)

    def publish(self, msg):
        if self.proc.closing: return
        if not isinstance(msg, self.type): raise TypeError(f'{self.topic} 은 {self.type.__name__} 토픽인데 {type(msg).__name__} 을 보냈다')
        publish(self.topic, msg, self.keep)


class Duration:
    def __init__(self, *, seconds=0, nanoseconds=0): self.nanoseconds = int(seconds*1e9+nanoseconds)
    def __lt__(self, o): return self.nanoseconds < o.nanoseconds
    def __gt__(self, o): return self.nanoseconds > o.nanoseconds
    def to_msg(self): return MSG['Time'](sec=self.nanoseconds//10**9, nanosec=self.nanoseconds % 10**9)


class Time(Duration):
    def __init__(self, *, seconds=0, nanoseconds=0, clock_type=None): super().__init__(seconds=seconds, nanoseconds=nanoseconds)
    def __sub__(self, o): return (Duration if isinstance(o, Time) else Time)(nanoseconds=self.nanoseconds-o.nanoseconds)
    def __add__(self, o): return Time(nanoseconds=self.nanoseconds+o.nanoseconds)
    @staticmethod
    def from_msg(m, clock_type=None): return Time(nanoseconds=m.sec*10**9+m.nanosec)
    def seconds_nanoseconds(self): return divmod(self.nanoseconds, 10**9)


class Clock:
    def __init__(self, *a, **k): pass
    def now(self): return Time(nanoseconds=EPOCH*10**9+int(now*1e9))


class Logger:
    LEVEL = {'debug': 10, 'info': 20, 'warn': 30, 'error': 40, 'fatal': 50}
    def __init__(self, name): self.name = name

    def _log(self, level, msg, throttle_duration_sec=0, once=False, skip_first=False, **_):
        if Logger.LEVEL[level] < proc.level: return
        if throttle_duration_sec or once or skip_first:
            f = sys._getframe(2); k = (f.f_code, f.f_lineno); t = car.seen.get(k); first = t is None
            if not first and (once or now-t < throttle_duration_sec): return
            car.seen[k] = now
            if first and skip_first: return
        say(f'[{level.upper()}] [{EPOCH+now:.3f}] [{self.name}]: {msg}', level)

    def debug(self, m, **k): self._log('debug', m, **k)
    def info(self, m, **k): self._log('info', m, **k)
    def warn(self, m, **k): self._log('warn', m, **k)
    def error(self, m, **k): self._log('error', m, **k)
    def fatal(self, m, **k): self._log('fatal', m, **k)
    def set_level(self, v): proc.level = int(v)
    def get_child(self, n): return Logger(self.name+'.'+n)
    warning = warn


class Parameter:
    class Type: BOOL, INTEGER, DOUBLE, STRING = 1, 2, 3, 4
    def __init__(self, name, type_=None, value=None): self.name, self.value = name, value

    def get_parameter_value(self):
        v = self.value; return types.SimpleNamespace(double_value=v, integer_value=v, string_value=v, bool_value=v, double_array_value=v, string_array_value=v)


class Node:
    def __init__(self, name, **kw):
        self._proc, self._p = proc, {}; self._name = proc.node_name or name; proc.nodes.append(self)

    def _topic(self, t):
        full = t if t.startswith('/') else '/'+self._name+t[1:] if t.startswith('~') else '/'+t
        for a, b in self._proc.remap.items():
            if a in (t, full) or '/'+a == full: full = b if b.startswith('/') else '/'+b
        return full

    def create_subscription(self, type_, topic, cb, qos_profile, **kw):
        s = Handle(proc=self._proc, node=self._name, type=type_, topic=self._topic(topic), cb=cb, topic_name=self._topic(topic)); car.subs.append(s); car.types.setdefault(s.topic, type_._full)
        if s.topic in car.latched: car.queue.append((s.topic, car.latched[s.topic], s))
        return s

    def create_publisher(self, type_, topic, qos_profile, **kw):
        p = Handle(proc=self._proc, node=self._name, type=type_, topic=self._topic(topic), topic_name=self._topic(topic), keep=getattr(qos_profile, 'durability', 0) == 1)
        car.pubs.append(p); car.types[p.topic] = type_._full; return p

    def create_timer(self, sec, cb, **kw):
        t = Handle(proc=self._proc, period=float(sec), cb=cb, next=now+sec, off=False, timer_period_ns=int(sec*1e9)); car.timers.append(t); return t

    def declare_parameter(self, name, value=None, *a, **k):
        if name in self._proc.params:
            v = self._proc.params[name]
            if value is not None and type(v) is not type(value): raise TypeError(f"파라미터 '{name}': {type(value).__name__} 이어야 하는데 {type(v).__name__} ({v}) 이 들어왔다")
            value = v
        self._p[name] = Parameter(name, None, value); return self._p[name]

    def declare_parameters(self, namespace, parameters):
        return [self.declare_parameter((namespace+'.' if namespace else '')+q[0], *q[1:]) for q in parameters]

    def get_parameter(self, name):
        if name not in self._p: raise KeyError(f"파라미터 '{name}' 을 declare_parameter 로 먼저 선언해야 한다")
        return self._p[name]

    def get_parameters(self, names): return [self.get_parameter(n) for n in names]
    def get_parameter_or(self, name, other=None): return self._p.get(name, other)
    def has_parameter(self, name): return name in self._p
    def set_parameters(self, ps): self._p.update({p.name: p for p in ps}); return [types.SimpleNamespace(successful=True, reason='') for _ in ps]
    def add_on_set_parameters_callback(self, cb): pass
    def get_logger(self): return Logger(self._name)
    def get_clock(self): return Clock()
    def get_name(self): return self._name
    def get_namespace(self): return '/'
    def count_subscribers(self, t): return sum(s.topic == self._topic(t) for s in car.subs)
    def count_publishers(self, t): return sum(s.topic == self._topic(t) for s in car.pubs)+(self._topic(t) in GIVEN)
    def destroy_node(self): pass
    def destroy_timer(self, t): t.off = True
    def destroy_subscription(self, s): s in car.subs and car.subs.remove(s)


class QoSProfile:
    def __init__(self, depth=10, reliability=1, durability=2, history=1, **k): self.depth, self.reliability, self.durability, self.history = depth, reliability, durability, history


class Executor:
    def __init__(self, *a, **k): pass
    def add_node(self, n): return True
    def shutdown(self, *a, **k): pass
    def spin(self): spin()
    def spin_once(self, *a, **k): spin()


def spin(*a, **k):
    proc.closing = True; raise Spin


ok = lambda **k: True
nothing = lambda *a, **k: None
sensor = QoSProfile(5, 2)
module('rclpy', init=nothing, shutdown=nothing, try_shutdown=nothing, ok=ok, spin=spin, spin_once=spin, spin_until_future_complete=spin, create_node=Node)
module('rclpy.node', Node=Node); module('rclpy.time', Time=Time); module('rclpy.duration', Duration=Duration); module('rclpy.logging', get_logger=Logger, LoggingSeverity=types.SimpleNamespace(DEBUG=10, INFO=20, WARN=30, ERROR=40, FATAL=50))
module('rclpy.clock', Clock=Clock, ClockType=types.SimpleNamespace(ROS_TIME=1, SYSTEM_TIME=2, STEADY_TIME=3)); module('rclpy.parameter', Parameter=Parameter); sys.modules['rclpy'].Parameter = Parameter
module('rclpy.executors', SingleThreadedExecutor=Executor, MultiThreadedExecutor=Executor, ExternalShutdownException=type('ExternalShutdownException', (Exception,), {}))
module('rclpy.callback_groups', ReentrantCallbackGroup=object, MutuallyExclusiveCallbackGroup=object); module('rclpy.signals', SignalHandlerOptions=types.SimpleNamespace(NO=0, ALL=3))
module('rclpy.qos', QoSProfile=QoSProfile, qos_profile_sensor_data=sensor, qos_profile_system_default=QoSProfile(), **{n: types.SimpleNamespace(RELIABLE=1, BEST_EFFORT=2, TRANSIENT_LOCAL=1, VOLATILE=2, KEEP_LAST=1, KEEP_ALL=2, **{f'{n[3:].upper()[:-6]}_{q}': i for q, i in (('RELIABLE', 1), ('BEST_EFFORT', 2), ('TRANSIENT_LOCAL', 1), ('VOLATILE', 2), ('KEEP_LAST', 1), ('KEEP_ALL', 2))}) for n in ('ReliabilityPolicy', 'DurabilityPolicy', 'HistoryPolicy', 'QoSReliabilityPolicy', 'QoSDurabilityPolicy', 'QoSHistoryPolicy')})
jit = lambda *a, **k: a[0] if a and callable(a[0]) else lambda f: f         # numba 는 없다. 같은 답을 내지만 느리다.
module('numba', njit=jit, jit=jit, prange=range)
signal.signal = nothing
time.monotonic = lambda: now
time.time = lambda: EPOCH+now
time.monotonic_ns = lambda: int(now*1e9)
time.sleep = nothing


# ---- 패키지와 launch -----------------------------------------------------------------------------
def share(name):
    if name not in car.pkgs: raise LookupError(f"Package '{name}' not found (package.xml 의 이름을 확인한다)")
    return car.pkgs[name]


module('ament_index_python.packages', get_package_share_directory=share, PackageNotFoundError=LookupError)


class Sub:
    """launch 의 치환값. perform 에서 글자로 바뀐다."""
    def __init__(self, fn): self.fn = fn
    def perform(self, c=None): return self.fn()


def text(v): return ''.join(text(q) for q in v) if isinstance(v, (list, tuple)) else v.perform() if hasattr(v, 'perform') else str(v)
def value(v):
    if isinstance(v, dict): return {text(k): value(q) for k, q in v.items()}
    if hasattr(v, 'inner'): s = text(v.inner); return v.type(s) if v.type in (str, float, int) else s.lower() == 'true' if v.type is bool else yaml.safe_load(s)
    if isinstance(v, (list, tuple)) and any(hasattr(q, 'perform') for q in v) or hasattr(v, 'perform'): return yaml.safe_load(text(v))
    return v


class Action:
    def __init__(self, *a, **k): self.a, self.k = a, k


def act(name): return type(name, (Action,), {})


Arg, Opaque, Group, Include, Log, LNode, Set = map(act, ('DeclareLaunchArgument', 'OpaqueFunction', 'GroupAction', 'IncludeLaunchDescription', 'LogInfo', 'Node', 'SetEnvironmentVariable'))
module('launch', LaunchDescription=lambda q=(): list(q)); module('launch.actions', DeclareLaunchArgument=Arg, OpaqueFunction=Opaque, GroupAction=Group, IncludeLaunchDescription=Include, LogInfo=Log, SetEnvironmentVariable=Set)
module('launch.substitutions', LaunchConfiguration=lambda n, default=None: Sub(lambda: str(car.args[n] if default is None else car.args.get(n, default))), PathJoinSubstitution=lambda q: Sub(lambda: '/'.join(text(p) for p in q)), TextSubstitution=lambda text: Sub(lambda: text))
module('launch.launch_description_sources', PythonLaunchDescriptionSource=lambda p: p); module('launch.conditions', IfCondition=lambda v: Sub(lambda: text(v)), UnlessCondition=lambda v: Sub(lambda: 'false' if text(v).lower() in ('true', '1') else 'true'))
module('launch_ros.actions', Node=LNode); module('launch_ros.substitutions', FindPackageShare=lambda n: Sub(lambda: share(text(n)))); module('launch_ros.parameter_descriptions', ParameterValue=lambda v, value_type=None: types.SimpleNamespace(inner=v, type=value_type))
LEVELS = {'debug': 10, 'info': 20, 'warn': 30, 'error': 40, 'fatal': 50}


def describe(path):
    ns = {'__file__': path, '__name__': 'launch_file'}; exec(compile(open(path, encoding='utf8').read(), path, 'exec'), ns); perform(ns['generate_launch_description']())


def perform(actions):
    for a in actions or ():
        if a.k.get('condition') and text(a.k['condition']).lower() not in ('true', '1'): continue
        if isinstance(a, Arg):
            if a.a[0] not in car.args and 'default_value' in a.k: car.args[a.a[0]] = text(a.k['default_value'])
        elif isinstance(a, Opaque): perform((a.a[0] if a.a else a.k['function'])(None, *a.k.get('args', ()), **a.k.get('kwargs', {})))
        elif isinstance(a, Group): old = dict(car.args); perform(a.a[0] if a.a else a.k['actions']); car.args = old if a.k.get('scoped', True) else car.args
        elif isinstance(a, Include): car.args.update({text(k): text(v) for k, v in a.k.get('launch_arguments', ())}); describe(text(a.a[0]))
        elif isinstance(a, Log): out(car.k, '[INFO] [launch.user]: '+text(a.k['msg']), '')
        elif isinstance(a, LNode):
            k, params, argv = a.k, {}, [text(q) for q in a.k.get('arguments', ())]; exe = text(k['executable'])
            for q in k.get('parameters', ()):
                params.update(value(q) if isinstance(q, dict) else load(text(q), text(k.get('name', exe))))
            level = LEVELS[argv[argv.index('--log-level')+1].split(':=')[-1].lower()] if '--log-level' in argv else 20
            node(text(k['package']), exe, params, [(text(x), text(y)) for x, y in k.get('remappings', ())], level, text(k['name']) if 'name' in k else None)


def load(path, name):
    d, p = yaml.safe_load(open(path, encoding='utf8')) or {}, {}
    for k, v in d.items():
        if k.strip('/') in ('**', name): p.update(v.get('ros__parameters', {}))
    return p


def flat(d, pre=''):
    r = {}
    for k, v in d.items(): r.update(flat(v, pre+k+'.') if isinstance(v, dict) else {pre+k: v})
    return r


def scripts(pkg):
    """setup.py 의 console_scripts 를 읽는다. 빌드는 하지 않는다."""
    root, got = share(pkg), {}; setup = root+'/setup.py'
    if os.path.exists(setup):
        here = os.getcwd(); os.chdir(root)
        old = sys.modules.get('setuptools')
        sys.modules['setuptools'] = types.SimpleNamespace(setup=lambda **k: got.update(k), find_packages=lambda *a, **k: [])
        try: exec(compile(open(setup, encoding='utf8').read(), setup, 'exec'), {'__file__': setup, '__name__': 'setup'})
        finally:
            os.chdir(here)
            if old: sys.modules['setuptools'] = old
            else: del sys.modules['setuptools']
    ep = got.get('entry_points') or {}
    return dict([q.strip() for q in s.split('=', 1)] for s in (ep.get('console_scripts', []) if isinstance(ep, dict) else []))


def node(pkg, exe, params=(), remap=(), level=20, name=None):
    s = scripts(pkg); target = s.get(exe) or next(iter(glob.glob(f'{glob.escape(share(pkg))}/scripts/{exe}')), None)
    if not target: raise LookupError(f"No executable '{exe}' found in '{pkg}' (setup.py 의 console_scripts: {', '.join(s) or '없음'})")
    start(target, f'{exe}-{len(car.procs)+1}', params, remap, level, name)


def start(target, name, params=(), remap=(), level=20, node_name=None):
    p = Proc(name, flat(dict(params)), remap, level, node_name); car.procs.append(p)
    if name: out(car.k, f'[INFO] [{name}]: process started with pid [{4200+car.k*50+len(car.procs)}]', '')

    def run():
        if target.endswith('.py'):
            sys.path.insert(0, os.path.dirname(target))
            exec(compile(open(target, encoding='utf8').read(), target, 'exec'), {'__name__': '__main__', '__file__': target})
        else:
            m, f = target.split(':'); getattr(importlib.import_module(m), f)()
    guard(p, run)
    if not p.spun and not p.dead: die(p, 0)


# ---- 시뮬레이터가 부르는 것 -------------------------------------------------------------------------
GIVEN = {'/scan': 'LaserScan', '/car_state/odom': 'Odometry', '/odom': 'Odometry', '/pf/pose': 'PoseStamped', '/map': 'OccupancyGrid'}


def open_car(k, files, cmd, grid):
    """files: {경로: 글}. cmd: {kind: auto|launch|run|python, ...}. 시작하지 못하면 이유를 돌려준다."""
    global car, now
    if k == 0:
        now = 0.
        for _ in range(20): bench()
        for n in [n for n, m in sys.modules.items() if (getattr(m, '__file__', None) or '').startswith('/ws')]: del sys.modules[n]
        car = None; os.chdir('/'); shutil.rmtree('/ws', True); cars.clear()
    files, cmd = json.loads(files), json.loads(cmd); root = f'/ws/{k}'; os.makedirs(root)
    for path, body in files.items():
        full = os.path.normpath(f'{root}/{path}')
        if not full.startswith(root+'/'): continue
        os.makedirs(os.path.dirname(full), exist_ok=True); open(full, 'w', encoding='utf8').write(body)
    c = Car(k); c.args, c.pkgs = dict(cmd.get('args', {})), {}
    import xml.etree.ElementTree as ET
    for x in glob.glob(root+'/**/package.xml', recursive=True):
        try: c.pkgs[ET.parse(x).getroot().findtext('name').strip()] = os.path.dirname(x)
        except Exception as e: return f'{x[len(root)+1:]}: {e}'
    c.path = [root, *c.pkgs.values()]; cars[k] = c; enter(c)
    w, h, res, ox, oy, data = json.loads(grid); m = MSG['OccupancyGrid'](); m.header.frame_id = 'map'; m.header.stamp = stamp(0)
    m.info.resolution, m.info.width, m.info.height, m.info.origin.position.x, m.info.origin.position.y, m.data = float(res), w, h, float(ox), float(oy), [100 if q == '1' else 0 for q in data]
    c.latched['/map'], c.types['/map'], c.count['/map'] = m, m._full, 1
    try:
        kind = cmd['kind']
        if kind == 'auto':          # 팀 폴더: race.launch.py 가 있으면 그것, 없으면 main 이 있는 파일 모두
            found = sorted(p for p in files if p.endswith('race.launch.py'))
            if len(found) > 1: return 'race.launch.py 가 여러 개다: '+', '.join(found)
            if found: describe(f'{root}/{found[0]}')
            else:
                for p in sorted(files):
                    if p.endswith('.py') and 'def main(' in files[p]: start(f'{root}/{p}', os.path.basename(p)[:-3]+f'-{len(c.procs)+1}')
        elif kind == 'launch':
            path = f"{share(cmd['pkg'])}/launch/{cmd['file']}"
            if not os.path.exists(path): return f"file '{cmd['file']}' was not found in the launch directory of package '{cmd['pkg']}'"
            describe(path)
        elif kind == 'run': node(cmd['pkg'], cmd['exe'], {q: yaml.safe_load(v) for q, v in cmd.get('params', {}).items()}, cmd.get('remap', {}).items(), LEVELS.get(cmd.get('level', 'info'), 20)); c.procs and setattr(c.procs[0], 'name', '')
        else:
            if cmd['file'] not in files: return f"python3: can't open file '{cmd['file']}': No such file or directory"
            start(f"{root}/{cmd['file']}", '')
    except Exception as e:
        f = [q for q in traceback.extract_tb(e.__traceback__) if q.filename.startswith('/ws')]
        return (f'{f[-1].filename.split("/", 3)[3]}, line {f[-1].lineno}: ' if f else '')+f'{type(e).__name__}: {e}'
    return '' if c.procs else '실행할 노드가 없다. race.launch.py 나 main() 이 있는 .py 파일이 필요하다.'


def tick(k, t, scan, x, y, yaw, vx, vy, w, ox, oy, oyaw):
    """한 번(25 ms): 센서를 보내고, 콜백과 타이머를 부르고, 마지막 /drive 를 돌려준다. None 이면 노드가 모두 죽었다."""
    global now
    c = cars[k]; enter(c); now, c.pose = t, (x, y, yaw); s, n = stamp(t), len(scan)//4
    if t < c.due-1e-9: c.lag += 1; return answer(c, t)          # 아직 계산하는 중이라 이번 스캔은 버린다
    if c.next: c.drive, c.drive_t, c.next = c.next, t, None     # 계산이 끝나 밀린 명령이 이제 나간다
    if c.due:                                                   # 밀린 동안 지나간 타이머는 한 번만 부른다
        for r in c.timers: r.next = max(r.next, t)
    c.due, c.cost, before = 0., 0., (c.drive, c.drive_t)

    def quat(p, x, y, a): p.position.x, p.position.y, p.orientation.z, p.orientation.w = float(x), float(y), math.sin(a/2), math.cos(a/2)
    m = MSG['LaserScan'](); m.header.stamp, m.header.frame_id = s, 'laser'; m.angle_min, m.angle_max, m.angle_increment, m.scan_time, m.range_min, m.range_max = -.75*math.pi, .75*math.pi, 1.5*math.pi/(n-1), .025, .02, 10.
    q = array.array('f'); q.frombytes(scan.to_bytes() if hasattr(scan, 'to_bytes') else bytes(scan)); m.ranges = q
    for topic, frame, (a, b, h) in (('/car_state/odom', 'map', (x, y, yaw)), ('/odom', 'odom', (ox, oy, oyaw))):
        o = MSG['Odometry'](); o.header.stamp, o.header.frame_id, o.child_frame_id = s, frame, 'base_link'; quat(o.pose.pose, a, b, h)
        o.twist.twist.linear.x, o.twist.twist.linear.y, o.twist.twist.angular.z = float(vx), float(vy), float(w); publish(topic, o)
    p = MSG['PoseStamped'](); p.header.stamp, p.header.frame_id = s, 'map'; quat(p.pose, x+.165*math.cos(yaw), y+.165*math.sin(yaw), yaw); publish('/pf/pose', p)
    publish('/scan', m); pump()
    for r in list(c.timers):
        while not r.off and not r.proc.dead and r.next <= t+1e-9:
            r.next += max(r.period, .005); guard(r.proc, r.cb); pump()
    if all(q.dead for q in c.procs): return None
    if c.scans % 10 == 0: bench()
    c.cost *= scale(); c.total += c.cost; c.scans += 1
    if t >= 1: c.costs = (c.costs+[c.cost])[-40:]                # 출발하고 1초는 준비 시간이라 빼고, 그 뒤 스캔 40번의 평균을 본다
    c.recent = sum(c.costs)/40 if len(c.costs) == 40 else 0.
    if c.recent > LIMIT:
        if not c.lag: out(k, f'[WARN] 연산 밀림: 스캔 한 번에 평균 {c.recent*1000:.0f} ms 걸린다 (제한 {LIMIT*1000:.0f} ms)', '')
        c.due = t+c.recent; c.lag += 1
        if c.drive_t == t and c.drive is not before[0]: c.next, (c.drive, c.drive_t) = c.drive, before
    return answer(c, t)


def answer(c, t):
    """지금 차에 걸린 속도와 핸들, 최근 1초의 계산 시간(ms), 처음부터의 평균(ms), 밀린 시간(초)"""
    d = c.drive if c.drive and t-c.drive_t < .3 else (0., 0.)    # 명령이 0.3초 끊기면 실제 차처럼 선다
    return (*d, c.recent*1000, c.total/max(1, c.scans)*1000, c.lag*.025)


def routes(k):
    """지난번에 물은 뒤로 노드가 새로 보낸 길: {토픽: [[x, y], ...]}. 차 기준(base_link, laser)으로 보낸 길은 지도 기준으로 바꾼다."""
    c, got = cars[k], {}; x, y, a = c.pose
    for topic, m in c.routes.items():
        P = np.array([(w.x_m, w.y_m) for w in m.wpnts] if hasattr(m, 'wpnts') else [(p.pose.position.x, p.pose.position.y) for p in m.poses], float).reshape(-1, 2)
        if m.header.frame_id.lstrip('/') in ('base_link', 'laser'): P = (P+((.165, 0.) if 'laser' in m.header.frame_id else (0., 0.))) @ np.array([[math.cos(a), math.sin(a)], [-math.sin(a), math.cos(a)]])+(x, y)
        got[topic] = np.round(P[np.isfinite(P).all(1)][:2000], 3).tolist()
    c.routes = {}; return json.dumps(got)


def info(k):
    c = cars[k]; names = sorted({n._name for p in c.procs if not p.dead for n in p.nodes})
    return json.dumps(dict(topics={t: [c.types[t], c.count.get(t, 0)] for t in sorted(set(c.types) | {q for q in GIVEN if q in c.types})}, nodes=names, pubs={t: [p.node for p in c.pubs if p.topic == t] for t in c.types}, subs={t: [p.node for p in c.subs if p.topic == t] for t in c.types}, params={n._name: {q: v.value for q, v in n._p.items()} for p in c.procs for n in p.nodes}), default=str)


def watch(k, topic, on): (cars[k].watch.add if on else cars[k].watch.discard)(topic)
