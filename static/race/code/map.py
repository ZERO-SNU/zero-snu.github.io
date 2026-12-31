"""지도 코드: 지도의 가운데 길을 외워 두고, 내 위치에서 조금 앞의 점을 향해 꺾는다(Pure Pursuit)."""
import numpy as np

AHEAD = 0.9          # 목표점까지의 기본 거리 (m)
AHEAD_SPEED = 0.18   # 빠를수록 더 멀리 보는 정도 (초)
GRIP = 2.8           # 코너에서 쓰는 옆 가속 (m/s^2). 실제 타이어 한계는 약 5
BRAKE = 2.0          # 코너 앞에서 줄이는 세기 (m/s^2)
TOP = 4.0            # 최고 속도 (m/s)
STOP = 0.6           # 정면이 이보다 가까우면 천천히 간다 (m)


def setup(track):
    """출발 전에 한 번 불린다. track['line']: 가운데 길의 점들(N x 2), track['walls']: 벽, track['boxes']: 놓인 상자(x, y, 방향)"""
    global line, plan
    line = track['line']; n = len(line)
    a, b = np.roll(line, 4, 0), np.roll(line, -4, 0); u, v = line-a, b-line
    bend = np.abs(np.arctan2(u[:, 0]*v[:, 1]-u[:, 1]*v[:, 0], (u*v).sum(1)))/np.hypot(*u.T)
    plan = np.minimum(TOP, np.sqrt(GRIP/np.maximum(bend, .05)))
    step = np.hypot(*(np.roll(line, -1, 0)-line).T)
    for i in range(2*n-1, -1, -1):                       # 뒤에서부터: 다음 점의 속도까지 줄일 수 있는 만큼만 빠르게
        plan[i % n] = min(plan[i % n], np.sqrt(plan[(i+1) % n]**2+2*BRAKE*step[i % n]))


def drive(scan, speed, pose):
    """pose: 내 위치 (x, y, 방향). 차의 가운데 기준이고 실제 차처럼 몇 cm 틀린다."""
    x, y, yaw = pose; n = len(line)
    i = int(np.argmin(((line-(x, y))**2).sum(1))); far = AHEAD+AHEAD_SPEED*speed; j = i
    while np.hypot(*(line[j % n]-(x, y))) < far and j < i+80: j += 1
    dx, dy = line[j % n]-(x, y); turn = np.arctan2(dy, dx)-yaw
    steering = np.arctan(.324*2*np.sin(turn)/far)
    want = plan[(i+int(speed*2)) % n]                    # 속도가 늦게 따라오니 0.2초 앞의 속도를 미리 명령한다
    return (want if scan[80:101].min() > STOP else .8), steering
